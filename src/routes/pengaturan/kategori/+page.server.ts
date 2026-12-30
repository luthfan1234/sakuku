import { fail } from '@sveltejs/kit';
import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { today } from '#lib/domain/date.js';
import { categoryIcons } from '#lib/icons.js';
import { getDb } from '#lib/server/db/index.js';
import { categories, recurring } from '#lib/server/db/schema.js';
import { money } from '#lib/server/goals.js';
import { removeUnused, usedIds } from '#lib/server/remove.js';
import { incomePlan, listCategories } from '#lib/server/transactions.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const date = today();
	const db = getDb();
	const archived = db.select({ id: categories.id }).from(categories).where(isNotNull(categories.archivedAt)).all().length;
	return { date, archived, used: usedIds(db, 'category'), categories: listCategories(db, date), plan: incomePlan(db, date) };
};

const STARTER = [
	['Makan', 'expense', 'food'],
	['Transport', 'expense', 'move'],
	['Tagihan', 'expense', 'bill'],
	['Belanja', 'expense', 'bag'],
	['Hiburan', 'expense', 'play'],
	['Lainnya', 'expense', 'dots'],
	['Gaji', 'income', 'work'],
	['Lainnya', 'income', 'dots']
] as const;

function read(form: FormData) {
	const name = String(form.get('name') ?? '').trim().slice(0, 40);
	const icon = categoryIcons.find((i) => i === form.get('icon')) ?? 'dots';
	const budgetPeriod = form.get('period') === 'week' ? ('week' as const) : ('month' as const);
	return { name, icon, budget: money(form, 'budget'), budgetPeriod, perDay: form.get('perDay') === 'on' };
}
const isDuplicate = (e: unknown) => e instanceof Error && /UNIQUE/.test(`${e.message} ${e.cause}`);
const DUPLICATE = 'Nama itu sudah dipakai, mungkin oleh kategori di Pengaturan > Arsip.';

export const actions: Actions = {
	starter: () => {
		getDb()
			.insert(categories)
			.values(STARTER.map(([name, kind, icon]) => ({ id: randomUUID(), name, kind, icon, perDay: icon === 'food' || icon === 'move' })))
			// Yang namanya sama dan sudah diarsipkan dikembalikan, lengkap dengan batasnya.
			.onConflictDoUpdate({ target: [categories.name, categories.kind], set: { archivedAt: null } })
			.run();
	},

	add: async ({ request }) => {
		const form = await request.formData();
		const { name, icon, budget, budgetPeriod, perDay } = read(form);
		const kind = form.get('kind') === 'income' ? 'income' : 'expense';
		if (!name || budget === undefined) return fail(400, { message: 'Isi nama kategori.' });
		try {
			getDb()
				.insert(categories)
				.values({ id: randomUUID(), name, kind, icon, budget: kind === 'expense' ? budget || null : null, budgetPeriod, perDay: kind === 'expense' && perDay })
				.run();
		} catch (e) {
			if (!isDuplicate(e)) throw e;
			return fail(400, { message: DUPLICATE });
		}
	},

	save: async ({ request }) => {
		const form = await request.formData();
		const { name, icon, budget, budgetPeriod, perDay } = read(form);
		if (!name || budget === undefined) return fail(400, { message: 'Isi nama kategori.' });
		const db = getDb();
		const old = db.select().from(categories).where(eq(categories.id, String(form.get('id')))).get();
		if (!old) return fail(400, { message: 'Kategori tidak ditemukan.' });
		try {
			db.update(categories)
				.set({ name, icon, budget: old.kind === 'expense' ? budget || null : null, budgetPeriod, perDay: old.kind === 'expense' && perDay })
				.where(eq(categories.id, old.id))
				.run();
		} catch (e) {
			if (!isDuplicate(e)) throw e;
			return fail(400, { message: DUPLICATE });
		}
	},

	delete: async ({ request }) => {
		const message = removeUnused(getDb(), 'category', String((await request.formData()).get('id')));
		if (message) return fail(400, { message });
	},

	/** Untuk saat semua kategori terarsip. Satu per satu ada di Pengaturan > Arsip. */
	restore: () => {
		getDb().update(categories).set({ archivedAt: null }).where(isNotNull(categories.archivedAt)).run();
	},

	archive: async ({ request }) => {
		const id = String((await request.formData()).get('id'));
		const db = getDb();
		const used = db
			.select({ id: recurring.id })
			.from(recurring)
			.where(and(isNull(recurring.pausedAt), eq(recurring.categoryId, id)))
			.get();
		if (used) return fail(400, { message: 'Kategori ini masih dipakai transaksi berulang.' });
		db.update(categories).set({ archivedAt: sql`CURRENT_TIMESTAMP` }).where(eq(categories.id, id)).run();
	}
};
