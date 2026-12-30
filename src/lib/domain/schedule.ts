import { addDays } from './date.js';

export type Frequency = 'weekly' | 'monthly' | 'yearly';

export const frequencyLabel: Record<Frequency, string> = {
	weekly: 'Tiap minggu',
	monthly: 'Tiap bulan',
	yearly: 'Tiap tahun'
};

/**
 * Jadwal ke-n, dihitung dari tanggal awal. Tanggal 29 sampai 31 jatuh di hari terakhir
 * bulan yang lebih pendek, lalu kembali ke tanggal asalnya di bulan berikutnya.
 */
export function occurrence(start: string, frequency: Frequency, n: number): string {
	if (frequency === 'weekly') return addDays(start, n * 7);
	const [year, month, day] = start.split('-').map(Number);
	const months = month - 1 + n * (frequency === 'yearly' ? 12 : 1);
	const lastDay = new Date(Date.UTC(year, months + 1, 0)).getUTCDate();
	return new Date(Date.UTC(year, months, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

/** Jadwal pertama setelah `after`. */
export function nextOccurrence(start: string, frequency: Frequency, after: string): string {
	const days = (Date.parse(after) - Date.parse(start)) / 86_400_000;
	const span = frequency === 'weekly' ? 7 : frequency === 'monthly' ? 31 : 366;
	let n = Math.max(0, Math.floor(days / span));
	while (occurrence(start, frequency, n) <= after) n++;
	return occurrence(start, frequency, n);
}
