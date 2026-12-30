import { MAX_AMOUNT } from './money.js';

export type ParsedNotification = {
	type: 'expense' | 'income';
	amount: number;
	merchant: string | null;
};

const OTP = /\b(?:kode\s+(?:otp|verifikasi|rahasia)|otp(?:\s+(?:anda|kamu))?\s*(?:adalah|:)?\s*\d{4,}|verification code)\b/i;
const NOT_DONE = /\b(?:gagal|failed|pending|menunggu pembayaran|sedang diproses|dibatalkan|ditolak|kedaluwarsa)\b/i;
const REMINDER = /\b(?:jatuh tempo|segera bayar|belum dibayar|bayar sebelum)\b/i;
const PROMO = /\b(?:promo|diskon|voucher|hemat|cashback|s\.?d\.?|hingga|gratis|bonus)\b/i;
const HAPPENED =
	/\b(?:berhasil|sukses|telah|transfer|trx|transaksi|debit|kredit|terdebet|pembayaran|menerima|diterima|masuk|keluar|refund|success(?:ful)?|received|paid)\b/i;
const INCOME =
	/\b(?:(?:dana|uang|transfer|trf|saldo) masuk|kamu menerima|anda menerima|telah menerima|diterima|refund|pengembalian dana|gaji|received)\b/i;
const OUTGOING = /\b(?:(?:transfer|kirim|pembayaran|bayar)\s+(?:uang\s+|dana\s+)?(?:\S+\s+)?(?:ke|kepada)|dana keluar|uang keluar)\b/i;
// Nominal yang menyertai kata ini bukan nilai transaksinya.
const SIDE_AMOUNT = /(?:saldo(?:\s+(?:akhir|anda|kamu|sekarang|tersisa))?|biaya(?:\s+admin)?|admin|fee|cashback|limit|min(?:imal|\.)?)\s*(?:sebesar|adalah|:|=)?\s*$/i;

/** "50.000", "50,000.00", "50.000,00", dan "50000" menjadi 50000. */
export function parseAmount(raw: string): number | null {
	const whole = raw.replace(/[.,]+$/, '').replace(/[.,]\d{2}$/, '');
	if (!/^(?:\d+|\d{1,3}(?:[.,]\d{3})+)$/.test(whole)) return null;
	const value = Number(whole.replace(/[.,]/g, ''));
	return value > 0 && value <= MAX_AMOUNT ? value : null;
}

function findAmount(text: string): number | null {
	for (const m of text.matchAll(/(?:\brp\.?|\bidr)\s*(\d[\d.,]*)/gi)) {
		if (SIDE_AMOUNT.test(text.slice(0, m.index))) continue;
		const amount = parseAmount(m[1]);
		if (amount) return amount;
	}
	return null;
}

function findMerchant(text: string, type: ParsedNotification['type']): string | null {
	const words = type === 'income' ? 'dari' : 'ke|kepada|di';
	const m = text.match(
		new RegExp(
			`\\b(?:${words})\\s+(?!rekening\\b|aplikasi\\b|akun\\b|saldo\\b|kamu\\b|anda\\b)([\\p{L}\\d][^\\n,;!()]*?)` +
				`(?=\\s+(?:sebesar|senilai|berhasil|sukses|telah|pada|tanggal|tgl|dengan|via|pakai|menggunakan|sudah|dari|rp|idr)\\b|\\s+-\\s|\\.(?:\\s|$)|[\\n,;!()]|$)`,
			'iu'
		)
	);
	return m?.[1].trim().slice(0, 60) || null;
}

/** Membaca notifikasi bank atau e-wallet. null berarti bukan transaksi yang sudah terjadi. */
export function parseNotification(title: string, body: string): ParsedNotification | null {
	const text = `${title}\n${body}`.replace(/[^\S\n]+/g, ' ');
	if (OTP.test(text) || NOT_DONE.test(text) || REMINDER.test(text)) return null;
	if (!HAPPENED.test(text) || (PROMO.test(text) && !/\b(?:berhasil|sukses|telah|menerima|diterima)\b/i.test(text)))
		return null;
	const amount = findAmount(text);
	if (!amount) return null;
	const type = INCOME.test(text) && !OUTGOING.test(text) ? 'income' : 'expense';
	return { type, amount, merchant: findMerchant(body, type) };
}

const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\d]/gu, '');

/** Akun yang namanya cocok dengan nama aplikasi, hanya jika tepat satu yang cocok. */
export function matchAccount(app: string, accounts: { id: string; name: string }[]): string | null {
	const a = plain(app);
	if (a.length < 3) return null;
	const found = accounts.filter((acc) => {
		const n = plain(acc.name);
		return n.length >= 3 && (n.includes(a) || a.includes(n));
	});
	return found.length === 1 ? found[0].id : null;
}

export type NotificationBody = { device: 'android' | 'iphone'; app: string; title: string; body: string };

/**
 * MacroDroid menempelkan teks notifikasi apa adanya, jadi tanda kutip atau baris baru di dalamnya
 * merusak JSON. Kalau JSON.parse gagal, kolomnya diambil satu per satu. `body` harus yang terakhir.
 */
export function readNotificationBody(raw: string): NotificationBody | null {
	let data: Record<string, unknown> | null = null;
	try {
		data = JSON.parse(raw);
	} catch {
		const m = raw.match(
			/"device"\s*:\s*"(.*?)"\s*,\s*"app"\s*:\s*"([\s\S]*?)"\s*,\s*"title"\s*:\s*"([\s\S]*?)"\s*,\s*"body"\s*:\s*"([\s\S]*)"\s*\}\s*$/
		);
		if (m) data = { device: m[1], app: m[2], title: m[3], body: m[4] };
	}
	if (typeof data !== 'object' || data === null) return null;
	const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
	const app = text(data.app, 60);
	const body = text(data.body, 1000);
	if (!app || !body) return null;
	return { device: data.device === 'iphone' ? 'iphone' : 'android', app, title: text(data.title, 200), body };
}
