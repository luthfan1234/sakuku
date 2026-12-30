import { fail, redirect } from '@sveltejs/kit';
import { today } from '#lib/domain/date.js';
import { getDb } from '#lib/server/db/index.js';
import { createGoal, isGoalKind } from '#lib/server/goals.js';
import { assetTarget, listAccounts } from '#lib/server/transactions.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	const db = getDb();
	const accounts = listAccounts(db);
	if (accounts.length === 0) redirect(303, '/pengaturan/akun');
	const kind = url.searchParams.get('jenis');
	return { accounts, assets: assetTarget(db), kind: isGoalKind(kind) ? kind : ('wish' as const), today: today() };
};

export const actions: Actions = {
	default: async ({ request }) => {
		const message = createGoal(getDb(), await request.formData());
		if (message) return fail(400, { message });
		redirect(303, '/dana');
	}
};
