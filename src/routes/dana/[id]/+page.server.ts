import { error, fail, redirect } from '@sveltejs/kit';
import { getDb } from '#lib/server/db/index.js';
import { archiveGoal, updateGoal } from '#lib/server/goals.js';
import { removeUnused, usedIds } from '#lib/server/remove.js';
import { assetTarget, listAccounts, listGoals } from '#lib/server/transactions.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params }) => {
	const db = getDb();
	const goal = listGoals(db).find((g) => g.id === params.id);
	const used = usedIds(db, 'goal').includes(params.id);
	if (goal) return { used, goal: { ...goal, account: listAccounts(db).find((a) => a.id === goal.accountId)?.name ?? null } };
	const assets = assetTarget(db);
	if (assets?.id !== params.id) error(404, 'Dana tidak ditemukan');
	return { used, goal: { ...assets, kind: 'assets' as const, balance: assets.saved, account: null } };
};

export const actions: Actions = {
	save: async ({ params, request }) => {
		const message = updateGoal(getDb(), params.id, await request.formData());
		if (message) return fail(400, { message });
		redirect(303, '/dana');
	},
	delete: ({ params }) => {
		const message = removeUnused(getDb(), 'goal', params.id);
		if (message) return fail(400, { message });
		redirect(303, '/dana');
	},
	archive: ({ params }) => {
		archiveGoal(getDb(), params.id);
		redirect(303, '/dana');
	}
};
