import { fail } from '@sveltejs/kit';
import { and, eq, isNotNull, isNull, or, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { today } from '#lib/domain/date.js';
import { getDb } from '#lib/server/db/index.js';
import { accounts, recurring, transactions } from '#lib/server/db/schema.js';
import { money } from '#lib/server/goals.js';
import { listAccounts, listGoals } from '#lib/server/transactions.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const db = getDb();
	return {
		accounts: listAccounts(db),
		archived: db.select({ id: accounts.id, name: accounts.name, type: accounts.type }).from(accounts).where(isNotNull(accounts.archivedAt)).orderBy(sql`rowid`).all()
	};
};

const TYPES = ['bank', 'cash', 'ewallet', 'investment'] as const;
const isDuplicate = (e: unknown) => e instanceof Error && /UNIQUE/.test(`${e.message} ${e.cause}`);

export const actions: Actions = {
	add: async ({ request }) => {
		const form = await request.formData();
		const name = String(form.get('name') ?? '').trim().slice(0, 40);
		const type = TYPES.find((t) => t === form.get('type'));
		const opening = money(form, 'opening');
		if (!name || !type || opening === undefined) return fail(400, { message: 'Isi nama dan jenis akun.' });
		try {
			getDb().insert(accounts).values({ id: randomUUID(), name, type, openingBalance: opening ?? 0 }).run();
		} catch (e) {
			if (!isDuplicate(e)) throw e;
			return fail(400, { message: 'Nama itu sudah dipakai, mungkin oleh akun di bagian Diarsipkan.' });
		}
	},

	save: async ({ request }) => {
		const form = await request.formData();
		const db = getDb();
		const account = listAccounts(db).find((a) => a.id === form.get('id'));
		const name = String(form.get('name') ?? '').trim().slice(0, 40);
		const balance = money(form, 'balance');
		if (!account || !name || balance === undefined) return fail(400, { message: 'Isi nama dan saldo.' });
		try {
			db.update(accounts).set({ name }).where(eq(accounts.id, account.id)).run();
		} catch (e) {
			if (!isDuplicate(e)) throw e;
			return fail(400, { message: 'Nama itu sudah dipakai akun lain.' });
		}
		const wanted = form.get('negative') ? -(balance ?? 0) : (balance ?? 0);
		const difference = wanted - account.balance;
		if (difference !== 0)
			db.insert(transactions)
				.values({ id: randomUUID(), type: 'adjustment', amount: difference, occurredOn: today(), accountId: account.id })
				.run();
	},

	restore: async ({ request }) => {
		getDb().update(accounts).set({ archivedAt: null }).where(eq(accounts.id, String((await request.formData()).get('id')))).run();
	},

	archive: async ({ request }) => {
		const id = String((await request.formData()).get('id'));
		const db = getDb();
		const account = listAccounts(db).find((a) => a.id === id);
		if (!account) return;
		if (account.balance !== 0) return fail(400, { message: `Pindahkan dulu saldo ${account.name} sebelum diarsipkan.` });
		if (listGoals(db).some((g) => g.accountId === id)) return fail(400, { message: `${account.name} masih dipakai menyimpan dana.` });
		const used = db
			.select({ id: recurring.id })
			.from(recurring)
			.where(and(isNull(recurring.pausedAt), or(eq(recurring.accountId, id), eq(recurring.toAccountId, id))))
			.get();
		if (used) return fail(400, { message: `${account.name} masih dipakai transaksi berulang.` });
		db.update(accounts).set({ archivedAt: sql`CURRENT_TIMESTAMP` }).where(eq(accounts.id, id)).run();
	}
};
