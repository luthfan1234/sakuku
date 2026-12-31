import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID, scryptSync } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { parseTransaction, type TransactionInput } from '#lib/domain/transaction.js';
import { clearAttempts, createSession, isValidSession, takeAttempt, verifyPassword } from '#lib/server/auth.js';
import { backupDaily, downloadCopy, lastBackup } from '#lib/server/backup.js';
import { openDb, type Db } from '#lib/server/db/index.js';
import { accounts, categories, goals, recurring, transactions } from '#lib/server/db/schema.js';
import { dismissDetections, listWaiting, receiveNotification } from '#lib/server/detections.js';
import { archiveGoal, createGoal, restoreGoal } from '#lib/server/goals.js';
import { listDue, processDue, skipDue } from '#lib/server/recurring.js';
import { listArchived, removeUnused, restore } from '#lib/server/remove.js';
import { assetTarget, balanceHistory, deleteTransaction, incomePlan, lastUsedAccountId, listAccounts, listCategories, listGoals, monthSummary, saveTransaction, searchTransactions, updateTransaction, weekSpending } from '#lib/server/transactions.js';

let db: Db;
const bank = randomUUID();
const rdpu = randomUUID();
const makan = randomUUID();
const transport = randomUUID();
const gaji = randomUUID();
const monitor = randomUUID();
const aset = randomUUID();

const input = (over: Partial<TransactionInput> = {}): TransactionInput => ({
	id: randomUUID(), type: 'expense', amount: 25_000, occurredOn: '2027-01-15', accountId: bank,
	toAccountId: null, categoryId: makan, goalId: null, note: null, ...over
});

beforeEach(() => {
	db = openDb(':memory:');
	db.insert(accounts).values([
		{ id: bank, name: 'Bank', type: 'bank' },
		{ id: rdpu, name: 'RDPU', type: 'investment' }
	]).run();
	db.insert(categories).values([
		{ id: transport, name: 'Transport', kind: 'expense' },
		{ id: makan, name: 'Makan', kind: 'expense', budget: 1_000_000 },
		{ id: gaji, name: 'Gaji', kind: 'income' }
	]).run();
	db.insert(goals).values([
		{ id: monitor, name: 'Monitor', accountId: rdpu, targetAmount: 3_000_000 },
		{ id: aset, name: 'Aset', kind: 'assets', targetAmount: 1 }
	]).run();
});

it('batas mingguan mulai lagi setiap Senin', () => {
	db.update(categories).set({ budget: 210_000, budgetPeriod: 'week', perDay: true }).where(eq(categories.id, makan)).run();
	const read = (date: string) => listCategories(db, date).find((c) => c.id === makan)!;
	// 2027-01-18 hari Senin.
	saveTransaction(db, input({ amount: 90_000, occurredOn: '2027-01-17' }));
	expect(saveTransaction(db, input({ amount: 20_000, occurredOn: '2027-01-18' }))).toEqual({ status: 'saved', remaining: 190_000 });
	saveTransaction(db, input({ amount: 9_000, occurredOn: '2027-01-18', goalId: monitor }));
	expect(read('2027-01-18')).toMatchObject({ spent: 20_000, spentToday: 20_000, remaining: 190_000, daily: 10_000 });
	expect(read('2027-01-19')).toMatchObject({ spentToday: 0, remaining: 190_000, daily: 31_666 });
	expect(read('2027-01-25')).toMatchObject({ spent: 0, remaining: 210_000, daily: 30_000 });
	// Tidak dibagi per hari: sisanya tetap, jatahnya tidak ada.
	db.update(categories).set({ perDay: false }).where(eq(categories.id, makan)).run();
	expect(read('2027-01-25')).toMatchObject({ remaining: 210_000, daily: 0 });
});

