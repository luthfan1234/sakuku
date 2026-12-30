import { describe, expect, it } from 'vitest';
import { checkVoiceAnswer, parseVoice } from '#lib/domain/voice.js';

const today = '2027-01-15';
const accounts = [
	{ id: 'bca', name: 'Bank BCA', type: 'bank' },
	{ id: 'gopay', name: 'GoPay', type: 'ewallet' },
	{ id: 'tunai', name: 'Dompet', type: 'cash' },
	{ id: 'rdpu', name: 'Reksa dana', type: 'investment' }
];
const categories = [
	...['Makan', 'Transport', 'Tagihan', 'Belanja', 'Hiburan', 'Lainnya'].map((name) => ({ id: name, name, kind: 'expense' as const })),
	{ id: 'Gaji', name: 'Gaji', kind: 'income' as const },
	{ id: 'Bonus', name: 'Bonus', kind: 'income' as const },
	{ id: 'Lain masuk', name: 'Lainnya', kind: 'income' as const }
];
const read = (text: string) => parseVoice(text, { accounts, categories, today });

describe('nominal dari ucapan', () => {
	it.each([
		['kopi 25.000', 25_000],
		['kopi Rp25.000', 25_000],
		['kopi Rp 25.000,00', 25_000],
		['kopi 25000 rupiah', 25_000],
		['kopi 25 ribu', 25_000],
		['kopi 25rb', 25_000],
		['kopi 25k', 25_000],
		['isi bensin 25ribuan', 25_000],
		['kopi 25 ribu 500', 25_500],
		['kopi dua puluh lima ribu', 25_000],
		['kopi dua belas ribu lima ratus', 12_500],
		['kopi seratus lima puluh ribu', 150_000],
		['kopi seribu', 1_000],
		['makan 2,5 juta', 2_500_000],
		['makan 1.5 jt', 1_500_000],
		['makan sejuta dua ratus', 1_200_000],
		['makan 1 juta 200 ribu', 1_200_000],
		['makan sejuta setengah', 1_500_000],
		['makan dua setengah juta', 2_500_000],
		['makan setengah juta', 500_000],
		['bensin goceng', 5_000],
		['bensin ceban', 10_000],
		['bensin noban', 20_000],
		['bensin gocap', 50_000],
		['kopi 2 gelas 30 ribu', 30_000],
		['kopi dua 25 ribu', 25_000],
		['bakso dua lima belas ribu', 15_000]
	])('%s', (text, amount) => {
		expect(read(text)).toMatchObject({ amount, sure: true });
	});

	it.each([
		['bensin 20', 20_000],
		['bensin cepek', 100_000],
		['kopi 2', null],
		['kopi enak', null],
		['', null],
		['kopi 20 ribu roti 10 ribu', null],
		['kopi 20 ribu roti 10 ribu total 30 ribu', 30_000],
		['kopi 3 kali 10 ribu', 10_000],
		['kopi 3x 10 ribu', 10_000],
		['kopi 25 ribu ga jadi', 25_000],
		['makan 50 ribu dibagi dua', 50_000],
		['makan 3 orang 20 ribu', 20_000],
		['jual baju 50 ribu', 50_000],
		['kopi minus 20 ribu', 20_000],
		['kopi sejuta dua', 1_000_000],
		['pulsa 50 ribu bonus 5 gb', 50_000]
	])('%s harus dicek dulu', (text, amount) => {
		expect(read(text)).toMatchObject({ amount, sure: false });
	});
});

