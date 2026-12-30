import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { MAX_AMOUNT, parseRupiah } from '#lib/domain/money.js';
import type { Db } from './db/index.js';
import { accounts, goals } from './db/schema.js';

export type GoalKind = 'wish' | 'emergency' | 'assets';
export const isGoalKind = (v: unknown): v is GoalKind => v === 'wish' || v === 'emergency' || v === 'assets';

/** Isian kosong menjadi null, isian yang tidak terbaca menjadi undefined. */
export function money(form: FormData, key: string): number | null | undefined {
	const raw = String(form.get(key) ?? '').trim();
	return raw === '' ? null : (parseRupiah(raw) ?? undefined);
}

const activeAssets = and(eq(goals.kind, 'assets'), isNull(goals.archivedAt));

/** Mengembalikan pesan jika ada isian yang salah. */
export function createGoal(db: Db, form: FormData): string | null {
	const kind = form.get('kind');
	const name = String(form.get('name') ?? '').trim().slice(0, 40);
	const target = money(form, 'target');
	const opening = money(form, 'opening') ?? 0;
	const monthly = money(form, 'monthly');
	if (!isGoalKind(kind)) return 'Jenis dana tidak dikenal.';
	if (target === undefined || monthly === undefined) return 'Nominal tidak terbaca.';
	if (!name || !target) return 'Isi nama dan target.';

	return db.transaction((tx) => {
		const assets = tx.select().from(goals).where(activeAssets).get();
		if (kind === 'assets') {
			if (assets) return 'Target aset sudah ada. Ubah yang sudah ada saja.';
			tx.insert(goals).values({ id: randomUUID(), name, kind, targetAmount: target, monthlyAmount: monthly || null }).run();
			return null;
		}
		const account = tx
			.select({ id: accounts.id })
			.from(accounts)
			.where(and(eq(accounts.id, String(form.get('accountId'))), isNull(accounts.archivedAt)))
			.get();
		if (!account) return 'Pilih akun tempat dana disimpan.';

		// Setoran diambil dari tabungan, jadi yang masuk ke target aset tiap bulan berkurang.
		if (kind === 'wish' && form.get('source') === 'savings' && assets?.monthlyAmount && monthly) {
			if (monthly >= assets.monthlyAmount) return 'Setorannya sebesar atau lebih besar dari tabungan bulananmu. Kecilkan setorannya.';
			tx.update(goals).set({ monthlyAmount: assets.monthlyAmount - monthly }).where(eq(goals.id, assets.id)).run();
		}
		tx.insert(goals)
			.values({
				id: randomUUID(),
				name,
				kind,
				accountId: account.id,
				targetAmount: target,
				openingAmount: Math.min(opening, MAX_AMOUNT),
				monthlyAmount: monthly || null
			})
			.run();
		return null;
	});
}

export function updateGoal(db: Db, id: string, form: FormData): string | null {
	const name = String(form.get('name') ?? '').trim().slice(0, 40);
	const target = money(form, 'target');
	const monthly = money(form, 'monthly');
	if (target === undefined || monthly === undefined) return 'Nominal tidak terbaca.';
	if (!name || !target) return 'Isi nama dan target.';
	db.update(goals).set({ name, targetAmount: target, monthlyAmount: monthly || null }).where(eq(goals.id, id)).run();
	return null;
}

export function listArchivedGoals(db: Db) {
	return db.select({ id: goals.id, name: goals.name, kind: goals.kind }).from(goals).where(isNotNull(goals.archivedAt)).orderBy(sql`rowid`).all();
}

/** Mengembalikan dana. Mengembalikan pesan jika belum bisa. */
export function restoreGoal(db: Db, id: string): string | null {
	const goal = db.select().from(goals).where(eq(goals.id, id)).get();
	if (!goal) return 'Dana tidak ditemukan.';
	if (goal.kind === 'assets' && db.select({ id: goals.id }).from(goals).where(activeAssets).get())
		return 'Sudah ada target aset lain. Arsipkan dulu yang itu.';
	const account = goal.accountId ? db.select().from(accounts).where(eq(accounts.id, goal.accountId)).get() : null;
	if (account?.archivedAt) return `Kembalikan dulu akun ${account.name}, tempat dana ini disimpan.`;
	db.update(goals).set({ archivedAt: null }).where(eq(goals.id, id)).run();
	return null;
}

export function archiveGoal(db: Db, id: string) {
	db.update(goals).set({ archivedAt: sql`CURRENT_TIMESTAMP` }).where(eq(goals.id, id)).run();
}
