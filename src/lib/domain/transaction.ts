import { isDate } from './date.js';
import { MAX_AMOUNT } from './money.js';

export type TransactionInput = {
	id: string;
	type: 'expense' | 'income' | 'transfer';
	amount: number;
	occurredOn: string;
	accountId: string;
	toAccountId: string | null;
	categoryId: string | null;
	goalId: string | null;
	note: string | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const isId = (v: unknown): v is string => typeof v === 'string' && UUID.test(v);

type Result = { ok: true; value: TransactionInput } | { ok: false; message: string };
const fail = (message: string): Result => ({ ok: false, message });

export function cleanNote(note: unknown): string | null {
	return typeof note === 'string' ? note.trim().slice(0, 200) || null : null;
}

/** Memeriksa bentuk data. Aturan yang butuh database ada di server/transactions.ts. */
export function parseTransaction(body: unknown): Result {
	if (typeof body !== 'object' || body === null) return fail('Data tidak terbaca.');
	const b = body as Record<string, unknown>;

	if (!isId(b.id)) return fail('ID transaksi tidak valid.');
	if (b.type !== 'expense' && b.type !== 'income' && b.type !== 'transfer')
		return fail('Jenis transaksi tidak dikenal.');
	if (!Number.isSafeInteger(b.amount) || (b.amount as number) <= 0 || (b.amount as number) > MAX_AMOUNT)
		return fail('Nominal harus lebih dari Rp0.');
	if (!isDate(b.occurredOn)) return fail('Tanggal tidak valid.');
	if (!isId(b.accountId)) return fail('Pilih akun dulu.');

	const transfer = b.type === 'transfer';
	if (transfer && !isId(b.toAccountId)) return fail('Pilih akun tujuan dulu.');
	if (transfer && b.toAccountId === b.accountId)
		return fail('Akun asal dan tujuan tidak boleh sama.');
	if (!transfer && !isId(b.categoryId)) return fail('Pilih kategori dulu.');
	if (b.goalId != null && (!isId(b.goalId) || b.type === 'income')) return fail('Dana tidak valid.');

	return {
		ok: true,
		value: {
			id: b.id,
			type: b.type,
			amount: b.amount as number,
			occurredOn: b.occurredOn,
			accountId: b.accountId,
			toAccountId: transfer ? (b.toAccountId as string) : null,
			categoryId: transfer ? null : (b.categoryId as string),
			goalId: (b.goalId as string | null | undefined) ?? null,
			note: cleanNote(b.note)
		}
	};
}

export type TransactionLinks = {
	detectionIds?: string[];
	recurring?: { id: string; date: string };
};

/** Asal transaksi: notifikasi atau jadwal yang diselesaikan oleh catatan ini. */
export function parseLinks(body: unknown): TransactionLinks {
	const b = (body ?? {}) as { detectionIds?: unknown; recurring?: { id?: unknown; date?: unknown } };
	const links: TransactionLinks = {};
	if (Array.isArray(b.detectionIds)) links.detectionIds = b.detectionIds.filter(isId).slice(0, 2);
	if (isId(b.recurring?.id) && isDate(b.recurring.date))
		links.recurring = { id: b.recurring.id, date: b.recurring.date };
	return links;
}
