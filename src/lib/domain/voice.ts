import { addDays, isDate } from './date.js';
import { MAX_AMOUNT } from './money.js';
import { parseAmount } from './notification.js';
import { cleanNote } from './transaction.js';

export type VoiceContext = {
	accounts: { id: string; name: string; type: string }[];
	categories: { id: string; name: string; kind: 'expense' | 'income' }[];
	today: string;
};

export type VoiceResult = {
	type: 'expense' | 'income' | 'transfer';
	/** null berarti nominalnya tidak ditemukan atau lebih dari satu. */
	amount: number | null;
	date: string;
	/** null berarti tidak disebut, jadi pakai akun terakhir. */
	accountId: string | null;
	toAccountId: string | null;
	categoryId: string | null;
	note: string | null;
	/** Boleh langsung disimpan. Selain itu pengguna memeriksa dulu. */
	sure: boolean;
};

const set = (words: string) => new Set(words.split(' '));

const UNITS: Record<string, number> = { satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9 };
const SCALES: Record<string, number> = { ribu: 1e3, ribuan: 1e3, rebu: 1e3, rb: 1e3, k: 1e3, juta: 1e6, jutaan: 1e6, jt: 1e6 };
const SLANG: Record<string, number> = { seceng: 1e3, goceng: 5e3, ceban: 1e4, noban: 2e4, gocap: 5e4, goban: 5e4 };
const MONTHS = 'januari februari maret april mei juni juli agustus september oktober november desember'.split(' ');

const INCOME = set('gajian gaji bonus thr terima menerima nerima dapat dapet dikasih refund pemasukan cashback honor upah dividen');
const SPEND = set('beli bayar belanja jajan kasih ngasih buat pengeluaran');
const MOVE = set('transfer trf tf pindah pindahin pindahkan topup tarik isi kirim');
const FROM = set('dari pakai pake via lewat');
const DOUBT = set('kali x batal bukan diskon utang hutang pinjam pinjaman ngutang patungan setor nabung dibagi bagi per orang minus lebih kurang jual kembalian kembali besok lusa semalam senin selasa rabu kamis jumat sabtu minggu ribu ribuan rb juta jt puluh ratus belas masing masing-masing');
const FILLER = set('catat tolong tadi barusan aku saya gue gua habis abis beli bayar buat untuk sebesar seharga harga harganya rp rupiah dong ya nih total totalnya di dan dari pakai pake via lewat ke');
const GENERIC = set('bank dompet rekening tabungan kartu akun uang dana dan');

// Kata sehari-hari untuk kategori umum. Dipakai hanya jika pengguna punya kategori dengan salah satu nama di kiri.
const HINTS: [names: Set<string>, words: Set<string>][] = [
	[set('makan makanan minum minuman jajan kuliner'), set('makan makanan minum jajan sarapan kopi ngopi teh jus nasi ayam bakso mie mi soto sate gorengan martabak roti snack warteg padang seblak boba es food gofood grabfood shopeefood')],
	[set('transport transportasi kendaraan'), set('bensin pertalite pertamax parkir tol ojek ojol gojek grab gocar goride taksi angkot bus kereta krl mrt lrt pesawat')],
	[set('tagihan rumah'), set('listrik pdam wifi internet pulsa kuota kos kost kontrakan cicilan bpjs asuransi')],
	[set('belanja'), set('belanja sabun sampo shampoo sayur baju celana sepatu skincare detergen')],
	[set('hiburan'), set('nonton bioskop film netflix spotify game konser karaoke')],
	[set('kesehatan'), set('obat dokter apotek klinik vitamin')],
	[set('gaji'), set('gaji gajian upah')],
	[set('bonus'), set('bonus thr')]
];

type Found = { end: number; value: number; money: boolean };

