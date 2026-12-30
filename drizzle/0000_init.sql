CREATE TABLE `accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`opening_balance` integer DEFAULT 0 NOT NULL,
	`archived_at` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "accounts_type" CHECK(type IN ('cash','bank','ewallet','investment'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_name_unique` ON `accounts` (`name`);--> statement-breakpoint
CREATE TABLE `categories` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`icon` text,
	`monthly_budget` integer,
	`archived_at` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "categories_kind" CHECK(kind IN ('expense','income')),
	CONSTRAINT "categories_budget" CHECK(monthly_budget IS NULL OR (monthly_budget > 0 AND kind = 'expense'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `categories_name_kind` ON `categories` (`name`,`kind`);--> statement-breakpoint
CREATE TABLE `goals` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`kind` text DEFAULT 'wish' NOT NULL,
	`account_id` text,
	`target_amount` integer NOT NULL,
	`opening_amount` integer DEFAULT 0 NOT NULL,
	`monthly_amount` integer,
	`archived_at` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "goals_kind" CHECK(kind IN ('wish','emergency','assets')),
	CONSTRAINT "goals_target" CHECK(target_amount > 0),
	CONSTRAINT "goals_opening" CHECK(opening_amount >= 0),
	CONSTRAINT "goals_monthly" CHECK(monthly_amount IS NULL OR monthly_amount > 0),
	CONSTRAINT "goals_account" CHECK((kind = 'assets') = (account_id IS NULL)),
	CONSTRAINT "goals_assets_opening" CHECK(kind <> 'assets' OR opening_amount = 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_goals_one_assets` ON `goals` (`kind`) WHERE kind = 'assets' AND archived_at IS NULL;--> statement-breakpoint
CREATE TABLE `recurring` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`amount` integer NOT NULL,
	`account_id` text NOT NULL,
	`to_account_id` text,
	`category_id` text,
	`goal_id` text,
	`frequency` text NOT NULL,
	`start_date` text NOT NULL,
	`next_date` text NOT NULL,
	`end_date` text,
	`auto_post` integer DEFAULT false NOT NULL,
	`paused_at` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`to_account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`goal_id`) REFERENCES `goals`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "recurring_type" CHECK(type IN ('expense','income','transfer')),
	CONSTRAINT "recurring_amount" CHECK(amount > 0),
	CONSTRAINT "recurring_frequency" CHECK(frequency IN ('weekly','monthly','yearly')),
	CONSTRAINT "recurring_auto_post" CHECK(auto_post IN (0,1)),
	CONSTRAINT "recurring_shape" CHECK((type = 'transfer' AND to_account_id IS NOT NULL AND to_account_id <> account_id AND category_id IS NULL) OR (type IN ('expense','income') AND to_account_id IS NULL AND category_id IS NOT NULL)),
	CONSTRAINT "recurring_goal" CHECK(goal_id IS NULL OR type IN ('expense','transfer'))
);
--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`amount` integer NOT NULL,
	`occurred_on` text NOT NULL,
	`account_id` text NOT NULL,
	`to_account_id` text,
	`category_id` text,
	`goal_id` text,
	`note` text,
	`recurring_id` text,
	`recurring_date` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`to_account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`goal_id`) REFERENCES `goals`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`recurring_id`) REFERENCES `recurring`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "transactions_type" CHECK(type IN ('expense','income','transfer','adjustment')),
	CONSTRAINT "transactions_amount" CHECK(amount > 0 OR (type = 'adjustment' AND amount <> 0)),
	CONSTRAINT "transactions_shape" CHECK((type = 'transfer' AND to_account_id IS NOT NULL AND to_account_id <> account_id AND category_id IS NULL) OR (type IN ('expense','income') AND to_account_id IS NULL AND category_id IS NOT NULL) OR (type = 'adjustment' AND to_account_id IS NULL AND category_id IS NULL)),
	CONSTRAINT "transactions_goal" CHECK(goal_id IS NULL OR type IN ('expense','transfer')),
	CONSTRAINT "transactions_recurring" CHECK((recurring_id IS NULL) = (recurring_date IS NULL))
);
--> statement-breakpoint
CREATE INDEX `idx_tx_date` ON `transactions` (`occurred_on`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_tx_category` ON `transactions` (`category_id`,`occurred_on`);--> statement-breakpoint
CREATE INDEX `idx_tx_account` ON `transactions` (`account_id`);--> statement-breakpoint
CREATE INDEX `idx_tx_to` ON `transactions` (`to_account_id`) WHERE to_account_id IS NOT NULL;--> statement-breakpoint
CREATE INDEX `idx_tx_goal` ON `transactions` (`goal_id`) WHERE goal_id IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `transactions_recurring_once` ON `transactions` (`recurring_id`,`recurring_date`);