import { json } from '@sveltejs/kit';
import { AI_API_KEY } from '$app/env/private';
import { today } from '#lib/domain/date.js';
import { getDb } from '#lib/server/db/index.js';
import { readReceipt } from '#lib/server/receipt.js';
import { listCategories } from '#lib/server/transactions.js';
import type { RequestHandler } from './$types';

const MAX_BYTES = 4 * 1024 * 1024;

export const POST: RequestHandler = async ({ request }) => {
	if (!AI_API_KEY) return json({ message: 'Baca struk belum diaktifkan.' }, { status: 404 });
	if (request.headers.get('content-type') !== 'image/jpeg')
		return json({ message: 'Gambar tidak didukung.' }, { status: 415 });
	const image = Buffer.from(await request.arrayBuffer());
	if (image.length === 0 || image.length > MAX_BYTES)
		return json({ message: 'Gambar terlalu besar.' }, { status: 413 });

	const date = today();
	const categories = listCategories(getDb(), date).filter((c) => c.kind === 'expense');
	try {
		const receipt = await readReceipt(image, 'image/jpeg', {
			categories: categories.map((c) => c.name),
			today: date
		});
		if (!receipt)
			return json(
				{ message: 'Total struk tidak terbaca. Foto ulang dengan lebih terang, atau ketik nominalnya.' },
				{ status: 422 }
			);
		return json({ ...receipt, categoryId: categories.find((c) => c.name === receipt.category)?.id ?? null });
	} catch (e) {
		// Hanya status atau jenis kesalahan, tanpa isi struk.
		console.error('Baca struk gagal:', e instanceof Error ? e.message : 'tidak diketahui');
		return json({ message: 'Layanan baca struk sedang bermasalah. Ketik nominalnya dulu.' }, { status: 502 });
	}
};