describe('jenis, kategori, akun, dan tanggal', () => {
	it('mengisi pengeluaran lengkap', () => {
		expect(read('Tadi beli kopi susu 25 ribu pakai GoPay')).toEqual({
			type: 'expense', amount: 25_000, date: today, accountId: 'gopay', toAccountId: null,
			categoryId: 'Makan', note: 'Kopi susu', sure: true
		});
	});
	it('mengenali akun yang dieja terpisah atau disebut sebagian', () => {
		expect(read('bensin 50 ribu pakai go pay')).toMatchObject({ accountId: 'gopay', note: 'Bensin', sure: true });
		expect(read('bensin 50 ribu pakai bca')).toMatchObject({ accountId: 'bca', sure: true });
		expect(read('bensin 50 ribu tunai')).toMatchObject({ accountId: 'tunai', sure: true });
	});
	it('tidak menebak akun yang tidak dikenal', () => {
		expect(read('bensin 50 ribu pakai ovo')).toMatchObject({ accountId: null, sure: false });
		expect(read('bensin 50 ribu pakai dana')).toMatchObject({ accountId: null, sure: false });
	});
	it.each([
		['kopi 20 ribu kemarin', '2027-01-14'],
		['kemarin lusa kopi 20 ribu', '2027-01-13'],
		['kopi 20 ribu 3 hari lalu', '2027-01-12'],
		['kopi tanggal 10 20 ribu', '2027-01-10'],
		['kopi 20 ribu tanggal 20', '2026-12-20'],
		['kopi 20 ribu tanggal 31', '2026-12-31'],
		['kopi 20 ribu tanggal 25 november', '2026-11-25']
	])('%s', (text, date) => {
		expect(read(text)).toMatchObject({ date, amount: 20_000, categoryId: 'Makan', note: 'Kopi', sure: true });
	});
	it('meminta cek untuk tanggal yang tidak pasti', () => {
		expect(read('kopi 20 ribu minggu lalu').sure).toBe(false);
		expect(read('kopi 20 ribu besok').sure).toBe(false);
	});
	it('mengenali pemasukan', () => {
		expect(read('gajian 5 juta')).toMatchObject({ type: 'income', amount: 5_000_000, categoryId: 'Gaji', sure: true });
		expect(read('dapat bonus 500 ribu')).toMatchObject({ type: 'income', categoryId: 'Bonus', sure: true });
		expect(read('dikasih ibu 100 ribu')).toMatchObject({ type: 'income', categoryId: null, sure: false });
		expect(read('bayar gaji tukang 100 ribu')).toMatchObject({ type: 'expense', sure: false });
	});
	it('mengenali transfer antar akun', () => {
		const expected = { type: 'transfer', amount: 50_000, accountId: 'bca', toAccountId: 'gopay', categoryId: null, sure: true };
		expect(read('transfer 50 ribu dari BCA ke GoPay')).toMatchObject(expected);
		expect(read('top up gopay 50 ribu dari bca')).toMatchObject(expected);
		expect(read('tarik tunai 50 ribu dari bca')).toMatchObject({ ...expected, toAccountId: 'tunai' });
		expect(read('top up gopay 50 ribu')).toMatchObject({ type: 'transfer', accountId: null, toAccountId: 'gopay', sure: false });
		expect(read('transfer ke ibu 50 ribu')).toMatchObject({ type: 'expense', sure: false });
	});
	it('tidak memilih saat kategorinya bentrok atau tidak ada', () => {
		expect(read('beli kado 50 ribu')).toMatchObject({ categoryId: null, note: 'Kado', sure: false });
		expect(read('jajan 20 ribu')).toMatchObject({ categoryId: 'Makan', sure: true });
		expect(read('kopi dan bensin 50 ribu')).toMatchObject({ categoryId: null, sure: false });
	});
	it('memakai nama kategori buatan sendiri', () => {
		const own = [{ id: 'k', name: 'Kucing', kind: 'expense' as const }, { id: 'm', name: 'Makan & minum', kind: 'expense' as const }];
		expect(parseVoice('pasir kucing 40 ribu', { accounts, categories: own, today })).toMatchObject({ categoryId: 'k', sure: true });
		expect(parseVoice('kopi 40 ribu', { accounts, categories: own, today })).toMatchObject({ categoryId: 'm', sure: true });
	});
});

it('memeriksa jawaban AI dan selalu meminta cek', () => {
	const ctx = { accounts, categories, today };
	expect(checkVoiceAnswer({ type: 'expense', amount: 30_000, date: '2027-01-14', account: 'GoPay', toAccount: '', category: 'Belanja', note: ' Kado ' }, ctx)).toEqual({
		type: 'expense', amount: 30_000, date: '2027-01-14', accountId: 'gopay', toAccountId: null, categoryId: 'Belanja', note: 'Kado', sure: false
	});
	expect(checkVoiceAnswer({ type: 'income', amount: 1, date: '2028-01-01', account: 'Ngawur', category: 'Makan' }, ctx)).toMatchObject({
		date: today, accountId: null, categoryId: null, sure: false
	});
	expect(checkVoiceAnswer({ type: 'expense', amount: 0 }, ctx)).toBeNull();
	expect(checkVoiceAnswer({ type: 'expense', amount: 1.5 }, ctx)).toBeNull();
	expect(checkVoiceAnswer(null, ctx)).toBeNull();
});
