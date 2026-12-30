import { and, asc, eq, isNull, lte, or, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { today } from '#lib/domain/date.js';
import type { Db } from './db/index.js';
import { accounts, categories, goals, recurring, transactions } from './db/schema.js';
import { advance, checkReferences } from './transactions.js';

const due = (date: string) =>
	and(
		isNull(recurring.pausedAt),
		lte(recurring.nextDate, date),
		or(isNull(recurring.endDate), sql`${recurring.nextDate} <= ${recurring.endDate}`)
	);

/** Mencatat semua jadwal otomatis yang sudah jatuh tempo, termasuk yang terlewat saat server mati. */
export function processDue(db: Db, date = today()): number {
	return db.transaction((tx) => {
		let saved = 0;
		const skip = new Set<string>();
		for (;;) {
			const r = tx
				.select()
				.from(recurring)
				.where(and(eq(recurring.autoPost, true), due(date)))
				.orderBy(asc(recurring.nextDate))
				.all()
				.find((x) => !skip.has(x.id));
			if (!r) return saved;
			// Akun atau kategorinya bermasalah: biarkan muncul di daftar tunggu.
			if (checkReferences(tx, r)) {
				skip.add(r.id);
				continue;
			}
			const added = tx
				.insert(transactions)
				.values({
					id: randomUUID(),
					type: r.type,
					amount: r.amount,
					occurredOn: r.nextDate,
					accountId: r.accountId,
					toAccountId: r.toAccountId,
					categoryId: r.categoryId,
					goalId: r.goalId,
					note: r.name,
					recurringId: r.id,
					recurringDate: r.nextDate
				})
				.onConflictDoNothing()
				.run();
			saved += added.changes;
			advance(tx, r);
		}
	});
}

export function listDue(db: Db, date = today()) {
	return db.select().from(recurring).where(due(date)).orderBy(asc(recurring.nextDate)).all();
}

export function skipDue(db: Db, id: string, date: string) {
	db.transaction((tx) => {
		const r = tx.select().from(recurring).where(and(eq(recurring.id, id), eq(recurring.nextDate, date))).get();
		if (r) advance(tx, r);
	});
}

export function listRecurring(db: Db) {
	const name = (table: typeof accounts | typeof categories | typeof goals) =>
		new Map<string, string>(db.select({ id: table.id, name: table.name }).from(table).all().map((x) => [x.id, x.name]));
	const [account, category, goal] = [name(accounts), name(categories), name(goals)];
	return db
		.select()
		.from(recurring)
		.orderBy(sql`paused_at IS NOT NULL`, asc(recurring.nextDate))
		.all()
		.map((r) => ({
			...r,
			account: account.get(r.accountId)!,
			toAccount: r.toAccountId ? account.get(r.toAccountId)! : null,
			category: r.categoryId ? category.get(r.categoryId)! : null,
			goal: r.goalId ? goal.get(r.goalId)! : null,
			ended: !!r.endDate && r.nextDate > r.endDate
		}));
}
