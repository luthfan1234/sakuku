import { sql } from 'drizzle-orm';
import { getDb } from '#lib/server/db/index.js';

export const GET = () => {
	getDb().get(sql`SELECT count(*) FROM accounts`);
	return new Response('ok');
};
