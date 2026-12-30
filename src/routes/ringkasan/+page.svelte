<script lang="ts">
	import Baris from '#lib/components/Baris.svelte';
	import GrafikGaris from '#lib/components/GrafikGaris.svelte';
	import HeroAngka from '#lib/components/HeroAngka.svelte';
	import Ikon from '#lib/components/Ikon.svelte';
	import Layar from '#lib/components/Layar.svelte';
	import Ruas from '#lib/components/Ruas.svelte';
	import { formatMonth, formatShortDate } from '#lib/domain/date.js';
	import { formatRupiah } from '#lib/domain/money.js';
	import { savingsRate } from '#lib/domain/summary.js';
	import { onMount } from 'svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let hidden = $state(false);
	onMount(() => {
		try {
			hidden = localStorage.getItem('sembunyi') === '1';
		} catch {
			// Penyimpanan browser bisa dimatikan. Angkanya tetap tampil.
		}
	});
	function toggle() {
		hidden = !hidden;
		try {
			localStorage.setItem('sembunyi', hidden ? '1' : '0');
		} catch {
			// Pilihan tidak diingat, tapi tetap berlaku sekarang.
		}
	}
	const money = (v: number) => (hidden ? 'Rp•••••' : formatRupiah(v));

	const change = $derived(data.history.length > 1 ? data.total - data.history[data.history.length - 2].total : null);
	const note = $derived(
		change === null
			? undefined
			: change === 0
				? 'Sama dengan akhir bulan lalu'
				: hidden
					? `${change > 0 ? 'Naik' : 'Turun'} dari akhir bulan lalu`
					: `${change > 0 ? 'Naik' : 'Turun'} ${formatRupiah(Math.abs(change))} dari akhir bulan lalu`
	);
	const s = $derived(data.summary);
	const rate = $derived(savingsRate(s.income, s.routine));
	const reached = $derived(data.assets ? Math.max(0, Math.min(100, Math.floor((data.assets.saved / data.assets.target) * 100))) : 0);

	function compare(spent: number, before: number) {
		if (before === 0) return 'Bulan lalu belum ada';
		if (spent === before) return 'Sama dengan bulan lalu';
		return hidden
			? `${spent > before ? 'Naik' : 'Turun'} dari bulan lalu`
			: `${spent > before ? 'Naik' : 'Turun'} ${formatRupiah(Math.abs(spent - before))} dari bulan lalu`;
	}
</script>

<Layar title="Ringkasan" tab dua>
	{#snippet actions()}
		<button class="bulat" onclick={toggle} aria-label={hidden ? 'Tampilkan angka' : 'Sembunyikan angka'}><Ikon name={hidden ? 'eyeoff' : 'eye'} /></button>
		<a class="bulat" href="/pengaturan" aria-label="Pengaturan"><Ikon name="gear" /></a>
	{/snippet}

	<div class="kolom">
	<HeroAngka label="Total saldo" value={money(data.total)} {note} />
	{#if data.history.length > 1}
		<GrafikGaris points={data.history} when={formatShortDate(data.today)} value={money(data.total)} />
	{:else}
		<p class="belum sub">Grafiknya muncul setelah kamu mencatat selama dua bulan.</p>
	{/if}

	{#if data.assets}
		<a class="target" href="/dana">
			<span class="tebal"><span>Target aset {money(data.assets.target)}</span><span>{reached}%</span></span>
			<Ruas percent={reached} hero />
		</a>
	{/if}

	</div>
	<div class="kolom">
	<div class="bulan">
		<h2 class="title">{formatMonth(data.month)}</h2>
		<a href="?bulan={data.previous}" aria-label="Bulan sebelumnya" data-sveltekit-noscroll><Ikon name="back" size={20} /></a>
		{#if data.next}<a href="?bulan={data.next}" aria-label="Bulan berikutnya" data-sveltekit-noscroll><Ikon name="next" size={20} /></a>{/if}
	</div>
	<Baris name="Pemasukan" value={money(s.income)} />
	<Baris name="Pengeluaran rutin" value={money(-s.routine)} />
	<Baris name="Belanja dari dana" value={money(-s.fromGoals)} />
	<Baris name={s.net < 0 ? 'Tabungan berkurang' : 'Tabungan bertambah'} value={money(Math.abs(s.net))} />
	<Baris name="Rasio tabungan" value={rate === null ? '–' : `${rate}%`} sub="Pemasukan dikurangi pengeluaran rutin" />
	<Baris name="Lihat riwayat" href="/transaksi" />

	{#if s.byCategory.length}
		<h2 class="title bagian">Per kategori</h2>
		{#each s.byCategory as c (c.id)}
			<Baris name={c.name} icon={c.icon} value={money(c.spent)} sub={compare(c.spent, c.before)} />
		{/each}
	{/if}

	{#if data.accounts.length}<h2 class="title bagian">Akun</h2>{/if}
	{#each data.accounts as a (a.id)}
		<Baris name={a.name} value={money(a.balance)} />
	{/each}
	{#if data.wishes > 0}<Baris name="Dana keinginan di dalamnya" value={money(data.wishes)} />{/if}
	</div>
</Layar>

<style>
	.belum {
		margin: 16px 0 80px;
		color: #fff;
	}
	.target {
		margin: 16px 0 4px;
		text-decoration: none;
	}
	.target .tebal {
		display: flex;
		justify-content: space-between;
	}
	.bulan {
		margin-top: 16px;
		display: flex;
		align-items: center;
	}
	.bulan h2 {
		flex: 1;
	}
	.bulan a {
		width: 44px;
		height: 44px;
		display: grid;
		place-items: center;
	}
	@media (min-width: 900px) {
		.bulan {
			margin-top: 0;
		}
	}
	.bagian {
		margin: 24px 0 6px;
	}
</style>
