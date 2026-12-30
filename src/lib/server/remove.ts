import { eq, isNotNull, sql } from 'drizzle-orm';
import type { Db } from './db/index.js';
import { accounts, categories, detections, goals, recurring, transactions } from './db/schema.js';
import { restoreGoal } from './goals.js';

const tables = { account: accounts, category: categories, goal: goals };
type Kind = keyof typeof tables;
export const isKind = (value: unknown): value is Kind => typeof value === 'string' && Object.hasOwn(tables, value);

/** ID yang sudah dirujuk catatan lain. Yang ini hanya boleh diarsipkan, supaya riwayatnya tetap utuh. */
export function usedIds(db: Db, kind: Kind): string[] {
	const ids = new Set<string | null>();
	for (const table of [transactions, recurring]) {
		const columns = kind === 'account' ? [table.accountId, table.toAccountId] : [kind === 'category' ? table.categoryId : table.goalId];
		for (const column of columns) for (const row of db.selectDistinct({ id: column }).from(table).all()) ids.add(row.id);
	}
	if (kind === 'account')
		for (const table of [goals, detections]) for (const row of db.selectDistinct({ id: table.accountId }).from(table).all()) ids.add(row.id);
	return [...ids].filter((id) => id !== null);
}

/** Menghapus permanen, hanya jika belum pernah dipakai. Mengembalikan pesan jika tidak bisa. */
export function removeUnused(db: Db, kind: Kind, id: string): string | null {
	return db.transaction((tx) => {
		if (usedIds(tx as unknown as Db, kind).includes(id)) return 'Sudah dipakai di catatan lain, jadi hanya bisa diarsipkan.';
		tx.delete(tables[kind]).where(eq(tables[kind].id, id)).run();
		return null;
	});
}

const goalLabel = { wish: 'Dana keinginan', emergency: 'Dana darurat', assets: 'Target aset' };
const accountLabel = { bank: 'Bank', ewallet: 'E-wallet', cash: 'Tunai', investment: 'Investasi' };
const accountIcon = { bank: 'bank', ewallet: 'wallet', cash: 'money', investment: 'chart' };

/** Semua yang diarsipkan, untuk halaman Arsip. */
export function listArchived(db: Db) {
	const [usedAccounts, usedCategories, usedGoals] = [usedIds(db, 'account'), usedIds(db, 'category'), usedIds(db, 'goal')];
	return [
		...db.select().from(goals).where(isNotNull(goals.archivedAt)).orderBy(sql`rowid`).all().map((g) => ({
			kind: 'goal' as const, id: g.id, name: g.name, icon: g.kind === 'emergency' ? 'shield' : 'flag',
			sub: goalLabel[g.kind], target: g.targetAmount, used: usedGoals.includes(g.id)
		})),
		...db.select().from(accounts).where(isNotNull(accounts.archivedAt)).orderBy(sql`rowid`).all().map((a) => ({
			kind: 'account' as const, id: a.id, name: a.name, icon: accountIcon[a.type],
			sub: accountLabel[a.type], target: null, used: usedAccounts.includes(a.id)
		})),
		...db.select().from(categories).where(isNotNull(categories.archivedAt)).orderBy(sql`rowid`).all().map((c) => ({
			kind: 'category' as const, id: c.id, name: c.name, icon: c.icon,
			sub: c.kind === 'income' ? 'Pemasukan' : 'Pengeluaran', target: null, used: usedCategories.includes(c.id)
		}))
	];
}

/** Mengembalikan yang diarsipkan. Mengembalikan pesan jika belum bisa. */
export function restore(db: Db, kind: Kind, id: string): string | null {
	if (kind === 'goal') return restoreGoal(db, id);
	db.update(tables[kind]).set({ archivedAt: null }).where(eq(tables[kind].id, id)).run();
	return null;
}
