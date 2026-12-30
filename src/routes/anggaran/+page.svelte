<script lang="ts">
	import Baris from '#lib/components/Baris.svelte';
	import Ikon from '#lib/components/Ikon.svelte';
	import Layar from '#lib/components/Layar.svelte';
	import Ruas from '#lib/components/Ruas.svelte';
	import { formatDateInline } from '#lib/domain/date.js';
	import { formatNumber, formatRupiah } from '#lib/domain/money.js';
	import { budgetStatus, statusLabel } from '#lib/domain/summary.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const sum = (list: typeof data.budgets, value: (c: (typeof data.budgets)[number]) => number) => list.reduce((a, c) => a + value(c), 0);
	const perDay = $derived(data.budgets.filter((c) => c.perDay));
	// Tanpa kategori harian, angka utamanya sisa semua anggaran.
	const harian = $derived(perDay.length > 0);
	const counted = $derived(harian ? perDay : data.budgets);
	const spent = $derived(sum(counted, (c) => (harian ? c.spentToday : c.spent)));
	const left = $derived(sum(counted, (c) => (harian ? c.daily : c.budget - c.spent)));
	const quota = $derived(Math.max(0, left + spent));
	const used = $derived(spent === 0 ? 0 : quota === 0 ? 100 : Math.min(100, (spent / quota) * 100));
	// Sebutkan kategori mana yang dihitung.
	const covers = $derived(
		counted.length > 2 ? `${counted.length} kategori ${harian ? 'harian' : 'berbatas'}` : counted.map((c) => c.name).join(' dan ')
	);
	const tone = { normal: 'var(--blue)', near: 'var(--warn)', over: 'var(--bad)' };
	const ubah = (id: string) => `/pengaturan/kategori?dari=anggaran&ubah=${id}`;
	const arc = 'M24 172A156 156 0 0 1 337 172';
</script>

<Layar title="Anggaran" tab dua={data.budgets.length > 0}>
	{#snippet actions()}<a class="bulat" href="/pengaturan/kategori?dari=anggaran" aria-label="Atur anggaran"><Ikon name="edit" /></a>{/snippet}
	{#if data.budgets.length === 0}
		<div class="kartu mulai">
			<h2 class="title">Belum ada anggaran</h2>
			<p class="redup">Beri batas per bulan untuk kategori yang ingin kamu jaga.</p>
			<a class="tombol" href="/pengaturan/kategori?dari=anggaran">Atur anggaran</a>
		</div>
	{:else}
		<div class="kolom">
		<div class="setengah">
			<svg viewBox="0 0 361 196" role="img" aria-label="Terpakai {Math.round(used)} persen dari {harian ? 'jatah hari ini' : 'anggaran'}">
				<path d={arc} fill="none" stroke="var(--pill)" stroke-width="22" stroke-linecap="round" />
				{#if used > 0}
					<path d={arc} pathLength="100" stroke-dasharray="{used} 200" fill="none" stroke="#fff" stroke-width="22" stroke-linecap="round" />
				{/if}
			</svg>
			<div>
				<p class="sub">{left < 0 ? 'Lewat' : 'Sisa'} {harian ? 'jatah hari ini' : 'anggaran'}</p>
				<p class="display">{formatRupiah(Math.abs(left))}</p>
				<p class="sub untuk">untuk {covers}</p>
			</div>
		</div>
		<div class="jumlah sub tebal angka">
			<span>Terpakai {harian ? 'hari ini ' : ''}{formatRupiah(spent)}</span>
			<span>{harian ? 'Jatah' : 'Batas'} {formatRupiah(quota)}</span>
		</div>

		</div>
		<div class="kolom">
		<h2 class="title">Sisa per kategori</h2>
		{#each data.budgets as c (c.id)}
			{const status = $derived(budgetStatus(c.spent, c.budget))}
			<Baris href={ubah(c.id)} name={c.name} icon={c.icon} value={`${c.spent > c.budget ? 'Lewat' : 'Sisa'} ${formatRupiah(Math.abs(c.budget - c.spent))}`}>
				{#snippet below()}
					<Ruas percent={(c.spent / c.budget) * 100} tone={tone[status]} tinggi={8} />
					<span class="sub rinci angka">
						{#if c.spent >= c.budget}
							<span>Habis sampai {formatDateInline(c.until)}</span>
						{:else if c.perDay}
							<span class="tebal">Hari ini {c.daily < 0 ? 'lewat' : 'sisa'} {formatNumber(Math.abs(c.daily))}</span>
						{/if}
						<span class="redup">dari {formatNumber(c.budget)} {c.period === 'week' ? 'minggu ini' : 'bulan ini'}</span>
					</span>
					{#if status !== 'normal'}<span class="caption status" style:color={tone[status]}>{statusLabel[status]}</span>{/if}
				{/snippet}
			</Baris>
		{/each}
		{#each data.free as c (c.id)}
			<Baris href={ubah(c.id)} name={c.name} icon={c.icon} value={`Terpakai ${formatRupiah(c.spent)}`} sub="Bulan ini, tanpa batas" />
		{/each}
		<Baris name="Atur anggaran" href="/pengaturan/kategori?dari=anggaran" />
		</div>
	{/if}
</Layar>

<style>
	.mulai {
		margin-top: 24px;
		display: grid;
		gap: 12px;
	}
	.setengah {
		position: relative;
		margin-top: 8px;
		color: #fff;
	}
	svg {
		display: block;
		width: 100%;
	}
	.setengah div {
		position: absolute;
		inset: auto 0 20px;
		text-align: center;
	}
	.jumlah {
		margin: 10px 0 20px;
		display: flex;
		justify-content: space-between;
		gap: 12px;
	}
	h2.title {
		margin-bottom: 8px;
	}
	.status {
		align-self: start;
		margin-top: 4px;
		padding: 2px 8px;
		border-radius: 10px;
		background: var(--card);
	}
	.rinci {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 0 12px;
	}
</style>
