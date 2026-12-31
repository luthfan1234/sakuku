import { json, redirect } from '@sveltejs/kit';
import type { Handle, ServerInit } from '@sveltejs/kit/hooks';
import { APP_PASSWORD_HASH, DATABASE_PATH, SESSION_SECRET } from '$app/env/private';
import { SESSION_COOKIE, isValidSession } from '#lib/server/auth.js';
import { backupDaily } from '#lib/server/backup.js';
import { initDb } from '#lib/server/db/index.js';
import { processDue } from '#lib/server/recurring.js';

/** Backup yang gagal tidak boleh mematikan aplikasi. */
function backup() {
	try {
		backupDaily(DATABASE_PATH);
	} catch (e) {
		console.error('Backup gagal:', e instanceof Error ? e.message : 'tidak diketahui');
	}
}

// Migrasi selesai sebelum permintaan pertama dilayani.
export const init: ServerInit = () => {
	// Sebelum migrasi, supaya keadaan sebelum deploy ikut tersimpan jika hari ini belum ada backup.
	backup();
	const db = initDb(DATABASE_PATH);
	processDue(db);
	setInterval(() => {
		backup();
		processDue(db);
	}, 60 * 60 * 1000).unref();
};

const PUBLIC = new Set(['/login', '/healthz', '/api/inbox']);

export const handle: Handle = async ({ event, resolve }) => {
	const loggedIn = isValidSession(
		event.cookies.get(SESSION_COOKIE),
		SESSION_SECRET,
		APP_PASSWORD_HASH
	);

	if (!loggedIn && !PUBLIC.has(event.url.pathname)) {
		if (event.url.pathname.startsWith('/api/'))
			return json({ message: 'Sesi berakhir. Masuk lagi.' }, { status: 401 });
		redirect(303, '/login');
	}
	if (loggedIn && event.url.pathname === '/login') redirect(303, '/');

	const response = await resolve(event);
	response.headers.set('cache-control', 'private, no-store');
	response.headers.set('x-frame-options', 'DENY');
	response.headers.set('x-content-type-options', 'nosniff');
	response.headers.set('referrer-policy', 'same-origin');
	return response;
};