/** Membaca satu bilangan mulai dari kata ke-i: "25.000", "2,5 juta", "sejuta dua ratus", "goceng". */
function readNumber(words: string[], start: number): Found | null {
	let i = start;
	if (SLANG[words[i]]) return { end: i + 1, value: SLANG[words[i]], money: true };
	const rp = words[i] === 'rp';
	if (rp) i++;

	let total = 0;
	let scale = 0; // skala terakhir yang sudah dijumlahkan
	let scaleEnd = i;
	let group = 0;
	let unit = 0;
	let digits = false;
	for (; i < words.length; i++) {
		const w = words[i];
		const empty = group === 0 && unit === 0;
		if (/^\d/.test(w)) {
			if (!empty) break;
			// "2,5 juta" adalah pecahan, "2.500" ribuan.
			const fraction = /^\d+[.,]\d{1,2}$/.test(w) && SCALES[words[i + 1]] ? Number(w.replace(',', '.')) : null;
			const n = fraction ?? parseAmount(w);
			if (n === null) break;
			if (n >= 1000) {
				if (scale) break;
				return { end: i + 1, value: n, money: true };
			}
			unit = n;
			digits = true;
		} else if (UNITS[w]) {
			if (unit) break;
			unit = UNITS[w];
		} else if (w === 'sepuluh' || w === 'sebelas') {
			if (unit || group % 100) break;
			group += w === 'sepuluh' ? 10 : 11;
		} else if (w === 'seratus') {
			if (!empty) break;
			group = 100;
		} else if (w === 'belas' || w === 'puluh' || w === 'ratus') {
			if (!unit || digits || (w === 'ratus' ? group : group % 100)) break;
			group += w === 'belas' ? 10 + unit : unit * (w === 'puluh' ? 10 : 100);
			unit = 0;
		} else if (w === 'setengah') {
			if (empty && scale) {
				total += scale / 2;
				scaleEnd = i + 1;
				i++;
				break;
			}
			unit += 0.5;
		} else {
			const single = w === 'seribu' ? 1e3 : w === 'sejuta' ? 1e6 : 0;
			const size = single || SCALES[w];
			if (!size || (single ? !empty : empty) || (scale && size >= scale)) break;
			total += single || (group + unit) * size;
			scale = size;
			scaleEnd = i + 1;
			group = unit = 0;
			digits = false;
		}
	}

	const rest = group + unit;
	if (!scale) return rest ? { end: i, value: rest, money: rp } : null;
	// "sejuta dua ratus" berarti 1.200.000. Sisa yang kecil biasanya jumlah barang, bukan uang.
	if (Number.isInteger(rest) && rest >= (scale === 1e6 ? 50 : 100)) return { end: i, value: total + rest * (scale / 1e3), money: true };
	return { end: scaleEnd, value: Math.round(total), money: true };
}

/** Tanggal terakhir yang sudah lewat, misalnya "tanggal 31" atau "tanggal 25 november". */
function pastDate(day: number, month: number | null, today: string): string | null {
	const [y, m] = today.split('-').map(Number);
	for (let back = 0; back < 12; back++) {
		const d = new Date(Date.UTC(y, m - 1 - back, 1));
		if (month !== null && d.getUTCMonth() !== month) continue;
		const date = `${d.toISOString().slice(0, 8)}${String(day).padStart(2, '0')}`;
		if (isDate(date) && date <= today) return date;
	}
	return null;
}

const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\d]/gu, '');
const split = (s: string) => s.toLowerCase().split(/[^\p{L}\d]+/u).filter(Boolean);

