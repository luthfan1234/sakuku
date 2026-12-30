import { json } from '@sveltejs/kit';
import { createHash, timingSafeEqual } from 'node:crypto';
import { INBOX_TOKEN } from '$app/env/private';
import { readNotificationBody } from '#lib/domain/notification.js';
import { getDb } from '#lib/server/db/index.js';
import { receiveNotification } from '#lib/server/detections.js';
import type { RequestHandler } from './$types';

const digest = (s: string) => createHash('sha256').update(s).digest();

/** Dipanggil Pintasan dan MacroDroid. Token ini hanya bisa menambah daftar tunggu, tidak bisa membaca data. */
export const POST: RequestHandler = async ({ request }) => {
	if (!INBOX_TOKEN) return json({ message: 'Fitur ini belum diaktifkan.' }, { status: 404 });
	const sent = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
	if (!timingSafeEqual(digest(sent), digest(INBOX_TOKEN)))
		return json({ message: 'Token salah.' }, { status: 401 });

	const notification = readNotificationBody((await request.text()).slice(0, 5000));
	if (!notification)
		return json({ message: 'Kolom app dan body harus berisi variabel notifikasi.' }, { status: 400 });

	const status = receiveNotification(getDb(), notification);
	return json({ status }, { status: status === 'full' ? 429 : 200 });
};
