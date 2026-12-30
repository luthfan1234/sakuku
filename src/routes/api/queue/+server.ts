import { isDate } from '#lib/domain/date.js';
import { isId } from '#lib/domain/transaction.js';
import { getDb } from '#lib/server/db/index.js';
import { dismissDetections } from '#lib/server/detections.js';
import { skipDue } from '#lib/server/recurring.js';
import type { RequestHandler } from './$types';

/** Mengabaikan notifikasi atau melewati jadwal. */
export const DELETE: RequestHandler = async ({ request }) => {
	const body = await request.json().catch(() => null);
	if (Array.isArray(body?.detectionIds)) dismissDetections(getDb(), body.detectionIds.filter(isId).slice(0, 2));
	if (isId(body?.recurring?.id) && isDate(body.recurring.date)) skipDue(getDb(), body.recurring.id, body.recurring.date);
	return new Response(null, { status: 204 });
};
