-- Ditulis tangan, alasannya sama dengan 0002.
ALTER TABLE `categories` ADD `per_day` integer DEFAULT false NOT NULL CONSTRAINT "categories_per_day" CHECK(per_day IN (0,1));--> statement-breakpoint
-- Kategori yang belanjanya memang harian langsung dinyalakan: makan, kopi, kendaraan, dan yang batasnya mingguan.
UPDATE `categories` SET `per_day` = 1 WHERE kind = 'expense' AND (icon IN ('food','coffee','move','car') OR (budget_period = 'week' AND monthly_budget IS NOT NULL));
