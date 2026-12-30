import { error, fail, redirect } from '@sveltejs/kit';
import { today } from '#lib/domain/date.js';
import { parseRupiah } from '#lib/domain/money.js';
import { parseTransaction } from '#lib/domain/transaction.js';
import { getDb } from '#lib/server/db/index.js';
import { deleteTransaction, getTransaction, listAccounts, listCategories, listGoals, updateTransaction } from '#lib/server/transactions.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params }) => {
	const db = getDb();
	const transaction = getTransaction(db, params.id);
	if (!transaction) error(404, 'Transaksi tidak ditemukan');
	return { transaction, accounts: listAccounts(db), categories: listCategories(db, today()), goals: listGoals(db) };
};

export const actions: Actions = {
	save: async ({ params, request }) => {
		const db = getDb();
		const old = getTransaction(db, params.id);
		if (!old) error(404, 'Transaksi tidak ditemukan');
		const form = Object.fromEntries(await request.formData());
		const parsed = parseTransaction({
			...form,
			id: params.id,
			type: old.type,
			amount: parseRupiah(String(form.amount ?? '')) ?? 0,
			goalId: form.goalId || null
		});
		if (!parsed.ok) return fail(400, { message: parsed.message });
		const message = updateTransaction(db, parsed.value);
		if (message) return fail(400, { message });
		redirect(303, '/transaksi');
	},
	delete: ({ params }) => {
		deleteTransaction(getDb(), params.id);
		redirect(303, '/transaksi');
	}
};
