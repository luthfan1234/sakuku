import { createHmac, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt) as (p: string, salt: Buffer, len: number) => Promise<Buffer>;

export const SESSION_COOKIE = 'session';
export const SESSION_SECONDS = 90 * 24 * 60 * 60;

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
	const [, salt, hash] = stored.split(':');
	const expected = Buffer.from(hash, 'hex');
	const actual = await scryptAsync(password, Buffer.from(salt, 'hex'), expected.length);
	return timingSafeEqual(actual, expected);
}

// Hash kata sandi ikut ditandatangani, jadi mengganti kata sandi mengakhiri semua sesi.
const sign = (expires: string, secret: string, passwordHash: string) =>
	createHmac('sha256', secret).update(`${expires}.${passwordHash}`).digest('hex');

export function createSession(secret: string, passwordHash: string, now = Date.now()): string {
	const expires = String(now + SESSION_SECONDS * 1000);
	return `${expires}.${sign(expires, secret, passwordHash)}`;
}

export function isValidSession(
	token: string | undefined,
	secret: string,
	passwordHash: string,
	now = Date.now()
): boolean {
	const [expires, signature, rest] = (token ?? '').split('.');
	if (!expires || !signature || rest !== undefined) return false;
	const expected = Buffer.from(sign(expires, secret, passwordHash));
	const actual = Buffer.from(signature);
	return (
		actual.length === expected.length && timingSafeEqual(actual, expected) && Number(expires) > now
	);
}

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const attempts = new Map<string, { count: number; resetAt: number }>();

/** Dicatat sebelum kata sandi diperiksa, supaya permintaan bersamaan tidak bisa melewati batas. */
export function takeAttempt(key: string, now = Date.now()): boolean {
	for (const [k, v] of attempts) if (v.resetAt <= now) attempts.delete(k);
	const entry = attempts.get(key) ?? { count: 0, resetAt: now + WINDOW_MS };
	if (entry.count >= MAX_ATTEMPTS) return false;
	attempts.set(key, { ...entry, count: entry.count + 1 });
	return true;
}

export function clearAttempts(key: string) {
	attempts.delete(key);
}
