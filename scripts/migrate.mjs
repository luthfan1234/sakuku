// Menjalankan migrasi tanpa menyalakan server. Server juga menjalankannya sendiri saat mulai.
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const path = process.env.DATABASE_PATH || './data/app.db';
mkdirSync(dirname(path), { recursive: true });
const client = new Database(path);
migrate(drizzle(client), { migrationsFolder: 'drizzle' });
client.close();
console.log(`Migrasi selesai: ${path}`);
