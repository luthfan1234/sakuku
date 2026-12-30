import { formatShortMonth, isDate, today } from '#lib/domain/date.js';
import { monthStart } from '#lib/domain/summary.js';
import { getDb } from '#lib/server/db/index.js';
import { assetTarget, balanceHistory, listAccounts, listGoals, monthSummary } from '#lib/server/transactions.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	const db = getDb();
	const date = today();
	const asked = `${url.searchParams.get('bulan')}-01`;
	const month = isDate(asked) && asked <= date ? asked : monthStart(date);
	const accounts = listAccounts(db);
	return {
		today: date,
		month,
		previous: monthStart(month, -1).slice(0, 7),
		next: month < monthStart(date) ? monthStart(month, 1).slice(0, 7) : null,
		summary: monthSummary(db, month),
		accounts,
		total: accounts.reduce((sum, a) => sum + a.balance, 0),
		history: balanceHistory(db, date).map((p) => ({ label: formatShortMonth(p.month), total: p.total })),
		assets: assetTarget(db),
		wishes: listGoals(db).filter((g) => g.kind === 'wish').reduce((sum, g) => sum + Math.max(0, g.balance), 0)
	};
};
