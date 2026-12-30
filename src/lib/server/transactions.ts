import { and, desc, eq, gte, inArray, isNull, lt, lte, ne, or, sql, type SQL } from 'drizzle-orm';
import { addDays, periodFor } from '#lib/domain/date.js';
import { accountBalance, assetsTowardTarget, goalBalance, type Entry } from '#lib/domain/balance.js';
import { budgetRange, categoryAllowance, monthlySavings, perMonth, monthStart, weekStart } from '#lib/domain/summary.js';
import { nextOccurrence } from '#lib/domain/schedule.js';
import type { TransactionInput, TransactionLinks } from '#lib/domain/transaction.js';
import type { Db } from './db/index.js';
import { accounts, categories, detections, goals, recurring, transactions } from './db/schema.js';

type Reader = Pick<Db, 'select'>;
type SaveResult =
	| { status: 'saved'; remaining: number | null }
	| { status: 'conflict' | 'invalid'; message: string };

const now = sql`CURRENT_TIMESTAMP`;

/** Aturan yang butuh database. Mengembalikan pesan jika ada yang salah. */
export function checkReferences(
	db: Reader,
	input: Pick<TransactionInput, 'type' | 'accountId' | 'toAccountId' | 'categoryId' | 'goalId'>,
	/** Nilai lama saat mengubah transaksi: akun atau kategori yang sudah diarsipkan tetap boleh dipertahankan. */
	keep: Partial<TransactionInput> = {}
): string | null {
	const activeAccount = (id: string, old?: string | null) =>
		id === old ||
		db.select({ id: accounts.id }).from(accounts).where(and(eq(accounts.id, id), isNull(accounts.archivedAt))).get();

	if (!activeAccount(input.accountId, keep.accountId)) return 'Akun tidak ditemukan atau sudah diarsipkan.';
	if (input.toAccountId && !activeAccount(input.toAccountId, keep.toAccountId))
		return 'Akun tujuan tidak ditemukan atau sudah diarsipkan.';

	if (input.categoryId) {
		const c = db.select().from(categories).where(eq(categories.id, input.categoryId)).get();
		if (!c || c.kind !== input.type || (c.archivedAt && c.id !== keep.categoryId))
			return 'Kategori tidak cocok dengan jenis transaksi.';
	}
	if (input.goalId) {
		const g = db.select().from(goals).where(eq(goals.id, input.goalId)).get();
		if (!g || g.kind === 'assets' || (g.archivedAt && g.id !== keep.goalId)) return 'Dana tidak ditemukan.';
		if (input.type === 'transfer' && g.accountId !== input.accountId && g.accountId !== input.toAccountId)
			return 'Transfer ini tidak melewati akun tempat dana disimpan.';
	}
	return null;
}

export function saveTransaction(db: Db, input: TransactionInput, links: TransactionLinks = {}): SaveResult {
	return db.transaction((tx): SaveResult => {
		const existing = tx.select().from(transactions).where(eq(transactions.id, input.id)).get();
		if (existing) {
			const keys = ['type', 'amount', 'occurredOn', 'accountId', 'toAccountId', 'categoryId', 'goalId'] as const;
			// Kiriman ulang karena jaringan putus dianggap berhasil.
			return keys.every((k) => existing[k] === input[k])
				? { status: 'saved', remaining: remainingBudget(tx, input) }
				: {
						status: 'conflict',
						message: 'Catatan sebelumnya ternyata sudah tersimpan. Cek riwayat sebelum mencatat lagi.'
					};
		}

		const problem = checkReferences(tx, input);
		if (problem) return { status: 'invalid', message: problem };

		if (links.recurring) {
			const r = tx.select().from(recurring).where(eq(recurring.id, links.recurring.id)).get();
			if (!r || r.nextDate !== links.recurring.date)
				return { status: 'conflict', message: 'Jadwal ini sudah dicatat atau dilewati.' };
			tx.insert(transactions).values({ ...input, recurringId: r.id, recurringDate: r.nextDate }).run();
			advance(tx, r);
		} else {
			tx.insert(transactions).values(input).run();
		}

		if (links.detectionIds?.length) {
			tx.update(detections)
				.set({ transactionId: input.id })
				.where(and(inArray(detections.id, links.detectionIds), isNull(detections.transactionId)))
				.run();
		}
		return { status: 'saved', remaining: remainingBudget(tx, input) };
	});
}

