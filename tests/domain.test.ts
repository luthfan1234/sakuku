import { describe, expect, it } from 'vitest';
import { accountBalance, assetsTowardTarget, goalBalance, monthsToTarget, type Entry } from '#lib/domain/balance.js';
import { addDays, formatFieldDate, isDate, monthDays, periodFor, today } from '#lib/domain/date.js';
import { appendDigits, formatRupiah, parseRupiah } from '#lib/domain/money.js';

import { toCsv } from '#lib/domain/csv.js';
import { matchAccount, parseAmount, parseNotification, readNotificationBody } from '#lib/domain/notification.js';
import { parseReceipt } from '#lib/domain/receipt.js';
import { nextOccurrence, occurrence } from '#lib/domain/schedule.js';
import { averagePerDay, budgetRange, budgetStatus, categoryAllowance, dailyAllowance, monthStart, monthlySavings, perMonth, savingsRate, weekStart } from '#lib/domain/summary.js';

it('kalender mulai hari Senin', () => {
	// 1 Desember 2026 hari Selasa, 1 Februari 2027 hari Senin, 1 Agustus 2027 hari Minggu.
	expect(monthDays('2026-12-30')).toMatchObject({ blanks: 1 });
	expect(monthDays('2027-02-10').blanks).toBe(0);
	expect(monthDays('2027-02-10').days).toHaveLength(28);
	expect(monthDays('2028-02-10').days.at(-1)).toBe('2028-02-29');
	expect(monthDays('2027-08-01').blanks).toBe(6);
	expect(formatFieldDate('2026-12-31', '2027-01-01')).toBe('Kemarin');
	expect(formatFieldDate('2026-12-20', '2027-01-01')).toBe('20 Des 2026');
	expect(formatFieldDate('2027-01-20', '2027-01-01')).toBe('20 Jan');
});

describe('uang', () => {
	it('memformat rupiah', () => {
		expect(formatRupiah(1_500_000)).toBe('Rp1.500.000');
		expect(formatRupiah(-500)).toBe('−Rp500');
	});
	it('mengetik 2, 5, 000 menjadi 25.000', () => {
		expect(['2', '5', '000'].reduce(appendDigits, 0)).toBe(25_000);
		expect(appendDigits(0, '000')).toBe(0);
		expect(appendDigits(999_999_999_999, '1')).toBe(999_999_999_999);
	});
	it('membaca isian dan menolak yang meragukan', () => {
		expect(parseRupiah('1.500.000')).toBe(1_500_000);
		expect(parseRupiah('Rp 2000')).toBe(2000);
		for (const bad of ['1,5', '1.5', '-5', 'abc', '']) expect(parseRupiah(bad)).toBeNull();
	});
});

describe('tanggal', () => {
	it('memakai WIB, bukan UTC', () => {
		expect(today(new Date('2026-12-31T17:30:00Z'))).toBe('2027-01-01');
		expect(today(new Date('2026-12-31T16:59:00Z'))).toBe('2026-12-31');
	});
	it('menghitung batas bulan', () => {
		expect(periodFor('2026-12-31')).toEqual({ start: '2026-12-01', end: '2027-01-01' });
		expect(periodFor('2027-02-10')).toEqual({ start: '2027-02-01', end: '2027-03-01' });
	});
	it('menolak tanggal yang tidak ada', () => {
		expect(isDate('2027-02-29')).toBe(false);
		expect(isDate('2028-02-29')).toBe(true);
		expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
	});
});

describe('saldo dana', () => {
	const bank = { id: 'bank', openingBalance: 5_000_000 };
	const rdpu = { id: 'rdpu', openingBalance: 3_000_000 };
	const goal = { id: 'monitor', accountId: 'rdpu', openingAmount: 3_000_000 };
	const entry = (e: Partial<Entry>): Entry => ({
		type: 'expense', amount: 0, accountId: 'bank', toAccountId: null, goalId: null, ...e
	});
	const assets = (entries: Entry[]) =>
		assetsTowardTarget(
			[bank, rdpu].map((a) => accountBalance(a, entries)),
			[goalBalance(goal, entries)]
		);

	const cashOut = entry({ type: 'transfer', amount: 3_000_000, accountId: 'rdpu', toAccountId: 'bank' });

	it('mencairkan lalu membeli mengurangi dana satu kali dan tidak memundurkan aset', () => {
		const entries = [cashOut, entry({ amount: 3_000_000, goalId: 'monitor' })];
		expect(goalBalance(goal, entries)).toBe(0);
		expect(assets(entries)).toBe(assets([]));
	});
	it('belanja melebihi dana menurunkan aset sebesar kelebihannya', () => {
		const entries = [cashOut, entry({ amount: 3_400_000, goalId: 'monitor' })];
		expect(assets(entries)).toBe(assets([]) - 400_000);
	});
	it('menyetor ke dan membatalkan dana', () => {
		const deposit = entry({ type: 'transfer', amount: 100, toAccountId: 'rdpu', goalId: 'monitor' });
		const cancel = entry({ type: 'transfer', amount: 40, accountId: 'rdpu', toAccountId: 'bank', goalId: 'monitor' });
		expect(goalBalance(goal, [deposit, cancel])).toBe(3_000_060);
	});
	it('memperkirakan bulan tercapai', () => {
		expect(monthsToTarget(3_000_000, 1_000_000, 500_000)).toBe(4);
		expect(monthsToTarget(3_000_000, 1_000_000, null)).toBeNull();
		expect(monthsToTarget(100, 100, null)).toBe(0);
	});
});

