<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { photo, request } from '#lib/client/api.js';
	import { newId } from '#lib/client/id.js';
	import { shrinkPhoto } from '#lib/client/image.js';
	import Chip from '#lib/components/Chip.svelte';
	import HeroAngka from '#lib/components/HeroAngka.svelte';
	import KartuMelayang from '#lib/components/KartuMelayang.svelte';
	import Layar from '#lib/components/Layar.svelte';
	import Nominal from '#lib/components/Nominal.svelte';
	import PembelianBesar from '#lib/components/PembelianBesar.svelte';
	import Tanggal from '#lib/components/Tanggal.svelte';
	import { formatDateInline, today } from '#lib/domain/date.js';
	import { BIG_PURCHASE, formatRupiah } from '#lib/domain/money.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let step = $state<'pick' | 'reading' | 'review'>('pick');
	let preview = $state('');
	let error = $state('');
	let busy = $state(false);
	let id = $state(newId());
	let amount = $state<number | null>(null);
	let note = $state('');
	let date = $state(today());
	let categoryId = $state('');
	let account = $state<string | null>(null);
	let guard = $state<ReturnType<typeof PembelianBesar>>();

	const accountId = $derived(account ?? data.lastAccountId ?? data.accounts[0]?.id ?? '');
	const category = $derived(data.categories.find((c) => c.id === categoryId));

	onMount(() => {
		start();
		return () => URL.revokeObjectURL(preview);
	});

	async function start() {
		let file: Blob | null = photo.file;
		photo.file = null;
		if (!file && new URLSearchParams(location.search).has('dibagikan')) {
			// Gambar dari menu Bagikan di Android, dititipkan oleh service worker.
			const cache = await caches.open('bagikan');
			const saved = await cache.match('/bagikan');
			file = saved ? await saved.blob() : null;
			await cache.delete('/bagikan');
		}
		if (file) read(file);
	}

	async function read(file: Blob) {
		step = 'reading';
		error = '';
		URL.revokeObjectURL(preview);
		try {
			const small = await shrinkPhoto(file);
			preview = URL.createObjectURL(small);
			const response = await request('/api/receipt', 'POST', small);
			const result = await response.json();
			if (!response.ok) throw new Error(result.message);
			amount = result.amount;
			note = result.merchant ?? '';
			date = result.date ?? today();
			categoryId = result.categoryId ?? '';
			id = newId();
			step = 'review';
		} catch (e) {
			error = e instanceof Error && e.message && !(e instanceof TypeError) && !(e instanceof DOMException) ? e.message : 'Struk belum terbaca. Periksa koneksi, lalu coba lagi.';
			step = 'pick';
		}
	}

	function save() {
		if (!amount || !category) return;
		if (amount >= BIG_PURCHASE) guard?.ask(amount, category.name);
		else send(null);
	}

	async function send(goalId: string | null) {
		if (busy) return;
		busy = true;
		error = '';
		try {
			const response = await request('/api/transactions', 'POST', {
				id, type: 'expense', amount, occurredOn: date, accountId, toAccountId: null, categoryId, goalId, note
			});
			if (!response.ok) {
				error = (await response.json()).message ?? 'Belum tersimpan. Coba lagi.';
				return;
			}
			await goto('/');
		} catch {
			error = 'Belum tersimpan. Periksa koneksi, lalu coba lagi.';
		} finally {
			busy = false;
		}
	}
</script>

{#snippet pilih(text: string, utama: boolean)}
	<label class={utama ? 'tombol' : 'tombol-teks ulang'}>
		{text}
		<input
			class="sr"
			type="file"
			accept="image/*"
			onchange={(e) => {
				const file = e.currentTarget.files?.[0];
				if (file) read(file);
			}}
		/>
	</label>
{/snippet}

{#snippet kaki()}
	{#if step === 'review'}
		{#if error}<p class="salah sub tebal" role="alert">{error}</p>{/if}
		<button class="tombol" disabled={busy || !amount || !category} onclick={save}>
			{category ? `Simpan ke ${category.name}` : 'Pilih kategori'}
		</button>
		{@render pilih('Foto ulang', false)}
	{:else if step === 'pick'}
		{@render pilih('Foto atau pilih struk', true)}
		<a class="tombol-teks ulang" href="/">Ketik manual saja</a>
	{/if}
{/snippet}

<Layar title="Struk" back="/" footer={step === 'reading' ? undefined : kaki}>
	{#if step === 'review'}
		<HeroAngka label="Total di struk" value={formatRupiah(amount ?? 0)} note={`${note || 'Tanpa nama toko'}, ${formatDateInline(date)}`} />
		<div class="gambar"><KartuMelayang miring={-3}><img src={preview} alt="Struk yang difoto" /></KartuMelayang></div>
		<h2 class="title">Masuk kategori apa?</h2>
		<Chip terang label="Kategori" items={data.categories.map((c) => ({ value: c.id, label: c.name }))} bind:value={categoryId} />
		<div class="rincian isian-grup">
			<label class="isian">Total<Nominal bind:value={amount} /></label>
			<label class="isian">Catatan<input bind:value={note} maxlength="200" placeholder="Nama toko" /></label>
			<Tanggal label="Tanggal" bind:value={date} max={today()} />
			<label class="isian">
				Akun
				<select bind:value={() => accountId, (v) => (account = v)}>
					{#each data.accounts as a (a.id)}<option value={a.id}>{a.name}</option>{/each}
				</select>
			</label>
		</div>
	{:else if step === 'reading'}
		<div class="gambar baca" role="status">
			{#if preview}<KartuMelayang miring={-3}><img src={preview} alt="" /></KartuMelayang>{/if}
			<p class="title">Membaca struk…</p>
		</div>
	{:else}
		<div class="petunjuk">
			<h2 class="headline">Foto struk atau bukti transfer</h2>
			<p>Pastikan totalnya terlihat dan struknya rata.</p>
		</div>
		{#if error}<p class="kartu salah tebal" role="alert">{error}</p>{/if}
	{/if}
</Layar>
<PembelianBesar bind:this={guard} goals={data.goals} onpick={send} />

<style>
	.gambar {
		align-self: center;
		margin: 28px 0;
	}
	img {
		display: block;
		max-width: 220px;
		max-height: 230px;
		border-radius: 8px;
	}
	.baca {
		text-align: center;
	}
	.baca .title {
		margin-top: 28px;
	}
	h2.title {
		margin: 8px 0 12px;
	}
	.rincian {
		margin-top: 16px;
	}
	.petunjuk {
		margin: 32px 0 28px;
		color: #fff;
	}
	.petunjuk p {
		max-width: 280px;
		margin-top: 8px;
	}
	label {
		cursor: pointer;
	}
	label:has(:focus-visible) {
		outline: 2px solid #fff;
		outline-offset: 2px;
	}
	.isian:has(:focus-visible) {
		outline: 0;
	}
	.ulang {
		display: flex;
		align-items: center;
		justify-content: center;
		text-decoration: none;
	}
</style>