/** Membaca kalimat seperti "kopi 25 ribu pakai GoPay". Hanya `sure` yang boleh disimpan tanpa diperiksa. */
export function parseVoice(text: string, { accounts, categories, today }: VoiceContext): VoiceResult {
	const original = text
		.slice(0, 300)
		.replace(/\brp\.?\s*(?=\d)/gi, 'rp ')
		.replace(/(\d)\s*(ribuan|ribu|rebu|rb|k|jutaan|juta|jt)\b/gi, '$1 $2')
		.replace(/\btop[\s-]up\b/gi, 'topup')
		.split(/\s+/)
		.map((w) => w.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, ''))
		.filter(Boolean);
	const words = original.map((w) => w.toLowerCase());
	const used = words.map(() => false);
	const use = (from: number, to: number) => used.fill(true, from, to);
	let doubt = false;

	// Tanggal dulu, supaya angkanya tidak dikira uang.
	let date = today;
	let dates = 0;
	for (let i = 0; i < words.length; i++) {
		const next = words[i + 1];
		if (words[i] === 'kemarin') {
			const two = next === 'lusa' || next === 'dulu';
			date = addDays(today, two ? -2 : -1);
			dates++;
			use(i, i + (two ? 2 : 1));
		} else if (words[i] === 'hari' && next === 'ini') {
			dates++;
			use(i, i + 2);
		} else if (words[i] === 'hari' && (next === 'lalu' || (next === 'yang' && words[i + 2] === 'lalu')) && i > 0) {
			const n = UNITS[words[i - 1]] ?? Number(words[i - 1]);
			if (Number.isInteger(n) && n > 0 && n <= 31) {
				date = addDays(today, -n);
				dates++;
				use(i - 1, i + (next === 'lalu' ? 2 : 3));
			} else doubt = true;
		} else if (words[i] === 'tanggal' || words[i] === 'tgl') {
			const n = readNumber(words, i + 1);
			const month = n ? MONTHS.indexOf(words[n.end]) : -1;
			const found = n && !n.money && Number.isInteger(n.value) ? pastDate(n.value, month < 0 ? null : month, today) : null;
			if (n && found) {
				date = found;
				dates++;
				use(i, n.end + (month < 0 ? 0 : 1));
			} else doubt = true;
		} else if (words[i] === 'jam' || words[i] === 'pukul') {
			if (/^\d/.test(next ?? '')) use(i, i + 2);
		} else if (next === 'lalu' && !used[i]) doubt = true;
	}
	if (dates > 1) doubt = true;

	// Nominal.
	const money: { at: number; value: number }[] = [];
	const small: number[] = [];
	for (let i = 0; i < words.length; ) {
		const n = used[i] ? null : readNumber(words, i);
		if (!n || used.slice(i, n.end).includes(true)) {
			if (words[i] === 'cepek' && !used[i]) {
				small.push(100);
				use(i, i + 1);
			}
			i++;
			continue;
		}
		if (n.money) {
			money.push({ at: i, value: n.value });
			// "sejuta dua" bisa berarti 1.200.000.
			if (n.value >= 1e6 && !used[n.end] && readNumber(words, n.end)) doubt = true;
			use(i, n.end);
		} else small.push(n.value);
		i = n.end;
	}
	let amount: number | null = null;
	if (money.length === 1) amount = money[0].value;
	else {
		doubt = true;
		if (money.length > 1) amount = money.find((m) => /^total/.test(words[m.at - 1] ?? ''))?.value ?? null;
		// "bensin 20" biasanya berarti 20 ribu, tetapi tetap harus diperiksa.
		else if (small.length === 1 && small[0] >= 10) amount = small[0] * 1000;
	}
	if (amount !== null && (!Number.isSafeInteger(amount) || amount <= 0 || amount > MAX_AMOUNT)) amount = null;

	// Akun: nama lengkap (juga jika dieja terpisah), lalu satu kata khas dari namanya.
	const named: { id: string; at: number }[] = [];
	for (let i = 0; i < words.length; i++) {
		if (used[i]) continue;
		let id: string | null = null;
		let end = i + 1;
		for (let size = 4; size > 0 && !id; size--) {
			if (i + size > words.length || used.slice(i, i + size).includes(true)) continue;
			const spoken = plain(words.slice(i, i + size).join(''));
			id = accounts.find((a) => plain(a.name) === spoken)?.id ?? null;
			end = i + size;
		}
		if (!id) {
			end = i + 1;
			const cash = words[i] === 'tunai' || words[i] === 'cash';
			const match = accounts.filter((a) =>
				cash ? a.type === 'cash' : words[i].length >= 3 && !GENERIC.has(words[i]) && split(a.name).includes(words[i])
			);
			if (match.length === 1) id = match[0].id;
			else if (match.length > 1 || cash) doubt = true;
		}
		if (id) {
			named.push({ id, at: i });
			use(i, end);
			i = end - 1;
		}
	}
	const before = (at: number) => words[at - 1] ?? '';
	const says = (list: Set<string>) => words.some((w) => list.has(w));

	// Jenis.
	const ids = [...new Set(named.map((n) => n.id))];
	const from = named.find((n) => FROM.has(before(n.at)))?.id ?? null;
	const to = named.find((n) => ['ke', 'topup', 'isi', 'tarik'].includes(before(n.at)))?.id ?? null;
	const moving = says(MOVE);
	let type: VoiceResult['type'] = 'expense';
	let accountId: string | null = ids[0] ?? null;
	let toAccountId: string | null = null;
	if (ids.length === 2 && (moving || (from && to))) {
		type = 'transfer';
		accountId = from ?? ids.find((id) => id !== to) ?? ids[0];
		toAccountId = ids.find((id) => id !== accountId) ?? null;
		if (!from && !to) doubt = true;
	} else if (ids.length === 1 && moving && to && !says(SPEND)) {
		type = 'transfer';
		accountId = null;
		toAccountId = to;
		doubt = true;
	} else {
		// "isi bensin" bukan transfer.
		if (ids.length > 1 || words.some((w) => MOVE.has(w) && w !== 'isi')) doubt = true;
		if (says(INCOME)) {
			if (says(SPEND)) doubt = true;
			else type = 'income';
		}
		// "pakai ovo" padahal tidak ada akun OVO: jangan diam-diam masuk ke akun lain.
		words.forEach((w, i) => {
			if (FROM.has(w) && !(type === 'income' && w === 'dari') && !named.some((n) => n.at === i + 1)) doubt = true;
		});
	}

	// Kategori: namanya sendiri atau kata sehari-hari. Harus tepat satu.
	let categoryId: string | null = null;
	if (type !== 'transfer') {
		const free = words.filter((_, i) => !used[i]);
		const matches = categories.filter((c) => {
			const name = split(c.name).filter((w) => w.length >= 3 && !GENERIC.has(w));
			const hints = HINTS.filter(([names]) => name.some((w) => names.has(w))).map(([, list]) => list);
			return free.some((w) => name.includes(w) || hints.some((list) => list.has(w)));
		});
		const hits = matches.filter((c) => c.kind === type);
		// "pulsa 50 ribu bonus 5 GB" bukan pemasukan.
		if (type === 'income' && matches.length > hits.length) doubt = true;
		if (hits.length === 1) categoryId = hits[0].id;
		else doubt = true;
	}

	if (words.some((w, i) => !used[i] && (DOUBT.has(w) || /\d[x@]|[x@]\d/.test(w)))) doubt = true;
	if (/\b(?:tidak|nggak|enggak|gak|ga|ngga|tak)\b/.test(words.join(' '))) doubt = true;

	// Catatan: sisa kata, tanpa kata pengantar di ujungnya.
	const rest = original.flatMap((w, i) => {
		const link = named.some((n) => n.at === i + 1) && (FROM.has(words[i]) || words[i] === 'ke');
		return used[i] || link ? [] : [w];
	});
	while (rest.length && FILLER.has(rest[0].toLowerCase())) rest.shift();
	while (rest.length && FILLER.has(rest[rest.length - 1].toLowerCase())) rest.pop();
	const said = rest.join(' ');
	const known = categories.some((c) => c.id === categoryId && plain(c.name) === plain(said));
	const note = type === 'transfer' || known ? null : cleanNote(said.charAt(0).toUpperCase() + said.slice(1));

	return { type, amount, date, accountId, toAccountId, categoryId, note, sure: !doubt && amount !== null };
}

/** Memeriksa jawaban AI. Hasilnya tidak pernah `sure`, jadi selalu diperiksa pengguna. */
export function checkVoiceAnswer(answer: unknown, { accounts, categories, today }: VoiceContext): VoiceResult | null {
	if (typeof answer !== 'object' || answer === null) return null;
	const a = answer as Record<string, unknown>;
	if (!Number.isSafeInteger(a.amount) || (a.amount as number) <= 0 || (a.amount as number) > MAX_AMOUNT) return null;
	const type = a.type === 'income' || a.type === 'transfer' ? a.type : 'expense';
	const accountId = accounts.find((x) => x.name === a.account)?.id ?? null;
	const toAccountId = type === 'transfer' ? (accounts.find((x) => x.name === a.toAccount)?.id ?? null) : null;
	return {
		type,
		amount: a.amount as number,
		date: isDate(a.date) && a.date <= today ? a.date : today,
		accountId,
		toAccountId: toAccountId === accountId ? null : toAccountId,
		categoryId: categories.find((c) => c.kind === type && c.name === a.category)?.id ?? null,
		note: type === 'transfer' ? null : cleanNote(a.note),
		sure: false
	};
}
