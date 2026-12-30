import { fail } from '@sveltejs/kit';
import { eq, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { today } from '#lib/domain/date.js';
import { parseRupiah } from '#lib/domain/money.js';
import { nextOccurrence } from '#lib/domain/schedule.js';
import { parseTransaction } from '#lib/domain/transaction.js';
import { getDb } from '#lib/server/db/index.js';
import { recurring } from '#lib/server/db/schema.js';
import { listRecurring, processDue } from '#lib/server/recurring.js';
import { checkReferences, listAccounts, listCategories, listGoals } from '#lib/server/transactions.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const db = getDb();
	return { items: listRecurring(db), accounts: listAccounts(db), categories: listCategories(db, today()), goals: listGoals(db), today: today() };
};

const FREQUENCIES = ['weekly', 'monthly', 'yearly'] as const;

export const actions: Actions = {
	add: async ({ request }) => {
		const form = Object.fromEntries(await request.formData());
		const name = String(form.name ?? '').trim().slice(0, 40);
		const frequency = FREQUENCIES.find((f) => f === form.frequency);
		if (!name || !frequency) return fail(400, { message: 'Isi nama dan frekuensinya.' });
		const parsed = parseTransaction({
			...form,
			id: randomUUID(),
			amount: parseRupiah(String(form.amount ?? '')) ?? 0,
			occurredOn: form.startDate,
			goalId: form.goalId || null
		});
		if (!parsed.ok) return fail(400, { message: parsed.message });
		const { id, type, amount, occurredOn, accountId, toAccountId, categoryId, goalId } = parsed.value;
		const db = getDb();
		const problem = checkReferences(db, parsed.value);
		if (problem) return fail(400, { message: problem });
		db.insert(recurring)
			.values({
				id, name, type, amount, accountId, toAccountId, categoryId, goalId, frequency,
				startDate: occurredOn, nextDate: occurredOn, autoPost: form.autoPost === 'on'
			})
			.run();
		processDue(db);
	},

	pause: async ({ request }) => {
		const db = getDb();
		const r = db.select().from(recurring).where(eq(recurring.id, String((await request.formData()).get('id')))).get();
		if (!r) return;
		if (!r.pausedAt) {
			db.update(recurring).set({ pausedAt: sql`CURRENT_TIMESTAMP` }).where(eq(recurring.id, r.id)).run();
			return;
		}
		// Jadwal yang lewat selama dijeda tidak ikut dicatat.
		const nextDate = r.nextDate >= today() ? r.nextDate : nextOccurrence(r.startDate, r.frequency, today());
		db.update(recurring).set({ pausedAt: null, nextDate }).where(eq(recurring.id, r.id)).run();
	},

	stop: async ({ request }) => {
		// Diakhiri, tidak dihapus, supaya transaksi lamanya tetap punya asal.
		const db = getDb();
		const r = db.select().from(recurring).where(eq(recurring.id, String((await request.formData()).get('id')))).get();
		if (r) db.update(recurring).set({ endDate: '1970-01-01' }).where(eq(recurring.id, r.id)).run();
	}
};