describe('jadwal', () => {
	it('tanggal 31 jatuh di akhir bulan pendek lalu kembali ke 31', () => {
		expect([0, 1, 2].map((n) => occurrence('2027-01-31', 'monthly', n))).toEqual(['2027-01-31', '2027-02-28', '2027-03-31']);
		expect(nextOccurrence('2027-01-31', 'monthly', '2027-02-28')).toBe('2027-03-31');
		expect(nextOccurrence('2027-01-31', 'monthly', '2026-12-01')).toBe('2027-01-31');
	});
	it('mingguan dan tahunan', () => {
		expect(nextOccurrence('2027-01-04', 'weekly', '2027-01-20')).toBe('2027-01-25');
		expect(nextOccurrence('2028-02-29', 'yearly', '2028-02-29')).toBe('2029-02-28');
		expect(nextOccurrence('2028-02-29', 'yearly', '2031-12-31')).toBe('2032-02-29');
	});
});

describe('anggaran dan ringkasan', () => {
	it('status anggaran sesuai PRD', () => {
		expect(budgetStatus(800_000, 1_000_000)).toBe('near');
		expect(budgetStatus(799_999, 1_000_000)).toBe('normal');
		expect(budgetStatus(1_000_000, 1_000_000)).toBe('near');
		expect(budgetStatus(1_000_001, 1_000_000)).toBe('over');
	});
	it('jatah harian menghitung hari ini', () => {
		expect(dailyAllowance(950_000, '2027-01-22')).toBe(95_000);
		expect(dailyAllowance(50_000, '2027-01-31')).toBe(50_000);
		expect(dailyAllowance(-1, '2027-01-31')).toBe(0);
		// Batas 120.000, dua hari lagi, dan hari ini sudah jajan 40.000.
		expect(dailyAllowance(80_000, '2026-12-30', 40_000)).toBe(20_000);
		expect(dailyAllowance(50_000, '2026-12-30', 70_000)).toBe(-10_000);
	});
	it('jatah harian dari batas mingguan', () => {
		// 2027-01-18 hari Senin. Batas 210.000 per minggu.
		expect(budgetRange('2027-01-24', 'week')).toEqual({ start: '2027-01-18', end: '2027-01-25' });
		expect(budgetRange('2027-01-01', 'week')).toEqual({ start: '2026-12-28', end: '2027-01-04' });
		expect(budgetRange('2027-01-24', 'month')).toEqual({ start: '2027-01-01', end: '2027-02-01' });
		// Kategori baru di akhir bulan: rata-rata sebulan, bukan Rp450.000 per hari.
		const baru = { budget: 900_000, spent: 0, spentToday: 0, period: 'month' as const, createdOn: '2026-12-30' };
		expect(categoryAllowance(baru, '2026-12-30')).toBe(29_032);
		expect(categoryAllowance({ ...baru, spent: 40_000, spentToday: 40_000 }, '2026-12-30')).toBe(-10_968);
		expect(categoryAllowance({ ...baru, spent: 890_000 }, '2026-12-30')).toBe(5_000);
		expect(categoryAllowance({ ...baru, createdOn: '2026-11-30' }, '2026-12-30')).toBe(450_000);
		expect(categoryAllowance(baru, '2027-01-02')).toBe(30_000);
		expect(dailyAllowance(210_000, '2027-01-18', 0, 'week')).toBe(30_000);
		expect(dailyAllowance(190_000, '2027-01-18', 20_000, 'week')).toBe(10_000);
		expect(dailyAllowance(190_000, '2027-01-19', 0, 'week')).toBe(31_666);
		expect(dailyAllowance(50_000, '2027-01-24', 0, 'week')).toBe(50_000);
		expect(averagePerDay(210_000, '2027-01-20', 'week')).toBe(30_000);
		expect(averagePerDay(310_000, '2027-01-20', 'month')).toBe(10_000);
	});
	it('rasio tabungan', () => {
		expect(savingsRate(5_000_000, 3_500_000)).toBe(30);
		expect(savingsRate(0, 10)).toBeNull();
	});
	it('awal minggu dan bulan', () => {
		expect(weekStart('2027-01-22')).toBe('2027-01-18');
		expect(weekStart('2027-01-24')).toBe('2027-01-18');
		expect(monthStart('2027-01-22', -1)).toBe('2026-12-01');
	});
});

