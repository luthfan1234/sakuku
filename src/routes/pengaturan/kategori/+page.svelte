<script lang="ts">
	import { rupiah } from '#lib/client/privacy.svelte.js';
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Arsip from '#lib/components/Arsip.svelte';
	import Baris from '#lib/components/Baris.svelte';
	import HeroAngka from '#lib/components/HeroAngka.svelte';
	import Ikon from '#lib/components/Ikon.svelte';
	import Layar from '#lib/components/Layar.svelte';
	import Mata from '#lib/components/Mata.svelte';
	import Lembar from '#lib/components/Lembar.svelte';
	import Nominal from '#lib/components/Nominal.svelte';
	import { formatMonth } from '#lib/domain/date.js';
	import { formatRupiah } from '#lib/domain/money.js';
	import { averagePerDay, perMonth, type BudgetPeriod } from '#lib/domain/summary.js';
	import { categoryIcons, type IconName } from '#lib/icons.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	type Category = (typeof data.categories)[number];

	let sheet = $state<ReturnType<typeof Lembar>>();
	let editing = $state<Category | null>(null);
	let kind = $state<'expense' | 'income'>('expense');
	let budget = $state<number | null>(null);
	let period = $state<BudgetPeriod>('month');
	let perDay = $state(false);
	let icon = $state<string>('tag');
	let shown = $state(false);

	const names: Partial<Record<IconName, string>> = {
		food: 'Makan', coffee: 'Kopi', move: 'Motor', car: 'Mobil', bag: 'Belanja', shirt: 'Pakaian', bill: 'Tagihan', home: 'Rumah',
		health: 'Kesehatan', play: 'Hiburan', game: 'Game', book: 'Buku', gift: 'Hadiah', heart: 'Hati', plane: 'Perjalanan', phone: 'HP',
		work: 'Kerja', wallet: 'Dompet', money: 'Uang', tag: 'Label', dots: 'Lainnya'
	};

	function open(c: Category | null) {
		editing = c;
		kind = c?.kind ?? 'expense';
		budget = c?.budget ?? null;
		period = c?.period ?? 'month';
		perDay = c?.perDay ?? false;
		icon = c?.icon ?? 'tag';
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
	// Dibuka dari Anggaran: langsung ke kategorinya, lalu kembali ke sana setelah disimpan.
	// Dibaca sekali, karena menyimpan form menghapus parameter dari alamatnya.
	const params = page.url.searchParams;
	const back = params.get('dari') === 'anggaran' ? '/anggaran' : '/pengaturan';
	const langsung = params.get('ubah');
	onMount(() => {
		const c = data.categories.find((c) => c.id === langsung);
		if (c) open(c);
	});
	const weekly = $derived(data.categories.some((c) => c.budget && c.period === 'week'));
	const monthly = $derived(data.categories.reduce((s, c) => s + perMonth(c.budget ?? 0, c.period === 'week' ? 'weekly' : 'monthly'), 0));
	const left = $derived(data.plan.income - monthly - data.plan.savings);
	const budgetLabel = $derived(weekly ? 'Kira-kira per bulan' : 'Anggaran per bulan');
	const groups = $derived([
		{ title: 'Pengeluaran', items: data.categories.filter((c) => c.kind === 'expense') },
		{ title: 'Pemasukan', items: data.categories.filter((c) => c.kind === 'income') }
	]);
</script>

{#snippet kaki()}
	{#if data.categories.length === 0 && data.archived.length}
		<form method="POST" action="?/restore" {@attach enhance()}><button class="tombol">Kembalikan semua kategori</button></form>
		<button class="tombol-teks" onclick={() => open(null)}>Buat sendiri</button>
	{:else if data.categories.length === 0}
		<form method="POST" action="?/starter" {@attach enhance()}><button class="tombol">Pakai kategori bawaan</button></form>
		<button class="tombol-teks" onclick={() => open(null)}>Buat sendiri</button>
	{:else}
		<button class="tombol" onclick={() => open(null)}>Tambah kategori</button>
	{/if}
{/snippet}

<Layar title="Kategori" {back} footer={kaki}>
	{#snippet actions()}<Mata />{/snippet}
	{#if data.plan.income}
		<HeroAngka label={left < 0 ? 'Yang dibagi melebihi pemasukan' : 'Belum dibagi'} value={rupiah(Math.abs(left))} />
	{:else}
		<HeroAngka label={budgetLabel} value={formatRupiah(monthly)} />
	{/if}
	<div class="daftar">
		{#if data.plan.income}
			<h2 class="title">Pembagian per bulan</h2>
			<Baris
				garis={false}
				name={data.plan.month ? `Pemasukan ${formatMonth(data.plan.month)}` : 'Pemasukan'}
				sub={data.plan.month ? 'Tambah jadwal gaji supaya lebih pas' : 'Dari jadwal gajimu'}
				value={rupiah(data.plan.income)}
				href="/pengaturan/berulang"
			/>
			<Baris name="Anggaran" sub={weekly ? 'Kira-kira, karena ada batas mingguan' : null} value={formatRupiah(monthly)} />
			<Baris name="Setoran dana dan tabungan" value={rupiah(data.plan.savings)} href="/dana" />
		{:else if data.categories.length}
			<Baris garis={false} name="Bagi gajimu" sub="Tambah jadwal gaji untuk melihat sisa yang belum dibagi" href="/pengaturan/berulang" />
		{/if}
		{#each groups as g (g.title)}
			{#if g.items.length}
				<h2 class="title">{g.title}</h2>
				{#each g.items as c, i (c.id)}
					<Baris garis={i > 0} name={c.name} icon={c.icon} value={c.budget == null ? (c.kind === 'expense' ? 'Tanpa batas' : '') : `${formatRupiah(c.budget)}/${c.period === 'week' ? 'minggu' : 'bulan'}`} onclick={() => open(c)} />
				{/each}
			{/if}
		{/each}
		{#if data.categories.length === 0}
			<p>{data.archived.length ? 'Semua kategorimu sedang diarsipkan.' : 'Belum ada kategori. Mulai dari yang bawaan, lalu ubah sesukamu.'}</p>
		{/if}
		<Arsip items={data.archived.map((c) => ({ id: c.id, name: c.name, icon: c.icon, sub: c.kind === 'income' ? 'Pemasukan' : 'Pengeluaran' }))} />
	</div>
</Layar>

<Lembar bind:this={sheet} label={editing ? 'Ubah kategori' : 'Tambah kategori'}>
	<h2 class="title">{editing ? editing.name : 'Tambah kategori'}</h2>
	{#key editing?.id}
		<form method="POST" action={editing ? '?/save' : '?/add'} {@attach submit}>
			{#if editing}<input type="hidden" name="id" value={editing.id} />{/if}
			<input type="hidden" name="icon" value={icon} />
			<label class="isian">Nama<input name="name" value={editing?.name ?? ''} maxlength="40" required placeholder="Misalnya kopi" /></label>
			{#if !editing}
				<label class="isian">
					Jenis
					<select name="kind" bind:value={kind}><option value="expense">Pengeluaran</option><option value="income">Pemasukan</option></select>
				</label>
			{/if}
			{#if kind === 'expense'}
				<div class="isian-dua">
					<label class="isian">Batas<Nominal name="budget" bind:value={budget} placeholder="Tanpa batas" /></label>
					<label class="isian">
						Untuk
						<select name="period" bind:value={period}><option value="week">Per minggu</option><option value="month">Per bulan</option></select>
					</label>
				</div>
				<label class="isian">Hitung jatah per hari<input type="checkbox" name="perDay" bind:checked={perDay} /></label>
				{#if budget && perDay}
					<p class="sub redup">Kira-kira {formatRupiah(averagePerDay(budget, data.date, period))} per hari.{period === 'week' ? ' Mulai lagi setiap Senin.' : ''}</p>
				{/if}
			{/if}
			<div class="ikon" role="group" aria-label="Ikon">
				{#each categoryIcons as name (name)}
					<button type="button" aria-label={names[name]} aria-pressed={icon === name} onclick={() => (icon = name)}><Ikon {name} isi /></button>
				{/each}
			</div>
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
	.daftar {
		margin-top: 112px;
	}
	.daftar h2.title {
		margin: 16px 0 4px;
	}
	form {
		display: grid;
		gap: 10px;
	}
	.ikon {
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		gap: 6px;
		justify-items: center;
	}
	.ikon button {
		width: 44px;
		height: 44px;
		border-radius: 22px;
		background: var(--tile);
		color: var(--blue);
		display: grid;
		place-items: center;
	}
	.ikon [aria-pressed='true'] {
		background: var(--btn);
		color: var(--btn-ink);
	}
	.penuh {
		width: 100%;
	}
</style>
