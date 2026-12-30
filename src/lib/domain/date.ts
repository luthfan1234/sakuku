const jakarta = new Intl.DateTimeFormat('en-CA', {
	timeZone: 'Asia/Jakarta',
	year: 'numeric',
	month: '2-digit',
	day: '2-digit'
});

/** Tanggal hari ini menurut WIB, format YYYY-MM-DD. */
export function today(now: Date = new Date()): string {
	return jakarta.format(now);
}

export function isDate(value: unknown): value is string {
	if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
	const d = new Date(`${value}T00:00:00Z`);
	return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
}

export function addDays(date: string, days: number): string {
	const d = new Date(`${date}T00:00:00Z`);
	d.setUTCDate(d.getUTCDate() + days);
	return d.toISOString().slice(0, 10);
}

/** Bulan anggaran yang memuat tanggal ini. `end` tidak termasuk. */
export function periodFor(date: string): { start: string; end: string } {
	const [year, month] = date.split('-').map(Number);
	const next = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
	return { start: `${date.slice(0, 7)}-01`, end: next };
}

const long = new Intl.DateTimeFormat('id-ID', {
	timeZone: 'UTC',
	weekday: 'long',
	day: 'numeric',
	month: 'long',
	year: 'numeric'
});
const short = new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', day: 'numeric', month: 'short' });

export function formatDate(date: string, now: string = today()): string {
	if (date === now) return 'Hari ini';
	if (date === addDays(now, -1)) return 'Kemarin';
	return long.format(new Date(`${date}T00:00:00Z`));
}

export function formatShortDate(date: string, now: string = today()): string {
	if (date === now) return 'Hari ini';
	if (date === addDays(now, -1)) return 'Kemarin';
	return short.format(new Date(`${date}T00:00:00Z`));
}

/** Untuk isian tanggal: tahun hanya ditulis kalau bukan tahun ini. */
export function formatFieldDate(date: string, now: string = today()): string {
	const text = formatShortDate(date, now);
	return date.slice(0, 4) === now.slice(0, 4) || !/\d/.test(text) ? text : `${text} ${date.slice(0, 4)}`;
}

/** Isi kalender satu bulan. `blanks` adalah jumlah kotak kosong sebelum tanggal 1, dengan Senin di kolom pertama. */
export function monthDays(date: string): { blanks: number; days: string[] } {
	const [year, month] = date.split('-').map(Number);
	const count = new Date(Date.UTC(year, month, 0)).getUTCDate();
	return {
		blanks: (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7,
		days: Array.from({ length: count }, (_, i) => `${date.slice(0, 8)}${String(i + 1).padStart(2, '0')}`)
	};
}

/** Untuk di tengah kalimat: "hari ini", "kemarin", "30 Jan". */
export const formatDateInline = (date: string) => formatShortDate(date).replace(/^(Hari|Kemarin)/, (w) => w.toLowerCase());

const month = new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', month: 'long', year: 'numeric' });
const shortMonth = new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', month: 'short' });

export const formatMonth = (date: string) => month.format(new Date(`${date.slice(0, 7)}-01T00:00:00Z`));
export const formatShortMonth = (date: string) => shortMonth.format(new Date(`${date.slice(0, 7)}-01T00:00:00Z`));
