import { getDb } from '#lib/server/db/index.js';
import { assetTarget, lastUsedAccountId, listAccounts, listGoals } from '#lib/server/transactions.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const db = getDb();
	const accounts = listAccounts(db);
	const goals = listGoals(db);
	return {
		accounts,
		goals,
		assets: assetTarget(db),
		lastAccountId: lastUsedAccountId(db),
		// Akun yang saldonya lebih kecil dari jumlah dana di dalamnya.
		short: accounts
			.map((a) => ({
				name: a.name,
				by: goals.filter((g) => g.accountId === a.id).reduce((sum, g) => sum + Math.max(0, g.balance), 0) - a.balance
			}))
			.filter((a) => a.by > 0)
	};
};