it('gaji diambil dari jadwal, lalu bulan lalu, lalu bulan ini', () => {
	expect(incomePlan(db, '2027-01-15')).toEqual({ income: 0, month: '2027-01-01', savings: 0 });
	const masuk = (amount: number, occurredOn: string) => saveTransaction(db, input({ type: 'income', categoryId: gaji, amount, occurredOn }));
	masuk(4_000_000, '2027-01-10');
	expect(incomePlan(db, '2027-01-15')).toMatchObject({ income: 4_000_000, month: '2027-01-01' });
	masuk(4_500_000, '2026-12-31');
	expect(incomePlan(db, '2027-01-15')).toMatchObject({ income: 4_500_000, month: '2026-12-01' });
	const id = randomUUID();
	db.insert(recurring).values({ id, name: 'Gaji', type: 'income', amount: 5_000_000, accountId: bank, categoryId: gaji, frequency: 'monthly', startDate: '2027-01-31', nextDate: '2027-01-31' }).run();
	db.update(goals).set({ monthlyAmount: 700_000 }).where(eq(goals.id, monitor)).run();
	expect(incomePlan(db, '2027-01-15')).toEqual({ income: 5_000_000, month: null, savings: 700_000 });
	db.update(recurring).set({ pausedAt: '2027-01-02' }).where(eq(recurring.id, id)).run();
	expect(incomePlan(db, '2027-01-15').income).toBe(4_500_000);
});

it('dana yang diarsipkan bisa dikembalikan', () => {
	archiveGoal(db, monitor);
	expect(listArchived(db)).toMatchObject([{ kind: 'goal', id: monitor, target: 3_000_000, used: false }]);
	db.update(accounts).set({ archivedAt: '2027-01-01' }).where(eq(accounts.id, rdpu)).run();
	expect(restoreGoal(db, monitor)).toContain('RDPU');
	db.update(accounts).set({ archivedAt: null }).where(eq(accounts.id, rdpu)).run();
	expect(restoreGoal(db, monitor)).toBeNull();
	expect(listGoals(db).map((g) => g.id)).toEqual([monitor]);
	// Hanya boleh ada satu target aset yang aktif.
	archiveGoal(db, aset);
	db.insert(goals).values({ id: randomUUID(), name: 'Aset baru', kind: 'assets', targetAmount: 1 }).run();
	expect(restoreGoal(db, aset)).toContain('target aset lain');
	db.update(categories).set({ archivedAt: '2027-01-01' }).where(eq(categories.id, makan)).run();
	expect(restore(db, 'category', makan)).toBeNull();
	expect(listCategories(db, '2027-01-15').map((c) => c.id)).toContain(makan);
});

it('hanya yang belum pernah dipakai yang bisa dihapus', () => {
	saveTransaction(db, input({ goalId: monitor }));
	expect(removeUnused(db, 'category', makan)).toContain('diarsipkan');
	expect(removeUnused(db, 'account', bank)).toContain('diarsipkan');
	expect(removeUnused(db, 'goal', monitor)).toContain('diarsipkan');
	// RDPU belum punya transaksi, tapi menyimpan dana Monitor.
	expect(removeUnused(db, 'account', rdpu)).toContain('diarsipkan');
	expect(removeUnused(db, 'category', transport)).toBeNull();
	expect(removeUnused(db, 'goal', aset)).toBeNull();
	expect(db.select().from(categories).all().map((c) => c.id)).toEqual([makan, gaji]);
	expect(db.select().from(transactions).all()).toHaveLength(1);
});

describe('menyimpan transaksi', () => {
	it('mengembalikan sisa anggaran bulan itu', () => {
		saveTransaction(db, input({ occurredOn: '2026-12-31', amount: 900_000 }));
		expect(saveTransaction(db, input({ amount: 800_000 }))).toEqual({ status: 'saved', remaining: 200_000 });
	});
	it('kiriman ulang tidak membuat catatan ganda', () => {
		const same = input();
		saveTransaction(db, same);
		expect(saveTransaction(db, same).status).toBe('saved');
		expect(saveTransaction(db, { ...same, amount: 1 }).status).toBe('conflict');
		expect(db.select().from(transactions).all()).toHaveLength(1);
	});
	it('belanja dari dana tidak mengurangi anggaran', () => {
		saveTransaction(db, input({ amount: 3_000_000, goalId: monitor }));
		expect(listCategories(db, '2027-01-15').find((c) => c.id === makan)?.remaining).toBe(1_000_000);
	});
	it('mengurungkan mengembalikan anggaran', () => {
		const t = input();
		saveTransaction(db, t);
		deleteTransaction(db, t.id);
		expect(listCategories(db, '2027-01-15').find((c) => c.id === makan)?.remaining).toBe(1_000_000);
	});
	it('menolak pasangan data yang salah', () => {
		const transfer = { type: 'transfer', categoryId: null } as const;
		const wrong = [
			input({ categoryId: gaji }),
			input({ accountId: randomUUID() }),
			input({ goalId: aset }),
			input({ ...transfer, toAccountId: randomUUID() })
		];
		for (const w of wrong) expect(saveTransaction(db, w).status).toBe('invalid');
	});
	it('setoran transfer menambah dana', () => {
		saveTransaction(db, input({ type: 'transfer', categoryId: null, toAccountId: rdpu, goalId: monitor, amount: 500_000 }));
		expect(listGoals(db)).toMatchObject([{ name: 'Monitor', balance: 500_000 }]);
	});
});