it('CSV aman dibuka di Excel', () => {
	expect(toCsv(['a', 'b'], [['=1+1', -5], ['x "y", z', null]])).toBe('\ufeffa,b\r\n\'=1+1,-5\r\n"x ""y"", z",\r\n');
});

describe('membaca notifikasi', () => {
	// Kalimat contoh. Tambahkan notifikasi asli dari bank yang dipakai di sini.
	const yes: [string, string, 'expense' | 'income', number, string | null][] = [
		['Transfer Berhasil', 'Transfer Rp50.000 ke BUDI berhasil. Saldo Rp1.000.000', 'expense', 50_000, 'BUDI'],
		['BCA', 'Saldo Anda Rp 2.500.000. Transfer ke SITI AMINAH sebesar Rp 150.000,00 berhasil', 'expense', 150_000, 'SITI AMINAH'],
		['Pembayaran berhasil', 'Pembayaran QRIS Rp27.000 di Warung Bu Tini pada 22/01 berhasil', 'expense', 27_000, 'Warung Bu Tini'],
		['Dana masuk', 'Kamu menerima Rp85.000 dari ANDI. Saldo: Rp900.000', 'income', 85_000, 'ANDI'],
		['Info Transaksi', 'IDR 1,250,000.00 telah diterima dari PT MAJU JAYA', 'income', 1_250_000, 'PT MAJU JAYA'],
		['Transfer', 'Biaya admin Rp2.500. Transfer Rp100.000 ke RINA berhasil', 'expense', 100_000, 'RINA'],
		['Transfer', 'Transfer ke TONO sebesar Rp75.000 telah diterima', 'expense', 75_000, 'TONO']
	];
	it.each(yes)('%s: %s', (title, body, type, amount, merchant) => {
		expect(parseNotification(title, body)).toEqual({ type, amount, merchant });
	});
	it.each([
		['OTP', 'Kode OTP Anda 123456 untuk transaksi Rp50.000. Jangan berikan ke siapa pun'],
		['Promo', 'Bayar pakai QRIS, cashback hingga Rp20.000!'],
		['Gagal', 'Transfer Rp50.000 ke BUDI gagal'],
		['Tagihan', 'Tagihan listrik Rp200.000 jatuh tempo besok'],
		['Info', 'Transfer berhasil. Lihat detail di aplikasi']
	])('melewati %s', (title, body) => {
		expect(parseNotification(title, body)).toBeNull();
	});
	it('format nominal', () => {
		expect(['50.000', '50,000.00', '50.000,00', '50000', '1.5'].map(parseAmount)).toEqual([50_000, 50_000, 50_000, 50_000, null]);
	});
	it('mencocokkan akun hanya jika tepat satu', () => {
		const list = [{ id: '1', name: 'BCA' }, { id: '2', name: 'GoPay' }];
		expect(matchAccount('BCA mobile', list)).toBe('1');
		expect(matchAccount('OVO', list)).toBeNull();
		expect(matchAccount('BCA', [...list, { id: '3', name: 'Tabungan BCA' }])).toBeNull();
	});
	it('tahan terhadap tanda kutip dan baris baru dari MacroDroid', () => {
		const raw = '{"device":"android","app":"BCA","title":"Info "penting"","body":"Transfer Rp5.000\nke "TOKO A" berhasil"}';
		expect(readNotificationBody(raw)).toEqual({ device: 'android', app: 'BCA', title: 'Info "penting"', body: 'Transfer Rp5.000\nke "TOKO A" berhasil' });
		expect(readNotificationBody('{"app":"","body":"x"}')).toBeNull();
		expect(readNotificationBody('ngawur')).toBeNull();
	});
});

it('memeriksa jawaban pembaca struk', () => {
	const today = '2027-01-22';
	expect(parseReceipt({ total: 86500, merchant: ' Toko ', date: '2027-01-22', category: 'Belanja' }, ['Belanja'], today)).toEqual({
		amount: 86_500, merchant: 'Toko', date: '2027-01-22', category: 'Belanja'
	});
	expect(parseReceipt({ total: 1000, merchant: '', date: '2027-02-01', category: 'Ngawur' }, ['Belanja'], today)).toEqual({
		amount: 1000, merchant: null, date: null, category: null
	});
	expect(parseReceipt({ total: 0 }, [], today)).toBeNull();
	expect(parseReceipt(null, [], today)).toBeNull();
});

it('pembagian gaji per bulan', () => {
	expect(perMonth(5_000_000, 'monthly')).toBe(5_000_000);
	expect(perMonth(300_000, 'weekly')).toBe(1_300_000);
	expect(perMonth(1_200_000, 'yearly')).toBe(100_000);
	// Dana darurat termasuk target aset, jadi tidak dihitung dua kali.
	expect(monthlySavings({ wishes: 200_000, emergency: 300_000, assets: 1_000_000 })).toBe(1_200_000);
	expect(monthlySavings({ wishes: 0, emergency: 300_000, assets: 0 })).toBe(300_000);
});
