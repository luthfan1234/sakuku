import { json } from '@sveltejs/kit';
import { cleanNote } from '#lib/domain/transaction.js';
import { getDb } from '#lib/server/db/index.js';
import { deleteTransaction, setNote } from '#lib/server/transactions.js';
import type { RequestHandler } from './$types';

export const DELETE: RequestHandler = ({ params, url }) => {
	// Menghapus yang sudah terhapus dianggap berhasil, supaya aman dicoba ulang.
	deleteTransaction(getDb(), params.id, url.searchParams.has('urungkan'));
	return new Response(null, { status: 204 });
};

export const PATCH: RequestHandler = async ({ params, request }) => {
	const body = await request.json().catch(() => null);
	if (!setNote(getDb(), params.id, cleanNote(body?.note)))
		return json({ message: 'Transaksi tidak ditemukan.' }, { status: 404 });
	return new Response(null, { status: 204 });
};