it('mengurutkan kategori dan mengingat akun terakhir', () => {
	expect(lastUsedAccountId(db)).toBeNull();
	saveTransaction(db, input({ accountId: rdpu }));
	expect(lastUsedAccountId(db)).toBe(rdpu);
	expect(listCategories(db, '2027-01-15')[0].name).toBe('Makan');
	expect(listCategories(db, '2027-03-15')[0].name).toBe('Transport');
});

it('menolak bentuk data yang salah', () => {
	expect(parseTransaction(input()).ok).toBe(true);
	for (const bad of [null, [], input({ amount: 0 }), input({ amount: 1.5 }), input({ occurredOn: '2027-02-30' }),
		input({ type: 'adjustment' as never }), input({ type: 'income', goalId: monitor }),
		input({ type: 'transfer', toAccountId: bank })])
		expect(parseTransaction(bad).ok).toBe(false);
});

describe('login', () => {
	const salt = Buffer.alloc(16, 7);
	const hash = `scrypt:${salt.toString('hex')}:${scryptSync('rahasia', salt, 64).toString('hex')}`;

	it('memeriksa kata sandi', async () => {
		expect(await verifyPassword('rahasia', hash)).toBe(true);
		expect(await verifyPassword('salah', hash)).toBe(false);
	});
	it('menolak sesi palsu, kedaluwarsa, atau dari kata sandi lama', () => {
		const token = createSession('s', hash, 0);
		expect(isValidSession(token, 's', hash, 1)).toBe(true);
		expect(isValidSession(token, 's', 'hash-baru', 1)).toBe(false);
		expect(isValidSession(token, 's', hash, Date.now())).toBe(false);
		expect(isValidSession(token.replace(/^\d+/, '99999999999999'), 's', hash, 1)).toBe(false);
		expect(isValidSession(undefined, 's', hash)).toBe(false);
	});
	it('membatasi 5 percobaan per 15 menit', () => {
		for (let i = 0; i < 5; i++) expect(takeAttempt('ip', 0)).toBe(true);
		expect(takeAttempt('ip', 1)).toBe(false);
		expect(takeAttempt('ip', 15 * 60 * 1000 + 1)).toBe(true);
		clearAttempts('ip');
	});
});

describe('notifikasi', () => {
	const at = Date.parse('2027-01-15T05:00:00Z');
	const send = (app: string, body: string, minutes = 0) =>
		receiveNotification(db, { device: 'android', app, title: '', body }, at + minutes * 60_000);

	it('dobel dalam satu menit hanya sekali, lalu masuk daftar tunggu', () => {
		expect(send('Bank', 'Transfer Rp50.000 ke BUDI berhasil')).toBe('waiting');
		expect(send('Bank', 'Transfer Rp50.000 ke BUDI berhasil', 0.5)).toBe('duplicate');
		expect(send('Bank', 'Transfer Rp50.000 ke BUDI berhasil', 3)).toBe('waiting');
		expect(send('Bank', 'Kode OTP 123456')).toBe('ignored');
		expect(listWaiting(db)).toHaveLength(2);
		expect(listWaiting(db)[0]).toMatchObject({ accountId: bank, amount: 50_000, merchant: 'BUDI', occurredOn: '2027-01-15' });
	});
	it('keluar dan masuk yang sama dari dua akun menjadi transfer', () => {
		send('Bank', 'Transfer Rp100.000 ke RDPU berhasil');
		send('RDPU', 'Kamu menerima Rp100.000', 5);
		expect(listWaiting(db)).toMatchObject([{ type: 'transfer', accountId: bank, toAccountId: rdpu, amount: 100_000 }]);
		send('Bank', 'Transfer Rp70.000 ke RDPU berhasil', 30);
		send('RDPU', 'Kamu menerima Rp70.000', 50);
		expect(listWaiting(db)).toHaveLength(3);
	});
	it('menyimpan menghapusnya dari daftar, mengurungkan mengembalikannya', () => {
		send('Bank', 'Transfer Rp50.000 ke BUDI berhasil');
		const [d] = listWaiting(db);
		const t = input({ amount: 50_000 });
		saveTransaction(db, t, { detectionIds: d.ids });
		expect(listWaiting(db)).toHaveLength(0);
		deleteTransaction(db, t.id, true);
		expect(listWaiting(db)).toHaveLength(1);
		saveTransaction(db, t, { detectionIds: d.ids });
		deleteTransaction(db, t.id);
		expect(listWaiting(db)).toHaveLength(0);
	});
	it('menandai yang sudah dicatat manual dan bisa diabaikan', () => {
		saveTransaction(db, input({ amount: 33_000 }));
		receiveNotification(db, { device: 'iphone', app: 'Bank', title: '', body: 'Pembayaran Rp33.000 berhasil' });
		const [d] = listWaiting(db);
		expect(d.maybeRecorded).toBe(true);
		dismissDetections(db, d.ids);
		expect(listWaiting(db)).toHaveLength(0);
	});
});

