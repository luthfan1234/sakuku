import { and, asc, eq, gte, inArray, isNull, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { today } from '#lib/domain/date.js';
import { matchAccount, parseNotification } from '#lib/domain/notification.js';
import type { Db } from './db/index.js';
import { accounts, detections, transactions } from './db/schema.js';

const MINUTE = 60_000;
const DUPLICATE_MS = MINUTE;
const RELATED_MS = 15 * MINUTE;
const MAX_WAITING = 200;

type Notification = { device: 'android' | 'iphone'; app: string; title: string; body: string };
export type ReceiveResult = 'waiting' | 'ignored' | 'duplicate' | 'full';

/** Isi notifikasi hanya dibaca di sini. Yang disimpan cuma nominal, arah, nama aplikasi, dan toko. */
export function receiveNotification(db: Db, n: Notification, now = Date.now()): ReceiveResult {
	const parsed = parseNotification(n.title, n.body);
	if (!parsed) return 'ignored';

	return db.transaction((tx): ReceiveResult => {
		// Pintasan dan aplikasi bank kadang mengirim hal yang sama dua kali.
		const twin = tx
			.select({ id: detections.id })
			.from(detections)
			.where(
				and(
					eq(detections.app, n.app),
					eq(detections.type, parsed.type),
					eq(detections.amount, parsed.amount),
					gte(detections.receivedAt, now - DUPLICATE_MS)
				)
			)
			.get();
		if (twin) return 'duplicate';

		const waiting = tx
			.select({ count: sql<number>`count(*)` })
			.from(detections)
			.where(isWaiting)
			.get()!.count;
		if (waiting >= MAX_WAITING) return 'full';

		const active = tx.select().from(accounts).where(isNull(accounts.archivedAt)).all();
		tx.insert(detections)
			.values({
				id: randomUUID(),
				device: n.device,
				app: n.app,
				...parsed,
				accountId: matchAccount(n.app, active),
				occurredOn: today(new Date(now)),
				receivedAt: now
			})
			.run();
		return 'waiting';
	});
}

const isWaiting = and(isNull(detections.transactionId), isNull(detections.dismissedAt));

export type Waiting = {
	/** Dua ID jika uang keluar dan masuk digabung menjadi satu transfer. */
	ids: string[];
	type: 'expense' | 'income' | 'transfer';
	amount: number;
	app: string;
	merchant: string | null;
	accountId: string | null;
	toAccountId: string | null;
	occurredOn: string;
	maybeRecorded: boolean;
};

export function listWaiting(db: Db): Waiting[] {
	const rows = db.select().from(detections).where(isWaiting).orderBy(asc(detections.receivedAt)).all();
	const used = new Set<string>();
	const result: Waiting[] = [];

	for (const d of rows) {
		if (used.has(d.id)) continue;
		used.add(d.id);
		const pair = rows.find(
			(o) =>
				!used.has(o.id) &&
				o.type !== d.type &&
				o.amount === d.amount &&
				o.accountId &&
				d.accountId &&
				o.accountId !== d.accountId &&
				o.receivedAt - d.receivedAt <= RELATED_MS
		);
		if (pair) {
			used.add(pair.id);
			const [from, to] = d.type === 'expense' ? [d, pair] : [pair, d];
			result.push({
				ids: [from.id, to.id],
				type: 'transfer',
				amount: d.amount,
				app: `${from.app} → ${to.app}`,
				merchant: null,
				accountId: from.accountId,
				toAccountId: to.accountId,
				occurredOn: from.occurredOn,
				maybeRecorded: false
			});
			continue;
		}
		result.push({
			ids: [d.id],
			type: d.type,
			amount: d.amount,
			app: d.app,
			merchant: d.merchant,
			accountId: d.accountId,
			toAccountId: null,
			occurredOn: d.occurredOn,
			maybeRecorded: wasRecordedByHand(db, d)
		});
	}
	return result.reverse();
}

function wasRecordedByHand(db: Db, d: typeof detections.$inferSelect): boolean {
	const seconds = Math.round(d.receivedAt / 1000);
	return !!db
		.select({ id: transactions.id })
		.from(transactions)
		.where(
			and(
				eq(transactions.type, d.type),
				eq(transactions.amount, d.amount),
				sql`abs(unixepoch(${transactions.createdAt}) - ${seconds}) <= ${RELATED_MS / 1000}`,
				sql`NOT EXISTS (SELECT 1 FROM detections WHERE transaction_id = ${transactions.id})`
			)
		)
		.get();
}

export function dismissDetections(db: Db, ids: string[]) {
	if (ids.length === 0) return;
	db.update(detections)
		.set({ dismissedAt: sql`CURRENT_TIMESTAMP` })
		.where(and(inArray(detections.id, ids), isWaiting))
		.run();
}

/** Perangkat yang mengirim notifikasi transaksi dalam 30 hari terakhir. */
export function activeDevices(db: Db, now = Date.now()): Set<string> {
	return new Set(
		db
			.selectDistinct({ device: detections.device })
			.from(detections)
			.where(gte(detections.receivedAt, now - 30 * 24 * 60 * MINUTE))
			.all()
			.map((r) => r.device)
	);
}
