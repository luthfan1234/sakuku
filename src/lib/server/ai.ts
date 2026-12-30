import { AI_API_KEY, AI_BASE_URL, AI_MODEL } from '$app/env/private';

type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };

/**
 * Bertanya ke model lewat SumoPod dan meminta jawaban JSON dengan kolom yang ditentukan.
 * null berarti jawabannya kosong atau rusak. Pesan kesalahan tidak boleh memuat isi permintaan.
 */
export async function askAi(system: string, content: string | Part[], properties: Record<string, object>, timeout: number): Promise<unknown> {
	const response = await fetch(`${AI_BASE_URL}/chat/completions`, {
		method: 'POST',
		headers: { 'content-type': 'application/json', authorization: `Bearer ${AI_API_KEY}` },
		body: JSON.stringify({
			model: AI_MODEL,
			max_tokens: 1000,
			messages: [
				{ role: 'system', content: system },
				{ role: 'user', content }
			],
			response_format: {
				type: 'json_schema',
				json_schema: {
					name: 'jawaban',
					strict: true,
					schema: { type: 'object', properties, required: Object.keys(properties), additionalProperties: false }
				}
			}
		}),
		signal: AbortSignal.timeout(timeout)
	});
	if (!response.ok) throw new Error(`AI menjawab ${response.status}`);
	const text = (await response.json()).choices?.[0]?.message?.content;
	try {
		// Sebagian model membungkus JSON dengan ```json.
		return JSON.parse(String(text).replace(/^\s*```(?:json)?|```\s*$/g, ''));
	} catch {
		return null;
	}
}
