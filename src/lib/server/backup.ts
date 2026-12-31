import Database from 'better-sqlite3';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { today } from '#lib/domain/date.js';

// Nama dan jumlahnya sama dengan scripts/backup.mjs, supaya keduanya bisa dipakai bergantian.
const KEEP = 30;
const folderFor = (path: string) => join(dirname(path), 'backups');

function list(folder: string): string[] {
	return existsSync(folder) ? readdirSync(folder).filter((f) => /^app-\d{4}-\d{2}-\d{2}\.db$/.test(f)).sort() : [];
}

/** Salinan utuh yang aman diambil saat aplikasi berjalan, dan sudah diperiksa bisa dibaca. */
function snapshot(source: string, target: string) {
	const partial = `${target}.tmp`;
	mkdirSync(dirname(target), { recursive: true });
	rmSync(partial, { force: true });
	const db = new Database(source, { fileMustExist: true });
	try {
		db.pragma('busy_timeout = 5000');
		db.prepare('VACUUM INTO ?').run(partial);
	} finally {
		db.close();
	}
	const copy = new Database(partial, { readonly: true });
	const check = copy.pragma('integrity_check', { simple: true });
	copy.close();
	if (check !== 'ok') {
		rmSync(partial, { force: true });
		throw new Error('Salinan rusak');
	}
	renameSync(partial, target);
}

/** Membuat backup hari ini jika belum ada, dan membuang yang lebih lama dari 30 salinan terakhir. */
export function backupDaily(path: string, date = today()): boolean {
	const folder = folderFor(path);
	const target = join(folder, `app-${date}.db`);
	if (!existsSync(path) || existsSync(target)) return false;
	snapshot(path, target);
	for (const file of list(folder).slice(0, -KEEP)) rmSync(join(folder, file));
	return true;
}

/** Tanggal backup terakhir, atau null jika belum ada. */
export function lastBackup(path: string): string | null {
	return list(folderFor(path)).at(-1)?.slice(4, 14) ?? null;
}

/** Isi database saat ini, untuk diunduh. */
export function downloadCopy(path: string): Buffer {
	const target = join(folderFor(path), 'unduhan.db');
	snapshot(path, target);
	try {
		return readFileSync(target);
	} finally {
		rmSync(target, { force: true });
	}
}
