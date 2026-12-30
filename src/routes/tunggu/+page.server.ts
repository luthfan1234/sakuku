import { today } from '#lib/domain/date.js';
import { getDb } from '#lib/server/db/index.js';
import { listQueue } from '#lib/server/queue.js';
import { lastUsedAccountId, listAccounts, listCategories, listGoals } from '#lib/server/transactions.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const db = getDb();
	return {
		queue: listQueue(db),
		accounts: listAccounts(db),
		categories: listCategories(db, today()),
		goals: listGoals(db),
		lastAccountId: lastUsedAccountId(db)
	};
};
