// Salinan harian yang aman diambil saat aplikasi berjalan. Disimpan 30 hari di /backups
// di sebelah database; Volume Backups di Dokploy yang membawanya ke luar VPS.
import Database from 'better-sqlite3';
import { mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';

const KEEP = 30;
const source = process.env.DATABASE_PATH || './data/app.db';
const folder = join(dirname(source), 'backups');
mkdirSync(folder, { recursive: true });

const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
const target = join(folder, `app-${day}.db`);
const partial = `${target}.tmp`;

rmSync(partial, { force: true });
const db = new Database(source, { fileMustExist: true });
db.prepare('VACUUM INTO ?').run(partial);
db.close();

const copy = new Database(partial, { readonly: true });
const check = copy.pragma('integrity_check', { simple: true });
copy.close();
if (check !== 'ok') throw new Error(`Backup rusak: ${check}`);
renameSync(partial, target);

const old = readdirSync(folder)
	.filter((f) => /^app-\d{4}-\d{2}-\d{2}\.db$/.test(f))
	.sort()
	.slice(0, -KEEP);
for (const file of old) rmSync(join(folder, file));
console.log(`Backup tersimpan: ${target}`);
