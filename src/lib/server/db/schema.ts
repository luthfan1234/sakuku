import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text, unique, uniqueIndex } from 'drizzle-orm/sqlite-core';

const createdAt = () => text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`);

export const accounts = sqliteTable(
	'accounts',
	{
		id: text('id').primaryKey(),
		name: text('name').notNull().unique(),
		type: text('type', { enum: ['cash', 'bank', 'ewallet', 'investment'] }).notNull(),
		openingBalance: integer('opening_balance').notNull().default(0),
		archivedAt: text('archived_at'),
		createdAt: createdAt()
	},
	() => [check('accounts_type', sql`type IN ('cash','bank','ewallet','investment')`)]
);

export const categories = sqliteTable(
	'categories',
	{
		id: text('id').primaryKey(),
		name: text('name').notNull(),
		kind: text('kind', { enum: ['expense', 'income'] }).notNull(),
		icon: text('icon'),
		// Nama kolomnya dari saat batas hanya per bulan. Sekarang jangkanya ada di budget_period.
		budget: integer('monthly_budget'),
		budgetPeriod: text('budget_period', { enum: ['month', 'week'] }).notNull().default('month'),
		/** Batasnya dibagi jadi jatah per hari. Mati untuk yang dibayar sekaligus, seperti pulsa. */
		perDay: integer('per_day', { mode: 'boolean' }).notNull().default(false),
		archivedAt: text('archived_at'),
		createdAt: createdAt()
	},
	(t) => [
		unique('categories_name_kind').on(t.name, t.kind),
		check('categories_kind', sql`kind IN ('expense','income')`),
		check(
			'categories_budget',
			sql`monthly_budget IS NULL OR (monthly_budget > 0 AND kind = 'expense')`
		),
		check('categories_budget_period', sql`budget_period IN ('month','week')`),
		check('categories_per_day', sql`per_day IN (0,1)`)
	]
);

export const goals = sqliteTable(
	'goals',
	{
		id: text('id').primaryKey(),
		name: text('name').notNull(),
		kind: text('kind', { enum: ['wish', 'emergency', 'assets'] }).notNull().default('wish'),
		// Kosong hanya untuk 'assets', karena targetnya mencakup semua akun.
		accountId: text('account_id').references(() => accounts.id),
		targetAmount: integer('target_amount').notNull(),
		openingAmount: integer('opening_amount').notNull().default(0),
		monthlyAmount: integer('monthly_amount'),
		archivedAt: text('archived_at'),
		createdAt: createdAt()
	},
	(t) => [
		check('goals_kind', sql`kind IN ('wish','emergency','assets')`),
		check('goals_target', sql`target_amount > 0`),
		check('goals_opening', sql`opening_amount >= 0`),
		check('goals_monthly', sql`monthly_amount IS NULL OR monthly_amount > 0`),
		check('goals_account', sql`(kind = 'assets') = (account_id IS NULL)`),
		check('goals_assets_opening', sql`kind <> 'assets' OR opening_amount = 0`),
		uniqueIndex('idx_goals_one_assets').on(t.kind).where(sql`kind = 'assets' AND archived_at IS NULL`)
	]
);

export const recurring = sqliteTable(
	'recurring',
	{
		id: text('id').primaryKey(),
		name: text('name').notNull(),
		type: text('type', { enum: ['expense', 'income', 'transfer'] }).notNull(),
		amount: integer('amount').notNull(),
		accountId: text('account_id').notNull().references(() => accounts.id),
		toAccountId: text('to_account_id').references(() => accounts.id),
		categoryId: text('category_id').references(() => categories.id),
		goalId: text('goal_id').references(() => goals.id),
		frequency: text('frequency', { enum: ['weekly', 'monthly', 'yearly'] }).notNull(),
		// Jangkar tanggal, tidak pernah digeser. next_date selalu dihitung dari sini.
		startDate: text('start_date').notNull(),
		nextDate: text('next_date').notNull(),
		endDate: text('end_date'),
		autoPost: integer('auto_post', { mode: 'boolean' }).notNull().default(false),
		pausedAt: text('paused_at'),
		createdAt: createdAt()
	},
	() => [
		check('recurring_type', sql`type IN ('expense','income','transfer')`),
		check('recurring_amount', sql`amount > 0`),
		check('recurring_frequency', sql`frequency IN ('weekly','monthly','yearly')`),
		check('recurring_auto_post', sql`auto_post IN (0,1)`),
		check(
			'recurring_shape',
			sql`(type = 'transfer' AND to_account_id IS NOT NULL AND to_account_id <> account_id AND category_id IS NULL) OR (type IN ('expense','income') AND to_account_id IS NULL AND category_id IS NOT NULL)`
		),
		check('recurring_goal', sql`goal_id IS NULL OR type IN ('expense','transfer')`)
	]
);

export const transactions = sqliteTable(
	'transactions',
	{
		id: text('id').primaryKey(),
		type: text('type', { enum: ['expense', 'income', 'transfer', 'adjustment'] }).notNull(),
		amount: integer('amount').notNull(),
		occurredOn: text('occurred_on').notNull(),
		accountId: text('account_id').notNull().references(() => accounts.id),
		toAccountId: text('to_account_id').references(() => accounts.id),
		categoryId: text('category_id').references(() => categories.id),
		goalId: text('goal_id').references(() => goals.id),
		note: text('note'),
		recurringId: text('recurring_id').references(() => recurring.id),
		recurringDate: text('recurring_date'),
		createdAt: createdAt(),
		updatedAt: text('updated_at').notNull().default(sql`CURRENT_TIMESTAMP`)
	},
	(t) => [
		check('transactions_type', sql`type IN ('expense','income','transfer','adjustment')`),
		check('transactions_amount', sql`amount > 0 OR (type = 'adjustment' AND amount <> 0)`),
		check(
			'transactions_shape',
			sql`(type = 'transfer' AND to_account_id IS NOT NULL AND to_account_id <> account_id AND category_id IS NULL) OR (type IN ('expense','income') AND to_account_id IS NULL AND category_id IS NOT NULL) OR (type = 'adjustment' AND to_account_id IS NULL AND category_id IS NULL)`
		),
		check('transactions_goal', sql`goal_id IS NULL OR type IN ('expense','transfer')`),
		check('transactions_recurring', sql`(recurring_id IS NULL) = (recurring_date IS NULL)`),
		unique('transactions_recurring_once').on(t.recurringId, t.recurringDate),
		index('idx_tx_date').on(t.occurredOn, t.createdAt),
		index('idx_tx_category').on(t.categoryId, t.occurredOn),
		index('idx_tx_account').on(t.accountId),
		index('idx_tx_to').on(t.toAccountId).where(sql`to_account_id IS NOT NULL`),
		index('idx_tx_goal').on(t.goalId).where(sql`goal_id IS NOT NULL`)
	]
);

// Daftar tunggu notifikasi bank. Isi asli notifikasi tidak disimpan.
export const detections = sqliteTable(
	'detections',
	{
		id: text('id').primaryKey(),
		device: text('device', { enum: ['android', 'iphone'] }).notNull(),
		app: text('app').notNull(),
		type: text('type', { enum: ['expense', 'income'] }).notNull(),
		amount: integer('amount').notNull(),
		merchant: text('merchant'),
		accountId: text('account_id').references(() => accounts.id),
		occurredOn: text('occurred_on').notNull(),
		receivedAt: integer('received_at').notNull(),
		transactionId: text('transaction_id').references(() => transactions.id),
		dismissedAt: text('dismissed_at')
	},
	(t) => [
		check('detections_type', sql`type IN ('expense','income')`),
		check('detections_amount', sql`amount > 0`),
		index('idx_det_received').on(t.receivedAt),
		index('idx_det_tx').on(t.transactionId)
	]
);
