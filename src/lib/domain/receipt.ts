import { isDate } from './date.js';
import { MAX_AMOUNT } from './money.js';

export type Receipt = {
	amount: number;
	merchant: string | null;
	date: string | null;
	category: string | null;
};

/** Memeriksa jawaban model. Hasilnya tetap harus dikonfirmasi pengguna sebelum disimpan. */
export function parseReceipt(answer: unknown, categories: string[], today: string): Receipt | null {
	if (typeof answer !== 'object' || answer === null) return null;
	const a = answer as Record<string, unknown>;
	const amount = Number(a.total);
	if (!Number.isSafeInteger(amount) || amount <= 0 || amount > MAX_AMOUNT) return null;
	return {
		amount,
		merchant: typeof a.merchant === 'string' ? a.merchant.trim().slice(0, 60) || null : null,
		date: isDate(a.date) && a.date <= today ? a.date : null,
		category: categories.find((c) => c === a.category) ?? null
	};
}
