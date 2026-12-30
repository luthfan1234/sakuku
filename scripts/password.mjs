// Menyiapkan rahasia aplikasi: npm run password
// Kalau .env belum ada, langsung dibuatkan. Kalau sudah ada, hasilnya hanya ditampilkan.
import { randomBytes, scryptSync } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';

const rl = createInterface({ input: process.stdin, output: process.stdout });
const password = await rl.question('Kata sandi baru (minimal 12 karakter, akan terlihat di layar): ');
rl.close();

if (password.length < 12) {
	console.error('Terlalu pendek. Pakai minimal 12 karakter.');
	process.exit(1);
}

const salt = randomBytes(16);
const lines = [
	`APP_PASSWORD_HASH=scrypt:${salt.toString('hex')}:${scryptSync(password, salt, 64).toString('hex')}`,
	`SESSION_SECRET=${randomBytes(32).toString('hex')}`,
	`INBOX_TOKEN=${randomBytes(24).toString('hex')}`
];

if (existsSync('.env')) {
	console.log(`\n.env sudah ada, jadi tidak diubah. Salin yang kamu perlukan:\n\n${lines.join('\n')}`);
} else {
	writeFileSync('.env', `${lines.join('\n')}\nDATABASE_PATH=./data/app.db\n# Opsional, kunci SumoPod untuk membaca struk dan ucapan yang rumit\nAI_API_KEY=\n`);
	console.log('\n.env sudah dibuat. Jalankan: npm run dev');
}
