import { redirect } from '@sveltejs/kit';
import { dev } from '$app/env';
import { AI_API_KEY, DATABASE_PATH, INBOX_TOKEN } from '$app/env/private';
import { today } from '#lib/domain/date.js';
import { SESSION_COOKIE } from '#lib/server/auth.js';
import { lastBackup } from '#lib/server/backup.js';
import { getDb } from '#lib/server/db/index.js';
import { activeDevices } from '#lib/server/detections.js';
import { listRecurring } from '#lib/server/recurring.js';
import { listArchived } from '#lib/server/remove.js';
import { listAccounts, listCategories } from '#lib/server/transactions.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const db = getDb();
	const devices = activeDevices(db);
	return {
		android: !!INBOX_TOKEN && devices.has('android'),
		iphone: !!INBOX_TOKEN && devices.has('iphone'),
		receipt: !!AI_API_KEY,
		accounts: listAccounts(db).length,
		categories: listCategories(db, today()).length,
		recurring: listRecurring(db).filter((r) => !r.pausedAt && !r.ended).length,
		archived: listArchived(db).length,
		backup: lastBackup(DATABASE_PATH)
	};
};

export const actions: Actions = {
	logout: ({ cookies }) => {
		cookies.delete(SESSION_COOKIE, { path: '/', secure: !dev });
		redirect(303, '/login');
	}
};
