import { expect, test, type Page } from '@playwright/test';

const shot = async (page: Page, name: string) => {
	await page.waitForTimeout(350);
	await page.screenshot({ path: `test-results/${name}.png` });
};
const press = async (page: Page, ...keys: string[]) => {
	for (const key of keys) await page.getByRole('button', { name: key, exact: true }).tap();
};
const category = (page: Page, name: string) => page.locator('.kategori button', { hasText: name });
const tab = (page: Page, name: string) => page.getByRole('navigation').getByRole('link', { name }).tap();

test('alur lengkap dari data kosong', async ({ page, request }) => {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));

	// Tanpa login, halaman dan API tertutup.
	await page.goto('/pengaturan');
	await expect(page).toHaveURL('/login');
	for (const [method, url] of [['post', '/api/transactions'], ['delete', '/api/queue'], ['post', '/api/receipt'], ['post', '/api/voice'], ['post', '/api/inbox']] as const)
		expect((await request[method](url, { data: {} })).status(), url).toBe(401);
	expect((await request.get('/ekspor.csv', { maxRedirects: 0 })).status()).not.toBe(200);
	expect((await request.get('/backup.db', { maxRedirects: 0 })).status()).not.toBe(200);
	await shot(page, '01-login');
	await page.getByLabel('Kata sandi').fill('salah');
	await page.getByRole('button', { name: 'Masuk' }).tap();
	await expect(page.getByRole('alert')).toHaveText('Kata sandi salah.');
	await page.getByLabel('Kata sandi').fill('sandi-untuk-tes');
	await page.getByRole('button', { name: 'Masuk' }).tap();
	await expect(page.getByRole('heading', { name: 'Mulai mencatat' })).toBeVisible();

	// Halaman lain tidak rusak saat masih kosong.
	for (const url of ['/anggaran', '/dana', '/ringkasan', '/transaksi', '/tunggu', '/pengaturan/berulang']) {
		expect((await page.goto(url))?.status(), url).toBe(200);
		await shot(page, `kosong${url.replaceAll('/', '-')}`);
	}

	// Akun.
	await page.goto('/pengaturan/akun');
	const sheet = page.locator('dialog[open]');
	for (const [name, type, opening] of [['Bank Contoh', 'Bank', '5.000.000'], ['Dompet Contoh', 'E-wallet', ''], ['Reksa dana', 'Investasi', '1000000']]) {
		await page.getByRole('button', { name: 'Tambah akun' }).tap();
		await sheet.getByLabel('Nama').fill(name);
		await sheet.getByLabel('Jenis').selectOption(type);
		await sheet.getByLabel('Saldo sekarang').fill(opening);
		await sheet.getByRole('button', { name: 'Tambah' }).tap();
		await expect(sheet).toHaveCount(0);
	}
	await shot(page, '02-akun');
	// Menyesuaikan saldo.
	// Ketukan pertama memajukan kartunya, ketukan kedua membukanya.
	await page.getByRole('button', { name: /Dompet Contoh/ }).tap();
	await expect(sheet).toHaveCount(0);
	await expect(page.locator('.akun.depan')).toContainText('Dompet Contoh');
	await page.waitForTimeout(400);
	await page.getByRole('button', { name: /Dompet Contoh/ }).tap();
	await sheet.getByLabel('Saldo sekarang').fill('250000');
	await shot(page, '03-akun-ubah');
	await sheet.getByRole('button', { name: 'Simpan' }).tap();
	await expect(page.getByRole('button', { name: /Dompet Contoh/ })).toContainText('Rp250.000');

	// Akun yang belum dipakai bisa dihapus, dengan dua ketukan.
	await page.getByRole('button', { name: 'Tambah akun' }).tap();
	await sheet.getByLabel('Nama').fill('Salah Buat');
	await sheet.getByRole('button', { name: 'Tambah' }).tap();
	await expect(sheet).toHaveCount(0);
	const salah = page.locator('.akun', { hasText: 'Salah Buat' });
	await salah.tap();
	await page.waitForTimeout(400);
	await salah.tap();
	await sheet.getByRole('button', { name: 'Hapus' }).tap();
	await expect(salah).toHaveCount(1);
	await shot(page, '03b-akun-hapus');
	await sheet.getByRole('button', { name: 'Ketuk lagi untuk menghapus' }).tap();
	await expect(salah).toHaveCount(0);
	await expect(sheet).toHaveCount(0);
	await page.getByRole('button', { name: /Dompet Contoh/ }).tap();

	// Kategori dan anggaran.
	await page.goto('/pengaturan/kategori');
	await page.getByRole('button', { name: 'Pakai kategori bawaan' }).tap();
	await page.getByRole('button', { name: /^Makan (Tanpa|Rp)/ }).tap();
	await sheet.getByLabel('Batas').fill('200000');
	await shot(page, '04-kategori-ubah');
	await sheet.getByRole('button', { name: 'Simpan' }).tap();
	await expect(page.getByRole('button', { name: /^Makan (Tanpa|Rp)/ })).toContainText('Rp200.000/bulan');
	// Batas mingguan.
	await page.getByRole('button', { name: /^Transport (Tanpa|Rp)/ }).tap();
	await sheet.getByLabel('Batas').fill('210000');
	await sheet.getByLabel('Untuk').selectOption('week');
	await expect(sheet).toContainText('Kira-kira Rp30.000 per hari');
	await shot(page, '04b-kategori-minggu');
	await sheet.getByRole('button', { name: 'Simpan' }).tap();
	await expect(page.getByRole('button', { name: /^Transport (Tanpa|Rp)/ })).toContainText('Rp210.000/minggu');
	// Dibayar sekaligus: tidak ikut jatah harian.
	const tagihan = async (budget: string) => {
		await page.goto('/pengaturan/kategori');
		await page.getByRole('button', { name: /^Tagihan (Tanpa|Rp)/ }).tap();
		await expect(sheet.getByLabel('Hitung jatah per hari')).not.toBeChecked();
		await sheet.getByLabel('Batas').fill(budget);
		await shot(page, '04d-kategori-tagihan');
		await sheet.getByRole('button', { name: 'Simpan' }).tap();
		await expect(sheet).toBeHidden();
	};
	await tagihan('80000');
	await page.goto('/anggaran');
	await expect(page.getByText('dari 210.000 minggu ini')).toBeVisible();
	await expect(page.getByText('dari 80.000 bulan ini')).toBeVisible();
	await expect(page.getByText('untuk Makan dan Transport')).toBeVisible();
	await expect(page.getByText(/^Hari ini sisa/)).toHaveCount(2);
	await shot(page, '04c-anggaran-minggu');
	// Ketuk kategorinya untuk langsung mengubah, lalu kembali ke Anggaran.
	await page.getByRole('link', { name: /^Makan/ }).tap();
	await expect(sheet.getByLabel('Nama')).toHaveValue('Makan');
	await sheet.getByRole('button', { name: 'Simpan' }).tap();
	await expect(page).toHaveURL('/anggaran');
	const ukuran = page.viewportSize()!;
	await page.setViewportSize({ width: 1142, height: 760 });
	await shot(page, '04e-anggaran-lebar');
	await page.setViewportSize(ukuran);
	await tagihan('');
	await page.goto('/pengaturan/kategori');
	await shot(page, '05-kategori');

	// Target aset dan dana keinginan.
	await page.goto('/dana');
	await page.getByRole('link', { name: 'Buat target aset' }).tap();
	await page.getByLabel('Target').last().fill('20000000');
	await page.getByLabel('Setoran per bulan').fill('1000000');
	await page.getByRole('button', { name: 'Buat Target aset' }).tap();
	await expect(page).toHaveURL('/dana');
	await page.getByRole('link', { name: 'Buat dana', exact: true }).tap();
	await page.getByLabel('Barang').fill('Monitor');
	await page.getByLabel('Harga').fill('3000000');
	await page.getByLabel('Geser jumlah setoran').fill('300000');
	await expect(page.getByLabel('Setoran per bulan')).toHaveValue('Rp300.000');
	await page.getByLabel('Setoran per bulan').fill('500000');
	await page.getByLabel('Disimpan di').selectOption('Reksa dana');
	await expect(page.getByText('Target aset mundur')).toBeVisible();
	await shot(page, '06-dana-baru');
	await page.getByRole('button', { name: 'Buat dana Monitor' }).tap();
	await expect(page).toHaveURL('/dana');
	await page.getByRole('button', { name: 'Setor Rp500.000 ke Monitor' }).tap();
	await sheet.getByLabel('Nominal').fill('600000');
	await sheet.getByLabel('Dari akun').selectOption({ index: 0 });
	await shot(page, '07-setor');
	await sheet.getByRole('button', { name: 'Setor', exact: true }).tap();
	await expect(page.getByRole('button', { name: /^Monitor/ })).toContainText('20%');
	await shot(page, '08-dana');

	// Pengeluaran biasa: empat ketukan.
	await tab(page, 'Catat');
	await expect(category(page, 'Makan')).toBeDisabled();
	await press(page, '2', '5', '000');
	await category(page, 'Makan').tap();
	await expect(page.getByRole('status')).toContainText('Sisa anggaran Rp175.000');
	await expect(category(page, 'Makan')).toContainText('sisa 175.000');
	await shot(page, '09-catat-tersimpan');

	// Urungkan mengembalikan anggaran. Ketukan ganda hanya membuat satu catatan.
	await page.getByRole('button', { name: 'Urungkan' }).tap();
	await expect(category(page, 'Makan')).toContainText('sisa 200.000');
	await press(page, '1', '000');
	await category(page, 'Makan').evaluate((b: HTMLButtonElement) => {
		b.click();
		b.click();
	});
	await expect(category(page, 'Makan')).toContainText('sisa 199.000');

	// Koneksi putus: nominal tetap ada, lalu percobaan berikutnya berhasil.
	await press(page, '9', '000');
	await page.route('**/api/transactions', (r) => r.abort());
	await category(page, 'Makan').tap();
	await expect(page.getByRole('alert')).toContainText('Belum tersimpan');
	await expect(page.locator('.nominal')).toContainText('9.000');
	await shot(page, '10-catat-gagal');
	await page.unroute('**/api/transactions');
	await category(page, 'Makan').tap();
	await expect(category(page, 'Makan')).toContainText('sisa 190.000');

	// Kalender: pilih lewat tombol cepat dan lewat tanggalnya.
	await page.getByRole('button', { name: 'Tanggal Hari ini' }).tap();
	await shot(page, '10b-kalender');
	await sheet.getByRole('button', { name: 'Kemarin', exact: true }).first().tap();
	await expect(sheet).toHaveCount(0);
	await page.getByRole('button', { name: 'Tanggal Kemarin' }).tap();
	await sheet.getByRole('button', { name: 'Bulan sebelumnya' }).tap();
	await sheet.locator('[data-date$="-15"]').tap();
	await page.getByRole('button', { name: /^Tanggal 15 / }).tap();
	await expect(sheet.locator('[data-date$="-15"]')).toHaveAttribute('aria-pressed', 'true');
	await sheet.getByRole('button', { name: 'Hari ini', exact: true }).first().tap();
	await expect(page.getByRole('button', { name: 'Tanggal Hari ini' })).toBeVisible();

	// Transfer.
	await page.waitForTimeout(5200);
	await page.getByRole('button', { name: 'Transfer', exact: true }).tap();
	await press(page, '1', '0', '000');
	await shot(page, '11-transfer');
	await page.getByRole('button', { name: 'Simpan', exact: true }).tap();
	await expect(page.getByRole('status')).toContainText('Transfer Rp10.000 tersimpan');

	// Pembelian besar menawarkan dana, dan anggaran tidak berubah.
	await press(page, '5', '5', '0', '000');
	await category(page, 'Makan').tap();
	await expect(sheet).toContainText('Monitor');
	await shot(page, '12-pembelian-besar');
	await sheet.getByRole('button', { name: /Monitor/ }).tap();
	await expect(page.getByRole('status')).toContainText('Makan Rp550.000 tersimpan');
	await expect(category(page, 'Makan')).toContainText('sisa 190.000');
	await page.getByRole('button', { name: 'Catatan' }).tap();
	await page.getByRole('textbox', { name: 'Catatan' }).fill('Monitor bekas');
	await shot(page, '12a-catatan');
	await page.getByRole('status').getByRole('button', { name: 'Simpan' }).tap();
	await expect(page.getByRole('status')).toBeHidden();

	// Suara. Pengenal suara asli hanya ada di HP, jadi di sini diganti.
	await page.goto('/');
	const mic = page.getByRole('button', { name: 'Catat dengan suara' });
	const say = async (text: string) => {
		await page.evaluate((said) => {
			(window as unknown as Record<string, unknown>).webkitSpeechRecognition = (window as unknown as Record<string, unknown>).SpeechRecognition = class {
				onresult?: (e: unknown) => void;
				onerror?: (e: unknown) => void;
				onend?: () => void;
				abort() {}
				start() {
					setTimeout(() => {
						if (said) this.onresult?.({ results: [{ isFinal: true, 0: { transcript: said } }] });
						else this.onerror?.({ error: 'not-allowed' });
						this.onend?.();
					}, 300);
				}
			};
		}, text);
		await mic.tap();
	};
	// Yakin: langsung tersimpan, lengkap dengan akun dan catatan.
	await say('kopi susu dua puluh lima ribu pakai dompet contoh');
	await expect(sheet).toContainText('Mendengarkan');
	await shot(page, '12b-suara-dengar');
	await expect(page.getByRole('status')).toContainText('Makan Rp25.000 tersimpan');
	await expect(page.getByRole('status')).toContainText('Dompet Contoh');
	await expect(category(page, 'Makan')).toContainText('sisa 165.000');
	await shot(page, '12c-suara-tersimpan');
	await page.getByRole('button', { name: 'Urungkan' }).tap();
	await expect(category(page, 'Makan')).toContainText('sisa 190.000');
	// Rumit: AI hanya mengisi layar, belum tersimpan.
	await say('patungan kado rani empat puluh lima ribu');
	await expect(page.getByRole('status')).toContainText('Cek dulu, lalu ketuk Belanja.');
	await expect(page.locator('.nominal')).toContainText('45.000');
	await shot(page, '12d-suara-cek');
	await category(page, 'Belanja').tap();
	await expect(page.getByText('Belanja Rp45.000 tersimpan')).toBeVisible();
	await page.getByRole('button', { name: 'Urungkan' }).tap();
	await expect(page.getByText('Belanja Rp45.000 tersimpan')).toBeHidden();
	// AI bermasalah: tebakan biasa tetap mengisi layar.
	await say('gagal kado 30 ribu');
	await expect(page.getByRole('status')).toContainText('ketuk kategorinya');
	await expect(page.locator('.nominal')).toContainText('30.000');
	// Pembelian besar tetap ditanya.
	await say('makan 600 ribu');
	await expect(sheet).toContainText('Dibayar dari mana?');
	await sheet.getByRole('button', { name: 'Batal' }).tap();
	// Mikrofon ditolak: tetap bisa mengetik.
	await say('');
	await expect(sheet.getByRole('alert')).toContainText('Mikrofon belum diizinkan');
	await shot(page, '12e-suara-ditolak');
	await sheet.getByLabel('Ucapan').fill('transfer 10 ribu dari bank contoh ke dompet contoh');
	await sheet.getByRole('button', { name: 'Catat', exact: true }).tap();
	await expect(page.getByRole('status')).toContainText('Transfer Rp10.000 tersimpan');
	await page.getByRole('button', { name: 'Urungkan' }).tap();
	await expect(page.getByRole('status')).toHaveCount(0);

	// Notifikasi: token salah ditolak, isi MacroDroid masuk daftar tunggu.
	const send = (body: string, app = 'Bank Contoh') =>
		request.post('/api/inbox', {
			headers: { authorization: 'Bearer token-untuk-tes-token-untuk-tes-123', 'content-type': 'application/json' },
			data: Buffer.from(`{"device":"android","app":"${app}","title":"Transaksi","body":"${body}"}`)
		});
	expect((await request.post('/api/inbox', { headers: { authorization: 'Bearer salah' }, data: {} })).status()).toBe(401);
	expect((await send('Pembayaran QRIS Rp27.000 di Warung "Bu Tini" berhasil')).ok()).toBe(true);
	await send('Transfer Rp75.000 ke Dompet Contoh berhasil');
	await send('Kamu menerima Rp75.000', 'Dompet Contoh');
	await send('Kode OTP 123456 untuk Rp1.000');
	await page.goto('/');
	await page.getByRole('link', { name: '2 menunggu konfirmasi' }).tap();
	await expect(page.getByRole('heading', { name: '2 menunggu' })).toBeVisible();
	for (let i = 0; i < 2; i++) {
		await shot(page, `13-tunggu-${i}`);
		const split = page.getByRole('button', { name: 'Simpan sebagai transfer' });
		if (await split.isVisible()) await split.tap();
		else {
			await page.getByRole('button', { name: 'Makan', exact: true }).tap();
			await page.getByRole('button', { name: 'Simpan ke Makan' }).tap();
		}
		await expect(page.getByRole('heading', { name: i ? 'Semua sudah dicatat' : '1 menunggu' })).toBeVisible();
	}

	// Jadwal dengan konfirmasi muncul di daftar yang sama.
	await page.goto('/pengaturan/berulang');
	await page.getByRole('button', { name: 'Tambah jadwal' }).tap();
	await sheet.getByLabel('Nama').fill('Gaji');
	await sheet.getByLabel('Jenis').selectOption('Pemasukan');
	await sheet.getByLabel('Nominal').fill('3000000');
	await sheet.getByLabel('Kategori').selectOption('Gaji');
	await sheet.getByRole('button', { name: /^Mulai/ }).tap();
	await shot(page, '14b-kalender-jadwal');
	await page.getByRole('dialog', { name: 'Pilih tanggal' }).getByRole('button', { name: 'Tutup' }).tap();
	await shot(page, '14-jadwal-baru');
	await sheet.getByRole('button', { name: 'Tambah' }).tap();
	await expect(page.getByRole('button', { name: /Gaji/ })).toBeVisible();
	await shot(page, '15-jadwal');
	// Gaji dibagi ke anggaran dan setoran dana.
	await page.goto('/pengaturan/kategori');
	const angkaDi = async (teks: RegExp) => Number((await page.locator('main .baris, main .hero-angka').filter({ hasText: teks }).first().innerText()).match(/Rp([\d.]+)/)![1].replaceAll('.', ''));
	expect(await angkaDi(/Dari jadwal gajimu/)).toBe(3_000_000);
	expect(await angkaDi(/^\s*Anggaran/)).toBe(1_110_000);
	expect(await angkaDi(/Belum dibagi/)).toBe(3_000_000 - 1_110_000 - (await angkaDi(/Setoran dana/)));
	await shot(page, '15b-pembagian-gaji');
	await page.goto('/tunggu');
	await page.getByLabel('Nominal').fill('3100000');
	await page.getByRole('button', { name: 'Simpan ke Gaji' }).tap();
	await expect(page.getByRole('heading', { name: 'Semua sudah dicatat' })).toBeVisible();

	// Struk.
	await page.goto('/struk');
	const picture = await page.screenshot();
	await page.locator('input[type=file]').first().setInputFiles({ name: 'struk.png', mimeType: 'image/png', buffer: picture });
	await page.getByRole('button', { name: 'Simpan ke Belanja' }).waitFor();
	await expect(page.getByText('Rp86.500')).toBeVisible();
	await shot(page, '16-struk');
	await page.getByRole('button', { name: 'Simpan ke Belanja' }).tap();
	await expect(page).toHaveURL('/');

	// Riwayat: cari, saring, ubah, hapus.
	await page.goto('/transaksi');
	await shot(page, '17-riwayat');
	const rows = page.locator('a[href^="/transaksi/"]');
	const count = await rows.count();
	await page.getByRole('button', { name: 'Transfer', exact: true }).tap();
	await expect(rows).toHaveCount(3);
	await page.getByRole('button', { name: 'Semua', exact: true }).tap();
	await expect(rows).toHaveCount(count);
	await page.getByLabel('Cari transaksi').fill('tini');
	await expect(rows).toHaveCount(1);
	await rows.first().tap();
	await page.getByLabel('Nominal').fill('30000');
	await page.getByRole('button', { name: /^Tanggal/ }).tap();
	await sheet.getByRole('button', { name: 'Kemarin', exact: true }).first().tap();
	await shot(page, '18-ubah');
	await page.getByRole('button', { name: 'Simpan', exact: true }).tap();
	await expect(page).toHaveURL('/transaksi');
	await expect(page.getByText('Rp30.000')).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Kemarin' })).toBeVisible();
	await rows.filter({ hasText: 'Monitor bekas' }).tap();
	await page.getByRole('button', { name: 'Hapus' }).tap();
	await sheet.getByRole('button', { name: 'Hapus' }).tap();
	await expect(rows).toHaveCount(count - 1);

	// Tampilan akhir, terang dan gelap, tanpa geser ke samping.
	const all = ['/', '/tunggu', '/anggaran', '/dana', '/dana/baru', '/ringkasan', '/transaksi', '/pengaturan', '/pengaturan/akun', '/pengaturan/kategori', '/pengaturan/otomatis'];
	for (const scheme of ['light', 'dark'] as const) {
		await page.emulateMedia({ colorScheme: scheme });
		for (const url of all) {
			await page.goto(url);
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), url).toBe(true);
			await shot(page, `akhir-${scheme}${url === '/' ? '-catat' : url.replaceAll('/', '-')}`);
		}
	}
	// Pilihan tema menang atas tema perangkat dan bertahan setelah dimuat ulang.
	const latar = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
	await page.emulateMedia({ colorScheme: 'dark' });
	await page.goto('/pengaturan');
	const gelap = await latar();
	await page.getByRole('button', { name: 'Terang', exact: true }).tap();
	expect(await latar()).toBe('rgb(255, 255, 255)');
	await page.reload();
	expect(await latar()).toBe('rgb(255, 255, 255)');
	await expect(page.getByRole('button', { name: 'Terang', exact: true })).toHaveAttribute('aria-pressed', 'true');
	await shot(page, 'tema-terang');
	await page.emulateMedia({ colorScheme: 'light' });
	await page.getByRole('button', { name: 'Gelap', exact: true }).tap();
	expect(await latar()).toBe(gelap);
	await shot(page, 'tema-gelap');
	await page.getByRole('button', { name: 'Ikuti perangkat' }).tap();
	expect(await latar()).toBe('rgb(255, 255, 255)');

	// Desktop: menu di samping, tanpa geser ke samping.
	await page.emulateMedia({ colorScheme: 'light' });
	await page.setViewportSize({ width: 1280, height: 800 });
	for (const url of all) {
		await page.goto(url);
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), url).toBe(true);
		await expect(page.getByRole('navigation')).toBeVisible();
		await shot(page, `desktop${url === '/' ? '-catat' : url.replaceAll('/', '-')}`);
	}
	await page.setViewportSize({ width: 393, height: 852 });
	await page.goto('/ringkasan');
	const depan = page.locator('.akun.depan');
	await depan.tap();
	await expect(sheet.getByLabel('Nama')).toHaveValue('Dompet Contoh');
	await sheet.getByRole('button', { name: 'Simpan' }).tap();
	await expect(page).toHaveURL('/ringkasan');
	const geser = async (x: number) => {
		const box = (await depan.boundingBox())!;
		await page.mouse.move(box.x + 180, box.y + 100);
		await page.mouse.down();
		await page.mouse.move(box.x + 180 + x, box.y + 104, { steps: 6 });
		if (Math.abs(x) > 60) await shot(page, 'kartu-digeser');
		await page.mouse.up();
		await page.waitForTimeout(450);
	};
	// Dompet Contoh masih di depan sejak dipilih di halaman Akun.
	await expect(depan).toContainText('Dompet Contoh');
	await page.getByRole('button', { name: /Bank Contoh/ }).tap();
	await page.waitForTimeout(400);
	await expect(depan).toContainText('Bank Contoh');
	await geser(30);
	await expect(depan).toContainText('Bank Contoh');
	await geser(-140);
	await expect(depan).toContainText('Dompet Contoh');
	// Urutannya diingat.
	await page.reload();
	await expect(depan).toContainText('Dompet Contoh');
	await page.waitForTimeout(400);
	await geser(140);
	await expect(depan).toContainText('Bank Contoh');
	await expect(page).toHaveURL(/ringkasan/);
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
	await page.getByRole('button', { name: 'Sembunyikan angka' }).tap();
	for (const url of ['/ringkasan', '/dana', '/transaksi', '/pengaturan/akun', '/pengaturan/berulang']) {
		await page.goto(url);
		await expect(page.locator('html[data-sembunyi]'), url).toHaveCount(0);
		await expect(page.locator('main'), url).not.toContainText(/\d{1,3}\.\d{3}/);
		await shot(page, `sembunyi${url.replaceAll('/', '-')}`);
	}
	// Anggaran bukan isi dompet, jadi tetap tampil.
	await page.goto('/anggaran');
	await expect(page.locator('html[data-sembunyi]')).toHaveCount(0);
	await expect(page.locator('main')).toContainText(/Rp\d/);
	await shot(page, 'sembunyi-anggaran');
	await page.goto('/dana');
	await page.getByRole('button', { name: 'Tampilkan angka' }).tap();
	await expect(page.locator('main')).toContainText(/Rp\d/);
	// Dana yang diarsipkan bisa dikembalikan.
	await page.getByRole('link', { name: 'Ubah Monitor' }).tap();
	await page.locator('footer').getByRole('button', { name: 'Arsipkan' }).tap();
	await sheet.getByRole('button', { name: 'Arsipkan' }).tap();
	await expect(page).toHaveURL('/dana');
	await expect(page.getByText('Monitor')).toHaveCount(0);
	// Kategori yang sudah dipakai diarsipkan, lalu kembali lengkap dengan batasnya.
	await page.goto('/pengaturan/kategori');
	await page.getByRole('button', { name: /^Makan Rp/ }).tap();
	await expect(sheet.getByRole('button', { name: 'Hapus' })).toHaveCount(0);
	await sheet.getByRole('button', { name: 'Arsipkan' }).tap();
	await expect(sheet).toHaveCount(0);
	await expect(page.getByRole('button', { name: /^Makan/ })).toHaveCount(0);
	await page.goto('/pengaturan');
	await page.getByRole('link', { name: /^Arsip 2/ }).tap();
	await expect(page.getByRole('button', { name: 'Hapus Monitor' })).toHaveCount(0);
	for (const scheme of ['light', 'dark'] as const) {
		await page.emulateMedia({ colorScheme: scheme });
		await shot(page, `arsip-${scheme}`);
	}
	await page.getByRole('button', { name: 'Kembalikan Makan' }).tap();
	await page.getByRole('button', { name: 'Kembalikan Monitor' }).tap();
	await expect(page.getByText('Arsipnya kosong.')).toBeVisible();
	await page.goto('/dana');
	await expect(page.getByRole('link', { name: 'Ubah Monitor' })).toBeVisible();
	await page.goto('/pengaturan/kategori');
	await expect(page.getByRole('button', { name: /^Makan Rp/ })).toContainText('Rp200.000/bulan');

	// Layar pendek (Safari dengan bilah alamat) tetap muat tanpa menggulir halaman.
	await page.setViewportSize({ width: 375, height: 620 });
	await page.goto('/');
	expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);
	await expect(category(page, 'Makan')).toBeInViewport();
	await shot(page, '19-catat-pendek');

	const salinan = await page.request.get('/backup.db');
	expect(salinan.headers()['content-disposition']).toMatch(/sakuku-\d{4}-\d{2}-\d{2}\.db/);
	expect((await salinan.body()).subarray(0, 15).toString()).toBe('SQLite format 3');
	const csv = await (await page.request.get('/ekspor.csv')).text();
	expect(csv.trim().split('\r\n').length).toBeGreaterThan(5);
	expect(errors).toEqual([]);
});
