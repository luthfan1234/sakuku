-- Ditulis tangan: drizzle-kit membuat ulang tabelnya, dan itu berisiko untuk baris lain yang merujuk kategori.
ALTER TABLE `categories` ADD `budget_period` text DEFAULT 'month' NOT NULL CONSTRAINT "categories_budget_period" CHECK(budget_period IN ('month','week'));