describe('transaksi berulang', () => {
	const add = (over: Partial<typeof recurring.$inferInsert> = {}) => {
		const id = randomUUID();
		db.insert(recurring).values({
			id, name: 'Gaji', type: 'income', amount: 5_000_000, accountId: bank, categoryId: gaji,
			frequency: 'monthly', startDate: '2027-01-31', nextDate: '2027-01-31', autoPost: true, ...over
		}).run();
		return id;
	};
	it('mengejar jadwal terlewat dengan tanggal asli, tanpa ganda', () => {
		add();
		expect(processDue(db, '2027-04-01')).toBe(3);
		expect(processDue(db, '2027-04-01')).toBe(0);
		expect(searchTransactions(db).map((t) => t.occurredOn)).toEqual(['2027-03-31', '2027-02-28', '2027-01-31']);
	});
	it('mode konfirmasi menunggu, lalu bisa disimpan, diurungkan, atau dilewati', () => {
		const id = add({ autoPost: false });
		expect(processDue(db, '2027-02-05')).toBe(0);
		expect(listDue(db, '2027-01-30')).toHaveLength(0);
		const link = { recurring: { id, date: '2027-01-31' } };
		const t = input({ type: 'income', categoryId: gaji, occurredOn: '2027-01-31', amount: 5_100_000 });
		expect(saveTransaction(db, t, link).status).toBe('saved');
		expect(saveTransaction(db, { ...t, id: randomUUID() }, link).status).toBe('conflict');
		expect(listDue(db, '2027-02-28')[0].nextDate).toBe('2027-02-28');
		deleteTransaction(db, t.id, true);
		expect(listDue(db, '2027-02-28')[0].nextDate).toBe('2027-01-31');
		skipDue(db, id, '2027-01-31');
		expect(listDue(db, '2027-02-05')).toHaveLength(0);
	});
	it('yang dijeda, berakhir, atau akunnya diarsipkan tidak dicatat', () => {
		add({ pausedAt: '2027-01-01' });
		add({ endDate: '2027-01-30' });
		expect(processDue(db, '2027-04-01')).toBe(0);
		add({ accountId: rdpu });
		db.update(accounts).set({ archivedAt: 'x' }).run();
		expect(processDue(db, '2027-04-01')).toBe(0);
		expect(listDue(db, '2027-04-01')).toHaveLength(1);
	});
});

