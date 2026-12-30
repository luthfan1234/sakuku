export type Entry = {
	type: 'expense' | 'income' | 'transfer' | 'adjustment';
	amount: number;
	accountId: string;
	toAccountId: string | null;
	goalId: string | null;
};

export function accountBalance(
	account: { id: string; openingBalance: number },
	entries: Entry[]
): number {
	let balance = account.openingBalance;
	for (const e of entries) {
		if (e.toAccountId === account.id) balance += e.amount;
		if (e.accountId === account.id) {
			balance += e.type === 'income' || e.type === 'adjustment' ? e.amount : -e.amount;
		}
	}
	return balance;
}

export function goalBalance(
	goal: { id: string; accountId: string | null; openingAmount: number },
	entries: Entry[]
): number {
	let balance = goal.openingAmount;
	for (const e of entries) {
		if (e.goalId !== goal.id) continue;
		const isDeposit = e.type === 'transfer' && e.toAccountId === goal.accountId;
		balance += isDeposit ? e.amount : -e.amount;
	}
	return balance;
}

/**
 * Aset yang dihitung untuk target: semua saldo dikurangi dana keinginan.
 * Dana yang minus dianggap 0. Kalau tidak, belanja melebihi dana tidak akan
 * terlihat menurunkan aset.
 */
export function assetsTowardTarget(accountBalances: number[], wishBalances: number[]): number {
	const total = accountBalances.reduce((a, b) => a + b, 0);
	return total - wishBalances.reduce((a, b) => a + Math.max(0, b), 0);
}

/** Jumlah bulan sampai target tercapai, atau null jika tidak ada setoran. */
export function monthsToTarget(target: number, saved: number, monthly: number | null): number | null {
	if (saved >= target) return 0;
	return monthly ? Math.ceil((target - saved) / monthly) : null;
}
