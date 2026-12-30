import { AI_API_KEY, INBOX_TOKEN } from '$app/env/private';
import { getDb } from '#lib/server/db/index.js';
import { activeDevices } from '#lib/server/detections.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	const devices = activeDevices(getDb());
	return {
		address: `${url.origin}/api/inbox`,
		token: INBOX_TOKEN,
		android: devices.has('android'),
		iphone: devices.has('iphone'),
		receipt: !!AI_API_KEY
	};
};
