import { formatShortDate, today } from '#lib/domain/date.js';
import type { Db } from './db/index.js';
import { listWaiting } from './detections.js';
import { listDue } from './recurring.js';

export type QueueItem = {
	key: string;
	source: 'notification' | 'schedule';
	from: string;
	when: string;
	title: string;
	hint: string | null;
	type: 'expense' | 'income' | 'transfer';
	amount: number;
	occurredOn: string;
	accountId: string | null;
	toAccountId: string | null;
	categoryId: string | null;
	goalId: string | null;
	note: string | null;
	detectionIds: string[];
	recurring: { id: string; date: string } | null;
};

/** Semua yang menunggu konfirmasi: jadwal jatuh tempo lebih dulu, lalu notifikasi terbaru. */
export function listQueue(db: Db): QueueItem[] {
	const schedules = listDue(db).map(
		(r): QueueItem => ({
			key: `${r.id}:${r.nextDate}`,
			source: 'schedule',
			from: 'Transaksi berulang',
			when: formatShortDate(r.nextDate),
			title: r.name,
			hint: r.nextDate < today() ? 'Jadwalnya sudah lewat' : null,
			type: r.type,
			amount: r.amount,
			occurredOn: r.nextDate,
			accountId: r.accountId,
			toAccountId: r.toAccountId,
			categoryId: r.categoryId,
			goalId: r.goalId,
			note: r.name,
			detectionIds: [],
			recurring: { id: r.id, date: r.nextDate }
		})
	);
	const notifications = listWaiting(db).map(
		(d): QueueItem => ({
			key: d.ids.join('+'),
			source: 'notification',
			from: d.app,
			when: formatShortDate(d.occurredOn),
			title: d.merchant ?? (d.type === 'transfer' ? 'Pindah ke akun sendiri' : d.type === 'income' ? 'Uang masuk' : 'Uang keluar'),
			hint: d.maybeRecorded ? 'Mungkin sudah kamu catat manual' : null,
			type: d.type,
			amount: d.amount,
			occurredOn: d.occurredOn,
			accountId: d.accountId,
			toAccountId: d.toAccountId,
			categoryId: null,
			goalId: null,
			note: d.merchant,
			detectionIds: d.ids,
			recurring: null
		})
	);
	return [...schedules, ...notifications];
}
