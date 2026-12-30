/** Semua permintaan dari layar. Sesi yang habis langsung diarahkan ke halaman masuk. */
export async function request(url: string, method: string, body?: unknown): Promise<Response> {
	const blob = body instanceof Blob;
	const response = await fetch(url, {
		method,
		headers: body === undefined ? {} : { 'content-type': blob ? body.type : 'application/json' },
		body: body === undefined ? undefined : blob ? body : JSON.stringify(body),
		signal: AbortSignal.timeout(blob ? 45_000 : 15_000)
	});
	if (response.status === 401) location.assign('/login');
	return response;
}

/** Foto yang dipilih di layar Catat, dibaca oleh layar Struk. */
export const photo: { file: File | null } = { file: null };
