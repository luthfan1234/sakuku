/// <reference lib="webworker" />
import { version } from '$app/env';
import { assets, immutable } from '$app/manifest';

const sw = self as unknown as ServiceWorkerGlobalScope;
const CACHE = `aset-${version}`;

// Hanya aset statis yang disimpan. Halaman dan data keuangan selalu diambil dari server.
const files = new Set([...immutable, ...assets].map((a) => new URL(a.path, sw.location.origin).pathname));

sw.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(CACHE)
			.then((cache) => cache.addAll([...files]))
			.then(() => sw.skipWaiting())
	);
});

sw.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) => Promise.all(keys.filter((k) => k.startsWith('aset-') && k !== CACHE).map((k) => caches.delete(k))))
			.then(() => sw.clients.claim())
	);
});

sw.addEventListener('fetch', (event) => {
	const url = new URL(event.request.url);
	if (url.origin !== sw.location.origin) return;

	// Menu Bagikan di Android mengirim gambar ke sini. Gambarnya dititipkan sebentar untuk layar Struk.
	if (event.request.method === 'POST' && url.pathname === '/bagikan') {
		event.respondWith(
			(async () => {
				const image = (await event.request.formData()).get('gambar');
				if (image instanceof File) {
					const cache = await caches.open('bagikan');
					await cache.put('/bagikan', new Response(image));
				}
				return Response.redirect('/struk?dibagikan', 303);
			})()
		);
		return;
	}

	if (event.request.method === 'GET' && files.has(url.pathname)) {
		event.respondWith(caches.match(event.request).then((hit) => hit ?? fetch(event.request)));
	}
});