export function advance(db: Pick<Db, 'update'>, r: typeof recurring.$inferSelect) {
	db.update(recurring)
		.set({ nextDate: nextOccurrence(r.startDate, r.frequency, r.nextDate) })
		.where(eq(recurring.id, r.id))
		.run();
}

export function updateTransaction(db: Db, input: TransactionInput): string | null {
	return db.transaction((tx) => {
		const old = tx.select().from(transactions).where(eq(transactions.id, input.id)).get();
		if (!old || old.type !== input.type) return 'Transaksi tidak ditemukan.';
		const problem = checkReferences(tx, input, old as TransactionInput);
		if (problem) return problem;
		tx.update(transactions).set({ ...input, updatedAt: now }).where(eq(transactions.id, input.id)).run();
		return null;
	});
}

/** `restore` dipakai tombol Urungkan: notifikasi atau jadwalnya kembali ke daftar tunggu. */
export function deleteTransaction(db: Db, id: string, restore = false): boolean {
	return db.transaction((tx) => {
		const old = tx.select().from(transactions).where(eq(transactions.id, id)).get();
		if (!old) return false;
		tx.update(detections)
			.set({ transactionId: null, dismissedAt: restore ? null : now })
			.where(eq(detections.transactionId, id))
			.run();
		tx.delete(transactions).where(eq(transactions.id, id)).run();
		if (restore && old.recurringId && old.recurringDate) {
			const r = tx.select().from(recurring).where(eq(recurring.id, old.recurringId)).get();
			if (r && r.nextDate === nextOccurrence(r.startDate, r.frequency, old.recurringDate))
				tx.update(recurring).set({ nextDate: old.recurringDate }).where(eq(recurring.id, r.id)).run();
		}
		return true;
	});
}

export function setNote(db: Db, id: string, note: string | null): boolean {
	return db.update(transactions).set({ note, updatedAt: now }).where(eq(transactions.id, id)).run().changes > 0;
}

/** Sisa anggaran kategori di minggu atau bulan transaksi itu, atau null jika tidak relevan. */
function remainingBudget(db: Reader, input: TransactionInput): number | null {
	if (input.type !== 'expense' || input.goalId || !input.categoryId) return null;
	const category = db
		.select({ budget: categories.budget, period: categories.budgetPeriod })
		.from(categories)
		.where(eq(categories.id, input.categoryId))
		.get();
	if (category?.budget == null) return null;
	return category.budget - (spentByCategory(db, budgetRange(input.occurredOn, category.period)).get(input.categoryId) ?? 0);
}

const within = (start: string, end: string) => and(gte(transactions.occurredOn, start), lt(transactions.occurredOn, end));

/** Pengeluaran rutin per kategori. Belanja dari dana keinginan tidak ikut dihitung. */
function spentByCategory(db: Reader, { start, end }: { start: string; end: string }): Map<string, number> {
	return new Map(
		db
			.select({ id: transactions.categoryId, total: sql<number>`sum(${transactions.amount})` })
			.from(transactions)
			.where(and(eq(transactions.type, 'expense'), isNull(transactions.goalId), within(start, end)))
			.groupBy(transactions.categoryId)
			.all()
			.map((r) => [r.id!, r.total])
	);
}

function entries(db: Reader, before?: string): Entry[] {
	return db
		.select({
			type: transactions.type,
			amount: transactions.amount,
			accountId: transactions.accountId,
			toAccountId: transactions.toAccountId,
			goalId: transactions.goalId
		})
		.from(transactions)
		.where(before ? lt(transactions.occurredOn, before) : undefined)
		.all();
}

export function listAccounts(db: Db) {
	const all = entries(db);
	return db
		.select()
		.from(accounts)
		.where(isNull(accounts.archivedAt))
		.orderBy(accounts.createdAt, sql`rowid`)
		.all()
		.map((a) => ({ id: a.id, name: a.name, type: a.type, balance: accountBalance(a, all) }));
}

export function listGoals(db: Db) {
	const all = entries(db);
	return db
		.select()
		.from(goals)
		.where(and(isNull(goals.archivedAt), ne(goals.kind, 'assets')))
		.orderBy(sql`kind = 'emergency' DESC`, goals.createdAt, sql`rowid`)
		.all()
		.map((g) => ({
			id: g.id,
			name: g.name,
			kind: g.kind,
			accountId: g.accountId!,
			target: g.targetAmount,
			monthly: g.monthlyAmount,
			balance: goalBalance(g, all)
		}));
}

