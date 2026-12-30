import { fail } from '@sveltejs/kit';
import { getDb } from '#lib/server/db/index.js';
import { isKind, listArchived, removeUnused, restore } from '#lib/server/remove.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({ archived: listArchived(getDb()) });

const change = async (request: Request, action: typeof restore) => {
	const form = await request.formData();
	const kind = form.get('kind');
	if (!isKind(kind)) return fail(400, { message: 'Data tidak ditemukan.' });
	const message = action(getDb(), kind, String(form.get('id')));
	if (message) return fail(400, { message });
};

export const actions: Actions = {
	restore: ({ request }) => change(request, restore),
	delete: ({ request }) => change(request, removeUnused)
};
