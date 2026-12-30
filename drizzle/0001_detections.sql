CREATE TABLE `detections` (
	`id` text PRIMARY KEY NOT NULL,
	`device` text NOT NULL,
	`app` text NOT NULL,
	`type` text NOT NULL,
	`amount` integer NOT NULL,
	`merchant` text,
	`account_id` text,
	`occurred_on` text NOT NULL,
	`received_at` integer NOT NULL,
	`transaction_id` text,
	`dismissed_at` text,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`transaction_id`) REFERENCES `transactions`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "detections_type" CHECK(type IN ('expense','income')),
	CONSTRAINT "detections_amount" CHECK(amount > 0)
);
--> statement-breakpoint
CREATE INDEX `idx_det_received` ON `detections` (`received_at`);--> statement-breakpoint
CREATE INDEX `idx_det_tx` ON `detections` (`transaction_id`);