/** Target aset jangka panjang, atau null jika belum dibuat. */
export function assetTarget(db: Db) {
	const g = db.select().from(goals).where(and(eq(goals.kind, 'assets'), isNull(goals.archivedAt))).get();
	if (!g) return null;
	const saved = assetsTowardTarget(
		listAccounts(db).map((a) => a.balance),
		listGoals(db).filter((x) => x.kind === 'wish').map((x) => x.balance)
	);
	return { id: g.id, name: g.name, target: g.targetAmount, monthly: g.monthlyAmount, saved };
}

/** Kategori aktif, yang paling sering dipakai 30 hari terakhir lebih dulu. */
export function listCategories(db: Db, date: string) {
	const spent = {
		month: spentByCategory(db, budgetRange(date, 'month')),
		week: spentByCategory(db, budgetRange(date, 'week')),
		today: spentByCategory(db, { start: date, end: addDays(date, 1) })
	};
	const usage = new Map(
		db
			.select({ id: transactions.categoryId, count: sql<number>`count(*)` })
			.from(transactions)
			.where(gte(transactions.occurredOn, addDays(date, -30)))
			.groupBy(transactions.categoryId)
			.all()
			.map((r) => [r.id, r.count])
	);
	return db
		.select()
		.from(categories)
		.where(isNull(categories.archivedAt))
		.orderBy(sql`rowid`)
		.all()
		.map((c) => ({ ...c, spent: spent[c.budgetPeriod].get(c.id) ?? 0, spentToday: spent.today.get(c.id) ?? 0 }))
		.map((c) => ({
			id: c.id,
			name: c.name,
			kind: c.kind,
			icon: c.icon,
			budget: c.budget,
			period: c.budgetPeriod,
			perDay: c.perDay,
			spent: c.spent,
			spentToday: c.spentToday,
			remaining: c.budget == null ? null : c.budget - c.spent,
			/** Sisa jatah hari ini. Negatif berarti lewat, 0 jika tidak dibagi per hari. */
			daily:
				c.budget == null || !c.perDay
					? 0
					: categoryAllowance({ ...c, budget: c.budget, period: c.budgetPeriod, createdOn: c.createdAt.slice(0, 10) }, date)
		}))
		.sort((a, b) => (usage.get(b.id) ?? 0) - (usage.get(a.id) ?? 0));
}

export function lastUsedAccountId(db: Db): string | null {
	return (
		db
			.select({ id: transactions.accountId })
			.from(transactions)
			.innerJoin(accounts, eq(accounts.id, transactions.accountId))
			.where(and(isNull(accounts.archivedAt), sql`${transactions.type} IN ('expense','income')`))
			.orderBy(desc(transactions.createdAt), sql`${transactions}.rowid DESC`)
			.limit(1)
			.get()?.id ?? null
	);
}

export type Row = ReturnType<typeof describe>[number];

function describe(db: Db, rows: (typeof transactions.$inferSelect)[]) {
	const account = new Map(db.select().from(accounts).all().map((a) => [a.id, a.name]));
	const category = new Map(db.select().from(categories).all().map((c) => [c.id, c]));
	const goal = new Map(db.select().from(goals).all().map((g) => [g.id, g.name]));
	return rows.map((t) => ({
		...t,
		account: account.get(t.accountId)!,
		toAccount: t.toAccountId ? account.get(t.toAccountId)! : null,
		category: t.categoryId ? category.get(t.categoryId)!.name : null,
		icon: t.categoryId ? category.get(t.categoryId)!.icon : null,
		goal: t.goalId ? goal.get(t.goalId)! : null
	}));
}

export function searchTransactions(
	db: Db,
	filter: { type?: 'expense' | 'income' | 'transfer'; query?: string; limit?: number } = {}
): Row[] {
	const where: (SQL | undefined)[] = [filter.type ? eq(transactions.type, filter.type) : undefined];
	const query = filter.query?.trim();
	if (query) {
		const pattern = `%${query.replace(/[\\%_]/g, '\\$&')}%`;
		const match = (column: SQL) => sql`${column} LIKE ${pattern} ESCAPE '\\'`;
		where.push(
			or(
				match(sql`coalesce(${transactions.note}, '')`),
				inArray(transactions.categoryId, db.select({ id: categories.id }).from(categories).where(match(sql`${categories.name}`))),
				inArray(transactions.accountId, db.select({ id: accounts.id }).from(accounts).where(match(sql`${accounts.name}`))),
				inArray(transactions.goalId, db.select({ id: goals.id }).from(goals).where(match(sql`${goals.name}`)))
			)
		);
	}
	const rows = db
		.select()
		.from(transactions)
		.where(and(...where))
		.orderBy(desc(transactions.occurredOn), desc(transactions.createdAt), sql`rowid DESC`)
		.limit(filter.limit ?? -1)
		.all();
	return describe(db, rows);
}

