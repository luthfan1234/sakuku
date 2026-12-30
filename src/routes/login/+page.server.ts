import { fail, redirect } from '@sveltejs/kit';
import { dev } from '$app/env';
import { APP_PASSWORD_HASH, SESSION_SECRET } from '$app/env/private';
import {
	SESSION_COOKIE,
	SESSION_SECONDS,
	clearAttempts,
	createSession,
	takeAttempt,
	verifyPassword
} from '#lib/server/auth.js';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request, cookies, getClientAddress }) => {
		const password = String((await request.formData()).get('password') ?? '').slice(0, 1000);
		const address = getClientAddress();

		if (!takeAttempt(address))
			return fail(429, { message: 'Terlalu banyak percobaan. Coba lagi dalam 15 menit.' });
		if (!(await verifyPassword(password, APP_PASSWORD_HASH)))
			return fail(400, { message: 'Kata sandi salah.' });

		clearAttempts(address);
		cookies.set(SESSION_COOKIE, createSession(SESSION_SECRET, APP_PASSWORD_HASH), {
			path: '/',
			httpOnly: true,
			secure: !dev,
			sameSite: 'lax',
			maxAge: SESSION_SECONDS
		});
		redirect(303, '/');
	}
};
