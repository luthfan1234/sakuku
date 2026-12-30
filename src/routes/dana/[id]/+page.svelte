<script lang="ts">
	import { rupiah } from '#lib/client/privacy.svelte.js';
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	import Hapus from '#lib/components/Hapus.svelte';
	import HeroAngka from '#lib/components/HeroAngka.svelte';
	import Layar from '#lib/components/Layar.svelte';
	import Mata from '#lib/components/Mata.svelte';
	import Lembar from '#lib/components/Lembar.svelte';
	import Nominal from '#lib/components/Nominal.svelte';
	import { monthsToTarget } from '#lib/domain/balance.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const g = $derived(data.goal);
	let name = $state(untrack(() => data.goal.name));
	let target = $state<number | null>(untrack(() => data.goal.target));
	let monthly = $state(untrack(() => data.goal.monthly));
	let sheet = $state<ReturnType<typeof Lembar>>();
	const months = $derived(target ? monthsToTarget(target, g.balance, monthly) : null);
</script>

{#snippet kaki()}
	{#if form?.message}<p class="salah sub tebal" role="alert">{form.message}</p>{/if}
	<button class="tombol" form="dana">Simpan</button>
	{#if data.used}
		<button class="tombol-teks" onclick={() => sheet?.open()}>Arsipkan</button>
	{:else}
		<Hapus id={g.id} name={g.name} />
	{/if}
{/snippet}

<Layar title={g.name} back="/dana" footer={kaki}>
	{#snippet actions()}<Mata />{/snippet}
	<HeroAngka
		label={g.kind === 'assets' ? 'Aset sekarang' : 'Terkumpul'}
		value={rupiah(g.balance)}
		note={months === null ? undefined : months === 0 ? 'Tercapai' : `${months} bulan lagi`}
	/>
	<form id="dana" class="isian-grup" method="POST" action="?/save" {@attach enhance(() => ({ update }) => update({ reset: false }))}>
		<label class="isian">Nama<input name="name" bind:value={name} maxlength="40" required /></label>
		<label class="isian">Target<Nominal name="target" bind:value={target} required /></label>
		<label class="isian">Setoran per bulan<Nominal name="monthly" bind:value={monthly} /></label>
		{#if g.account}<p class="isian">Disimpan di<span class="akun">{g.account}</span></p>{/if}
	</form>
</Layar>

<Lembar bind:this={sheet} label="Arsipkan dana">
	<h2 class="title">Arsipkan {g.name}?</h2>
	<p>
		{g.kind === 'assets'
			? 'Targetnya hilang dari halaman Dana. Saldo dan transaksimu tidak berubah.'
			: `Dananya hilang dari daftar dan ${rupiah(g.balance)} di dalamnya kembali dihitung sebagai tabungan biasa. Transaksinya tetap ada.`}
		Bisa dikembalikan lewat Pengaturan, di Arsip.
	</p>
	<form method="POST" action="?/archive" {@attach enhance()}><button class="tombol">Arsipkan</button></form>
	<button class="tombol-teks" onclick={() => sheet?.close()}>Batal</button>
</Lembar>

<style>
	#dana {
		margin-top: 90px;
	}
	.akun {
		color: var(--ink);
		font: 600 16px/22px var(--teks);
	}
</style>
