import { fail } from '@sveltejs/kit';
import { getDb } from '#lib/server/db/index.js';
import { listArchivedGoals, restoreGoal } from '#lib/server/goals.js';
import { assetTarget, lastUsedAccountId, listAccounts, listGoals } from '#lib/server/transactions.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const db = getDb();
	const accounts = listAccounts(db);
	const goals = listGoals(db);
	return {
		accounts,
		goals,
		archived: listArchivedGoals(db),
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

export const actions: Actions = {
	restore: async ({ request }) => {
		const message = restoreGoal(getDb(), String((await request.formData()).get('id')));
		if (message) return fail(400, { message });
	}
};
