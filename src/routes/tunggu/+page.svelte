<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import { request } from '#lib/client/api.js';
	import { newId } from '#lib/client/id.js';
	import Chip from '#lib/components/Chip.svelte';
	import HeroAngka from '#lib/components/HeroAngka.svelte';
	import KartuMelayang from '#lib/components/KartuMelayang.svelte';
	import Layar from '#lib/components/Layar.svelte';
	import Nominal from '#lib/components/Nominal.svelte';
	import PembelianBesar from '#lib/components/PembelianBesar.svelte';
	import { BIG_PURCHASE, formatRupiah } from '#lib/domain/money.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const item = $derived(data.queue[0]);
	// Pilihan pengguna untuk item yang sedang tampil. Kembali ke bawaan saat itemnya berganti.
	let edit = $state<{ key: string; amount?: number | null; category?: string; account?: string; to?: string; split?: boolean }>({ key: '' });
	const mine = $derived(edit.key === item?.key ? edit : { key: '' } as typeof edit);
	const set = (change: Partial<typeof edit>) => (edit = { ...mine, ...change, key: item.key });

	const type = $derived(item?.type === 'transfer' && mine.split ? 'expense' : item?.type);
	const amount = $derived(mine.amount === undefined ? (item?.amount ?? 0) : (mine.amount ?? 0));
	const categories = $derived(data.categories.filter((c) => c.kind === type));
	const categoryId = $derived(mine.category ?? item?.categoryId ?? categories[0]?.id ?? '');
	const category = $derived(categories.find((c) => c.id === categoryId));
	const accountId = $derived(mine.account ?? item?.accountId ?? data.lastAccountId ?? data.accounts[0]?.id ?? '');
	const others = $derived(data.accounts.filter((a) => a.id !== accountId));
	const toId = $derived(others.find((a) => a.id === (mine.to ?? item?.toAccountId))?.id ?? others[0]?.id ?? '');

	let id = $state(newId());
	let busy = $state(false);
	let error = $state('');
	let guard = $state<ReturnType<typeof PembelianBesar>>();

	function save() {
		if (type === 'expense' && amount >= BIG_PURCHASE && !item.goalId && category) guard?.ask(amount, category.name);
		else send(item.goalId);
	}

	async function send(goalId: string | null) {
		if (busy) return;
		busy = true;
		error = '';
		try {
			const response = await request('/api/transactions', 'POST', {
				id,
				type,
				amount,
				occurredOn: item.occurredOn,
				accountId,
				toAccountId: type === 'transfer' ? toId : null,
				categoryId: type === 'transfer' ? null : categoryId,
				goalId,
				note: item.note,
				// Dua notifikasi yang ternyata bukan transfer dicatat satu per satu.
				detectionIds: mine.split ? item.detectionIds.slice(0, 1) : item.detectionIds,
				recurring: item.recurring
			});
			if (!response.ok) {
				error = (await response.json()).message ?? 'Belum tersimpan. Coba lagi.';
				if (response.status !== 409) return;
			}
			id = newId();
			await refreshAll();
		} catch {
			error = 'Belum tersimpan. Periksa koneksi, lalu coba lagi.';
		} finally {
			busy = false;
		}
	}

	async function skip() {
		if (busy) return;
		busy = true;
		error = '';
		try {
			await request('/api/queue', 'DELETE', { detectionIds: item.detectionIds, recurring: item.recurring });
			await refreshAll();
		} catch {
			error = 'Belum berhasil. Periksa koneksi, lalu coba lagi.';
		} finally {
			busy = false;
		}
	}
</script>

{#snippet kaki()}
	{#if item}
		{#if error}<p class="salah sub tebal" role="alert">{error}</p>{/if}
		<button class="tombol" disabled={busy || amount === 0 || (type !== 'transfer' && !category)} onclick={save}>
			{type === 'transfer' ? 'Simpan sebagai transfer' : category ? `Simpan ke ${category.name}` : 'Pilih kategori'}
		</button>
		<button class="tombol-teks" disabled={busy} onclick={skip}>{item.recurring ? 'Lewati kali ini' : 'Abaikan'}</button>
	{:else}
		<a class="tombol" href="/">Kembali mencatat</a>
	{/if}
{/snippet}

<Layar title={item ? `${data.queue.length} menunggu` : 'Daftar tunggu'} back="/" footer={kaki}>
	{#if item}
		<HeroAngka label={type === 'income' ? 'Uang masuk' : type === 'transfer' ? 'Pindah uang' : 'Uang keluar'} value={formatRupiah(amount)} />
		<div class="kartu-wadah">
			<KartuMelayang miring={-2.5}>
				<div class="sub redup asal"><span>{item.from}</span><span>{item.when}</span></div>
				<p class="title">{item.title}</p>
				{#if item.hint}<p class="sub">{item.hint}</p>{/if}
			</KartuMelayang>
		</div>

		{#if item.type === 'transfer' && item.detectionIds.length === 2}
			<h2 class="title">Pindah uang sendiri?</h2>
			<Chip
				terang
				label="Jenis"
				items={[{ value: 'ya', label: 'Ya, transfer' }, { value: 'bukan', label: 'Bukan, catat terpisah' }]}
				value={mine.split ? 'bukan' : 'ya'}
				onpick={(v) => set({ split: v === 'bukan', category: undefined })}
			/>
		{/if}
		{#if type !== 'transfer'}
			<h2 class="title">{type === 'income' ? 'Uang masuk dari apa?' : 'Masuk kategori apa?'}</h2>
			{#if categories.length}
				<Chip terang label="Kategori" items={categories.map((c) => ({ value: c.id, label: c.name }))} value={categoryId} onpick={(v) => set({ category: v })} />
			{:else}
				<p>Belum ada kategori. <a href="/pengaturan/kategori">Tambah kategori</a></p>
			{/if}
		{/if}

		<div class="rincian isian-grup">
			{#if item.recurring}
				<label class="isian">Nominal<Nominal bind:value={() => amount, (v) => set({ amount: v })} /></label>
			{/if}
			<label class="isian">
				{type === 'transfer' ? 'Dari akun' : 'Akun'}
				<select bind:value={() => accountId, (v) => set({ account: v })}>
					{#each data.accounts as a (a.id)}<option value={a.id}>{a.name}</option>{/each}
				</select>
			</label>
			{#if type === 'transfer'}
				<label class="isian">
					Ke akun
					<select bind:value={() => toId, (v) => set({ to: v })}>
						{#each others as a (a.id)}<option value={a.id}>{a.name}</option>{/each}
					</select>
				</label>
			{/if}
		</div>
	{:else}
		<div class="kosong">
			<h2 class="headline">Semua sudah dicatat</h2>
			<p>Transaksi berikutnya muncul begitu notifikasinya masuk atau jadwalnya tiba.</p>
		</div>
	{/if}
</Layar>
<PembelianBesar bind:this={guard} goals={data.goals} onpick={send} />

<style>
	.kartu-wadah {
		margin: 28px 10px 60px;
	}
	.asal {
		display: flex;
		justify-content: space-between;
		gap: 12px;
	}
	h2.title {
		margin: 12px 0;
	}
	.rincian {
		margin-top: 16px;
	}
	.kosong {
		margin: 32px 0 0;
		color: #fff;
	}
	.kosong p {
		max-width: 280px;
		margin-top: 8px;
	}
</style>
