<script lang="ts">
	import { request } from '#lib/client/api.js';
	import type { VoiceResult } from '#lib/domain/voice.js';
	import Ikon from './Ikon.svelte';
	import Lembar from './Lembar.svelte';

	let { onresult }: { onresult: (result: VoiceResult) => void } = $props();

	// TypeScript belum punya tipe bawaan untuk pengenal suara di browser.
	type Recognition = {
		lang: string;
		interimResults: boolean;
		onresult: (e: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void;
		onerror: (e: { error: string }) => void;
		onend: () => void;
		start(): void;
		abort(): void;
	};

	let sheet: ReturnType<typeof Lembar>;
	let input = $state<HTMLInputElement>();
	let text = $state('');
	let error = $state('');
	let listening = $state(false);
	let sending = $state(false);
	let canListen = $state(false);
	let recognition: Recognition | null = null;
	// Bertambah setiap lembar dibuka atau ditutup, supaya jawaban yang terlambat diabaikan.
	let session = 0;

	function engine(): (new () => Recognition) | undefined {
		// Di iPhone pengenal suara tidak jalan untuk aplikasi di layar utama. Mikrofon di keyboard selalu ada.
		if (/iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return;
		const w = window as unknown as Record<string, (new () => Recognition) | undefined>;
		return w.SpeechRecognition ?? w.webkitSpeechRecognition;
	}

	export function open() {
		session++;
		text = '';
		error = '';
		sending = false;
		canListen = !!engine();
		sheet.open();
		if (canListen) listen();
		else input?.focus();
	}

	function stop() {
		const old = recognition;
		recognition = null;
		listening = false;
		old?.abort();
	}

	function listen() {
		const Engine = engine();
		if (!Engine) return;
		stop();
		text = '';
		error = '';
		const current = new Engine();
		let done = false;
		current.lang = 'id-ID';
		current.interimResults = true;
		current.onresult = (e) => {
			if (recognition !== current) return;
			const results = Array.from(e.results);
			text = results.map((r) => r[0].transcript).join(' ').trim();
			done = results.every((r) => r.isFinal);
		};
		current.onerror = (e) => {
			if (recognition !== current) return;
			error =
				e.error === 'not-allowed' || e.error === 'service-not-allowed'
					? 'Mikrofon belum diizinkan. Izinkan di pengaturan browser, atau ketik saja.'
					: e.error === 'no-speech'
						? 'Tidak ada suara yang terdengar. Coba lagi, atau ketik saja.'
						: 'Suara tidak bisa dibaca. Coba lagi, atau ketik saja.';
		};
		current.onend = () => {
			if (recognition !== current) return;
			recognition = null;
			listening = false;
			if (done && text) send();
			else if (!error && !text) error = 'Tidak ada suara yang terdengar. Coba lagi, atau ketik saja.';
		};
		recognition = current;
		listening = true;
		try {
			current.start();
		} catch {
			stop();
			error = 'Suara tidak bisa dibaca. Coba lagi, atau ketik saja.';
		}
	}

	async function send(event?: SubmitEvent) {
		event?.preventDefault();
		if (sending || !text.trim()) return;
		stop();
		const mine = session;
		sending = true;
		error = '';
		try {
			const response = await request('/api/voice', 'POST', { text });
			const result = await response.json();
			if (mine !== session) return;
			if (!response.ok) error = result.message ?? 'Belum terbaca. Coba lagi.';
			else {
				sheet.close();
				onresult(result);
			}
		} catch {
			if (mine === session) error = 'Belum terkirim. Periksa koneksi, lalu coba lagi.';
		} finally {
			if (mine === session) sending = false;
		}
	}
</script>

<Lembar
	bind:this={sheet}
	label="Catat dengan suara"
	onclose={() => {
		session++;
		stop();
	}}
>
	<h2 class="title">{listening ? 'Mendengarkan…' : sending ? 'Membaca…' : 'Catat dengan suara'}</h2>
	<p class="sub redup">
		Contoh: “kopi 25 ribu pakai GoPay”.{canListen ? '' : ' Ketuk mikrofon di keyboard, atau ketik saja.'}
	</p>
	<form onsubmit={send}>
		<label class="isian">
			Ucapan
			<input
				bind:this={input}
				bind:value={text}
				oninput={stop}
				maxlength="300"
				autocomplete="off"
				enterkeyhint="done"
			/>
		</label>
		{#if error}<p class="sub tebal salah" role="alert">{error}</p>{/if}
		<div class="aksi">
			{#if canListen}
				<button type="button" class={['mik', { aktif: listening }]} disabled={sending} aria-label={listening ? 'Berhenti mendengarkan' : 'Bicara lagi'} onclick={() => (listening ? stop() : listen())}>
					<Ikon name={listening ? 'x' : 'mic'} />
				</button>
			{/if}
			<button class="tombol" disabled={sending || !text.trim()}>{sending ? 'Membaca…' : 'Catat'}</button>
		</div>
	</form>
</Lembar>

<style>
	form {
		display: grid;
		gap: 12px;
	}
	.salah {
		color: var(--bad);
	}
	.aksi {
		display: flex;
		gap: 10px;
	}
	.aksi .tombol {
		flex: 1;
	}
	.mik {
		flex: none;
		width: 52px;
		height: 52px;
		border-radius: 26px;
		background: var(--kaca-tombol);
		color: var(--blue);
		display: grid;
		place-items: center;
	}
	.mik.aktif {
		background: var(--blue);
		color: var(--bg);
		animation: denyut 1.4s ease-in-out infinite;
	}
	@keyframes denyut {
		50% {
			box-shadow: 0 0 0 8px color-mix(in srgb, var(--blue) 25%, transparent);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.mik.aktif {
			animation: none;
		}
	}
</style>
