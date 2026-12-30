import { json } from '@sveltejs/kit';
import { parseLinks, parseTransaction } from '#lib/domain/transaction.js';
import { getDb } from '#lib/server/db/index.js';
import { saveTransaction } from '#lib/server/transactions.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request }) => {
	const body = await request.json().catch(() => null);
	const parsed = parseTransaction(body);
	if (!parsed.ok) return json({ message: parsed.message }, { status: 400 });

	const result = saveTransaction(getDb(), parsed.value, parseLinks(body));
	if (result.status === 'saved') return json({ remaining: result.remaining });
	return json({ message: result.message }, { status: result.status === 'conflict' ? 409 : 400 });
};
