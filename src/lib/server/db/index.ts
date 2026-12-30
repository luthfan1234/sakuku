import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import * as schema from './schema.js';

export function openDb(path: string) {
	if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
	const client = new Database(path);
	client.pragma('journal_mode = WAL');
	client.pragma('busy_timeout = 5000');
	const db = drizzle(client, { schema });
	migrate(db, { migrationsFolder: 'drizzle' });
	client.pragma('foreign_keys = ON');
	return db;
}

export type Db = ReturnType<typeof openDb>;

let instance: Db | undefined;

/** Dibuka sekali saat server mulai, lihat hooks.server.ts. */
export function initDb(path: string) {
	instance ??= openDb(path);
	return instance;
}

export function getDb(): Db {
	if (!instance) throw new Error('Database belum dibuka');
	return instance;
}
