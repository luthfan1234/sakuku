import { addDays, today } from '#lib/domain/date.js';
import { budgetRange } from '#lib/domain/summary.js';
import { getDb } from '#lib/server/db/index.js';
import { listCategories } from '#lib/server/transactions.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const date = today();
	const expense = listCategories(getDb(), date).filter((c) => c.kind === 'expense');
	const budgets = expense
		.filter((c) => c.budget != null)
		.map((c) => ({ ...c, budget: c.budget!, until: addDays(budgetRange(date, c.period).end, -1) }))
		.sort((a, b) => b.spent / b.budget - a.spent / a.budget);
	return {
		budgets,
		spentToday: budgets.reduce((a, c) => a + c.spentToday, 0),
		daily: budgets.reduce((a, c) => a + c.daily, 0),
		free: expense.filter((c) => c.budget == null && c.spent > 0)
	};
};
