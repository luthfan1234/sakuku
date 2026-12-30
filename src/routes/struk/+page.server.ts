import { redirect } from '@sveltejs/kit';
import { AI_API_KEY } from '$app/env/private';
import { today } from '#lib/domain/date.js';
import { getDb } from '#lib/server/db/index.js';
import { lastUsedAccountId, listAccounts, listCategories, listGoals } from '#lib/server/transactions.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	if (!AI_API_KEY) redirect(303, '/');
	const db = getDb();
	return {
		accounts: listAccounts(db),
		categories: listCategories(db, today()).filter((c) => c.kind === 'expense'),
		goals: listGoals(db),
		lastAccountId: lastUsedAccountId(db)
	};
};
