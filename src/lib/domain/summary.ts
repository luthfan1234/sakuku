import { addDays, periodFor } from './date.js';

/** Rasio tabungan dalam persen, atau null jika tidak ada pemasukan. */
export function savingsRate(income: number, routine: number): number | null {
	return income > 0 ? Math.round(((income - routine) / income) * 100) : null;
}

export type BudgetStatus = 'normal' | 'near' | 'over';

export function budgetStatus(spent: number, budget: number): BudgetStatus {
	return spent > budget ? 'over' : spent >= budget * 0.8 ? 'near' : 'normal';
}

export const statusLabel: Record<BudgetStatus, string> = {
	normal: 'Aman',
	near: 'Hampir habis',
	over: 'Lewat batas'
};

export type BudgetPeriod = 'month' | 'week';

/** Minggu (Senin sampai Minggu) atau bulan anggaran yang memuat tanggal ini. `end` tidak termasuk. */
export function budgetRange(date: string, period: BudgetPeriod): { start: string; end: string } {
	if (period === 'month') return periodFor(date);
	const start = weekStart(date);
	return { start, end: addDays(start, 7) };
}

const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;

/** Batas dibagi rata ke semua hari di minggu atau bulan itu. */
export function averagePerDay(budget: number, date: string, period: BudgetPeriod): number {
	const { start, end } = budgetRange(date, period);
	return Math.floor(budget / daysBetween(start, end));
}

/**
 * Sisa jatah hari ini. Sisa anggaran tadi pagi dibagi rata sampai akhir minggu atau bulan, lalu dikurangi yang
 * terpakai hari ini. Negatif berarti hari ini lewat jatah. 0 jika anggarannya sudah habis.
 */
export function dailyAllowance(remaining: number, today: string, spentToday = 0, period: BudgetPeriod = 'month'): number {
	if (remaining <= 0) return 0;
	const days = daysBetween(today, budgetRange(today, period).end);
	return Math.floor((remaining + spentToday) / days) - spentToday;
}

/**
 * Sisa jatah hari ini untuk satu kategori. Kategori yang dibuat di tengah minggu atau bulan paling banyak mendapat
 * rata-ratanya, supaya anggaran sebulan tidak menumpuk di beberapa hari terakhir.
 */
export function categoryAllowance(
	c: { budget: number; spent: number; spentToday: number; period: BudgetPeriod; createdOn: string },
	today: string
): number {
	const daily = dailyAllowance(c.budget - c.spent, today, c.spentToday, c.period);
	if (c.createdOn <= budgetRange(today, c.period).start) return daily;
	return Math.min(daily, averagePerDay(c.budget, today, c.period) - c.spentToday);
}

/** Nilai rata-rata per bulan. Setahun dihitung 52 minggu. */
export function perMonth(amount: number, frequency: 'weekly' | 'monthly' | 'yearly'): number {
	return Math.round(frequency === 'weekly' ? (amount * 52) / 12 : frequency === 'yearly' ? amount / 12 : amount);
}

/**
 * Rencana tabungan per bulan. Setoran dana keinginan sudah terpisah dari target aset, sedangkan dana darurat
 * termasuk di dalamnya, jadi hanya yang terbesar dari keduanya yang dihitung.
 */
export function monthlySavings(plan: { wishes: number; emergency: number; assets: number }): number {
	return plan.wishes + Math.max(plan.emergency, plan.assets);
}

/** Tanggal 1 pada bulan yang berjarak `offset` dari bulan `date`. */
export function monthStart(date: string, offset = 0): string {
	const [year, month] = date.split('-').map(Number);
	return new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 10);
}

/** Senin pada minggu yang memuat `date`. */
export function weekStart(date: string): string {
	const d = new Date(`${date}T00:00:00Z`);
	d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
	return d.toISOString().slice(0, 10);
}
