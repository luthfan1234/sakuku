// Menjalankan hasil build dengan database kosong. Butuh `npm run build` lebih dulu.
import { rmSync } from 'node:fs';
import { createServer } from 'node:http';

for (const suffix of ['', '-wal', '-shm']) rmSync(`data/e2e.db${suffix}`, { force: true });

// Pengganti SumoPod. Jawaban sungguhan hanya bisa dicoba dengan kunci API asli.
createServer((req, res) => {
	let body = '';
	req.on('data', (chunk) => (body += chunk));
	req.on('end', () => {
		const receipt = body.includes('data:image/jpeg;base64,');
		// Kalimat "gagal" meniru layanan yang sedang bermasalah.
		if (req.url !== '/v1/chat/completions' || req.headers.authorization !== 'Bearer kunci-untuk-tes' || (!receipt && body.includes('gagal'))) {
			res.statusCode = 500;
			return res.end();
		}
		const answer = receipt
			? { total: 86500, merchant: 'Toko Sumber Rejeki', date: '', category: 'Belanja' }
			: { type: 'expense', amount: 45000, date: '', account: 'Dompet Contoh', toAccount: '', category: 'Belanja', note: 'Kado Rani' };
		res.setHeader('content-type', 'application/json');
		res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(answer) } }] }));
	});
}).listen(4174);

await import('../build/index.js');