describe('ringkasan', () => {
	it('contoh angka di PRD: rasio 30%, perubahan bersih minus 500 ribu', () => {
		saveTransaction(db, input({ type: 'income', categoryId: gaji, amount: 5_000_000 }));
		saveTransaction(db, input({ amount: 3_500_000 }));
		saveTransaction(db, input({ amount: 2_000_000, goalId: monitor }));
		saveTransaction(db, input({ type: 'transfer', categoryId: null, toAccountId: rdpu, amount: 700_000 }));
		saveTransaction(db, input({ occurredOn: '2026-12-30', amount: 1_000_000 }));
		db.insert(transactions).values({ id: randomUUID(), type: 'adjustment', amount: 9_000, occurredOn: '2027-01-15', accountId: rdpu }).run();
		expect(monthSummary(db, '2027-01-15')).toMatchObject({
			income: 5_000_000, routine: 3_500_000, fromGoals: 2_000_000, net: -500_000,
			byCategory: [{ name: 'Makan', spent: 3_500_000, before: 1_000_000 }]
		});
		expect(balanceHistory(db, '2027-01-20').at(-1)?.total).toBe(-1_491_000);
		expect(balanceHistory(db, '2027-01-20').at(-2)?.total).toBe(-1_000_000);
	});
	it('target aset tidak menghitung dana keinginan', () => {
		saveTransaction(db, input({ type: 'income', categoryId: gaji, amount: 1_000_000 }));
		saveTransaction(db, input({ type: 'transfer', categoryId: null, toAccountId: rdpu, goalId: monitor, amount: 300_000 }));
		expect(assetTarget(db)?.saved).toBe(700_000);
	});
	it('minggu ini dan pencarian', () => {
		saveTransaction(db, input({ occurredOn: '2027-01-18', note: 'Soto 100% enak' }));
		saveTransaction(db, input({ occurredOn: '2027-01-17' }));
		expect(weekSpending(db, '2027-01-20')).toEqual({ total: 25_000, top: { name: 'Makan', total: 25_000 } });
		expect(searchTransactions(db, { query: '100%' })).toHaveLength(1);
		expect(searchTransactions(db, { query: 'mak' })).toHaveLength(2);
		expect(searchTransactions(db, { query: 'mak', type: 'income' })).toHaveLength(0);
	});
});

it('mengubah transaksi menghitung ulang saldo dan tetap mengizinkan kategori yang diarsipkan', () => {
	const t = input({ amount: 100 });
	saveTransaction(db, t);
	db.update(categories).set({ archivedAt: 'x' }).run();
	expect(updateTransaction(db, { ...t, amount: 250 })).toBeNull();
	expect(updateTransaction(db, { ...t, categoryId: transport })).toMatch(/Kategori/);
	expect(listAccounts(db).find((a) => a.id === bank)?.balance).toBe(-250);
});

it('dana yang diambil dari tabungan mengurangi setoran target aset', () => {
	db.update(goals).set({ monthlyAmount: 1_500_000 }).run();
	const form = new FormData();
	for (const [k, v] of Object.entries({ kind: 'wish', name: 'HP', target: '2.000.000', monthly: 'Rp500.000', accountId: rdpu, source: 'savings' })) form.set(k, v);
	expect(createGoal(db, form)).toBeNull();
	expect(assetTarget(db)?.monthly).toBe(1_000_000);
	form.set('monthly', '1.000.000');
	expect(createGoal(db, form)).toMatch(/Kecilkan/);
	form.set('kind', 'assets');
	expect(createGoal(db, form)).toMatch(/sudah ada/);
});

it('backup harian bisa dipulihkan, dan hanya 30 yang disimpan', () => {
	const folder = mkdtempSync(join(tmpdir(), 'sakuku-'));
	const path = join(folder, 'app.db');
	expect(backupDaily(path, '2027-01-01')).toBe(false);
	const live = openDb(path);
	const id = randomUUID();
	live.insert(accounts).values({ id, name: 'Bank', type: 'bank', openingBalance: 75_000 }).run();
	expect(lastBackup(path)).toBeNull();
	// Data yang masih di file WAL harus ikut.
	expect(backupDaily(path, '2027-01-01')).toBe(true);
	expect(backupDaily(path, '2027-01-01')).toBe(false);
	live.delete(accounts).run();
	const restored = openDb(join(folder, 'backups', 'app-2027-01-01.db'));
	expect(listAccounts(restored)).toMatchObject([{ id, name: 'Bank', balance: 75_000 }]);
	restored.$client.close();

	const copy = join(folder, 'unduhan.db');
	writeFileSync(copy, downloadCopy(path));
	const downloaded = openDb(copy);
	expect(listAccounts(downloaded)).toEqual([]);
	downloaded.$client.close();

	for (let i = 0; i < 31; i++) backupDaily(path, `2027-02-${String(i + 1).padStart(2, '0')}`);
	const files = readdirSync(join(folder, 'backups')).filter((f) => f.endsWith('.db'));
	expect(files).toHaveLength(30);
	expect(files).not.toContain('app-2027-01-01.db');
	live.$client.close();
	rmSync(folder, { recursive: true, force: true });
});
