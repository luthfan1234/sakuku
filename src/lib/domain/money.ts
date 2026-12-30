export const MAX_AMOUNT = 999_999_999_999;

/** Pengeluaran mulai dari nilai ini ditanya dulu: ambil dari dana keinginan atau tidak. */
export const BIG_PURCHASE = 500_000;

const grouped = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });

export function formatNumber(amount: number): string {
	return grouped.format(Math.abs(amount));
}

export function formatRupiah(amount: number): string {
	return `${amount < 0 ? '−' : ''}Rp${formatNumber(amount)}`;
}

/** Menambah angka dari numpad. Mengembalikan nilai lama jika hasilnya terlalu besar. */
export function appendDigits(amount: number, digits: string): number {
	const next = Number(`${amount}${digits}`);
	return Number.isSafeInteger(next) && next <= MAX_AMOUNT ? next : amount;
}

/** Membaca isian seperti "1.500.000". Mengembalikan null jika bukan bilangan bulat. */
export function parseRupiah(input: string): number | null {
	const clean = input.replace(/^\s*rp\s*/i, '').trim();
	if (!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(clean)) return null;
	const value = Number(clean.replaceAll('.', ''));
	return value <= MAX_AMOUNT ? value : null;
}
