import { today } from '#lib/domain/date.js';
import { getDb } from '#lib/server/db/index.js';
import { searchTransactions, weekSpending } from '#lib/server/transactions.js';
import type { PageServerLoad } from './$types';

const PAGE = 100;

export const load: PageServerLoad = ({ url }) => {
	const db = getDb();
	const t = url.searchParams.get('jenis');
	const type = t === 'expense' || t === 'income' || t === 'transfer' ? t : undefined;
	const query = url.searchParams.get('cari')?.slice(0, 100) ?? '';
	const limit = Math.min(10_000, Math.max(PAGE, Number(url.searchParams.get('jumlah')) || PAGE));
	const rows = searchTransactions(db, { type, query, limit: limit + 1 });
	return {
		type: type ?? ('all' as const),
		query,
		transactions: rows.slice(0, limit),
		more: rows.length > limit ? limit + PAGE : null,
		week: weekSpending(db, today())
	};
};