export function getTransaction(db: Db, id: string): Row | null {
	return describe(db, db.select().from(transactions).where(eq(transactions.id, id)).all())[0] ?? null;
}

/** Total keluar minggu ini (Senin sampai hari ini) dan kategori terbesarnya. */
export function weekSpending(db: Db, today: string) {
	const rows = db
		.select({ name: categories.name, total: sql<number>`sum(${transactions.amount})` })
		.from(transactions)
		.innerJoin(categories, eq(categories.id, transactions.categoryId))
		.where(and(eq(transactions.type, 'expense'), gte(transactions.occurredOn, weekStart(today)), lte(transactions.occurredOn, today)))
		.groupBy(categories.id)
		.orderBy(sql`2 DESC`)
		.all();
	return { total: rows.reduce((a, r) => a + r.total, 0), top: rows[0] ?? null };
}

export function monthSummary(db: Db, date: string) {
	const { start, end } = periodFor(date);
	const sum = (condition: SQL) => sql<number>`coalesce(sum(CASE WHEN ${condition} THEN ${transactions.amount} END), 0)`;
	const total = db
		.select({
			income: sum(sql`type = 'income'`),
			routine: sum(sql`type = 'expense' AND goal_id IS NULL`),
			fromGoals: sum(sql`type = 'expense' AND goal_id IS NOT NULL`)
		})
		.from(transactions)
		.where(within(start, end))
		.get()!;

	const current = spentByCategory(db, periodFor(start));
	const previous = spentByCategory(db, periodFor(monthStart(start, -1)));
	const byCategory = db
		.select()
		.from(categories)
		.where(eq(categories.kind, 'expense'))
		.all()
		.map((c) => ({ id: c.id, name: c.name, icon: c.icon, spent: current.get(c.id) ?? 0, before: previous.get(c.id) ?? 0 }))
		.filter((c) => c.spent || c.before)
		.sort((a, b) => b.spent - a.spent || b.before - a.before);

	return { ...total, net: total.income - total.routine - total.fromGoals, byCategory };
}

/**
 * Gaji dan tabungan per bulan, untuk dibandingkan dengan anggaran. Gaji diambil dari jadwal pemasukan yang berjalan.
 * Tanpa jadwal, dipakai pemasukan bulan lalu, lalu bulan ini; `month` menyebut bulannya.
 */
export function incomePlan(db: Db, date: string) {
	const scheduled = db
		.select()
		.from(recurring)
		.where(and(eq(recurring.type, 'income'), isNull(recurring.pausedAt), sql`(end_date IS NULL OR end_date >= ${date})`))
		.all()
		.reduce((sum, r) => sum + perMonth(r.amount, r.frequency), 0);
	let income = scheduled;
	let month: string | null = null;
	for (const offset of [-1, 0]) {
		if (income) break;
		month = monthStart(date, offset);
		income = monthSummary(db, month).income;
	}
	const total = (kind: 'wish' | 'emergency') =>
		listGoals(db).filter((g) => g.kind === kind && g.balance < g.target).reduce((sum, g) => sum + (g.monthly ?? 0), 0);
	return {
		income,
		month,
		savings: monthlySavings({ wishes: total('wish'), emergency: total('emergency'), assets: assetTarget(db)?.monthly ?? 0 })
	};
}

/** Total saldo di akhir tiap bulan, paling banyak 6 bulan, dimulai saat akun pertama dibuat. */
export function balanceHistory(db: Db, today: string) {
	const all = db.select().from(accounts).all();
	const first = [
		...all.map((a) => a.createdAt.slice(0, 7)),
		db.select({ d: sql<string | null>`min(occurred_on)` }).from(transactions).get()?.d?.slice(0, 7) ?? '9999'
	].sort()[0];
	const points = [];
	for (let offset = -5; offset <= 0; offset++) {
		const start = monthStart(today, offset);
		if (start.slice(0, 7) < first) continue;
		const until = entries(db, monthStart(today, offset + 1));
		points.push({ month: start, total: all.reduce((sum, a) => sum + accountBalance(a, until), 0) });
	}
	return points;
}
