<script lang="ts">
	import { rupiah } from '#lib/client/privacy.svelte.js';
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Arsip from '#lib/components/Arsip.svelte';
	import HeroAngka from '#lib/components/HeroAngka.svelte';
	import Layar from '#lib/components/Layar.svelte';
	import Mata from '#lib/components/Mata.svelte';
	import Lembar from '#lib/components/Lembar.svelte';
	import Nominal from '#lib/components/Nominal.svelte';
	import TumpukanAkun, { accountTypes as types } from '#lib/components/TumpukanAkun.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const icons = { bank: 'bank', ewallet: 'wallet', cash: 'money', investment: 'chart' };
	let sheet = $state<ReturnType<typeof Lembar>>();
	let editing = $state<(typeof data.accounts)[number] | null>(null);
	let amount = $state<number | null>(null);
	let negative = $state(false);
	let shown = $state(false);

	function open(account: typeof editing) {
		editing = account;
		amount = account ? Math.abs(account.balance) : null;
		negative = !!account && account.balance < 0;
		shown = false;
		sheet?.open();
	}
	const submit = enhance(() => async ({ result, update }) => {
		shown = true;
		await update({ reset: result.type === 'success' });
		if (result.type !== 'success') return;
		sheet?.close();
		if (langsung) goto(back);
	});
	// Dibuka dari kartu di Ringkasan: langsung ke akunnya, lalu kembali ke sana setelah disimpan.
	// Dibaca sekali, karena menyimpan form menghapus parameter dari alamatnya.
	const langsung = page.url.searchParams.get('ubah');
	const back = langsung ? '/ringkasan' : '/pengaturan';
	onMount(() => {
		const a = data.accounts.find((a) => a.id === langsung);
		if (a) open(a);
	});
</script>

{#snippet kaki()}<button class="tombol" onclick={() => open(null)}>Tambah akun</button>{/snippet}

<Layar title="Akun" {back} footer={kaki}>
	{#snippet actions()}<Mata />{/snippet}
	<HeroAngka label="Total saldo" value={rupiah(data.accounts.reduce((s, a) => s + a.balance, 0))} />
	{#if data.accounts.length}
		<div class="kartu-akun"><TumpukanAkun accounts={data.accounts} onpick={(id) => open(data.accounts.find((a) => a.id === id) ?? null)} /></div>
	{:else}
		<p class="kosong">Belum ada akun. Tambahkan rekening, e-wallet, atau uang tunaimu, lengkap dengan saldonya sekarang.</p>
	{/if}
	<Arsip items={data.archived.map((a) => ({ id: a.id, name: a.name, icon: icons[a.type], sub: types[a.type] }))} />
</Layar>

<Lembar bind:this={sheet} label={editing ? 'Ubah akun' : 'Tambah akun'}>
	<h2 class="title">{editing ? editing.name : 'Tambah akun'}</h2>
	{#key editing?.id}
		<form method="POST" action={editing ? '?/save' : '?/add'} {@attach submit}>
			{#if editing}<input type="hidden" name="id" value={editing.id} />{/if}
			<label class="isian">Nama<input name="name" value={editing?.name ?? ''} maxlength="40" required placeholder="Misalnya BCA" /></label>
			{#if editing}
				<label class="isian">Saldo sekarang<Nominal name="balance" bind:value={amount} /></label>
				{#if negative}<label class="isian">Saldo minus<input type="checkbox" name="negative" bind:checked={negative} /></label>{/if}
				<p class="sub redup">Mengubah saldo mencatat selisihnya sebagai penyesuaian, bukan pemasukan atau pengeluaran.</p>
			{:else}
				<label class="isian">
					Jenis
					<select name="type">{#each Object.entries(types) as [value, label] (value)}<option {value}>{label}</option>{/each}</select>
				</label>
				<label class="isian">Saldo sekarang<Nominal name="opening" bind:value={amount} /></label>
				<p class="sub redup">Pakai nama yang sama dengan aplikasinya, supaya notifikasinya langsung dikenali.</p>
			{/if}
			{#if shown && form?.message}<p class="salah sub tebal" role="alert">{form.message}</p>{/if}
			<button class="tombol">{editing ? 'Simpan' : 'Tambah'}</button>
		</form>
	{/key}
	{#if editing}
		<form method="POST" action="?/archive" {@attach submit}>
			<input type="hidden" name="id" value={editing.id} />
			<button class="tombol-teks penuh">Arsipkan</button>
		</form>
	{/if}
</Lembar>

<style>
	.kartu-akun {
		margin-top: 28px;
	}
	.kosong {
		margin-top: 124px;
	}
	form {
		display: grid;
		gap: 10px;
	}
	.penuh {
		width: 100%;
	}
</style>
