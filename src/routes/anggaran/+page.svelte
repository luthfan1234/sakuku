<script lang="ts">
	import Baris from '#lib/components/Baris.svelte';
	import Layar from '#lib/components/Layar.svelte';
	import Ruas from '#lib/components/Ruas.svelte';
	import { formatDateInline } from '#lib/domain/date.js';
	import { formatNumber, formatRupiah } from '#lib/domain/money.js';
	import { budgetStatus, statusLabel } from '#lib/domain/summary.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const quota = $derived(Math.max(0, data.daily + data.spentToday));
	const used = $derived(data.spentToday === 0 ? 0 : quota === 0 ? 100 : Math.min(100, (data.spentToday / quota) * 100));
	// Jatah hanya dihitung dari kategori yang punya batas, jadi sebutkan yang mana.
	const covers = $derived(
		data.budgets.length > 2 ? `${data.budgets.length} kategori berbatas` : data.budgets.map((c) => c.name).join(' dan ')
	);
	const tone = { normal: 'var(--blue)', near: 'var(--warn)', over: 'var(--bad)' };
	const arc = 'M24 172A156 156 0 0 1 337 172';
</script>

<Layar title="Anggaran" tab dua={data.budgets.length > 0}>
	{#if data.budgets.length === 0}
		<div class="kartu mulai">
			<h2 class="title">Belum ada anggaran</h2>
			<p class="redup">Beri batas per bulan untuk kategori yang ingin kamu jaga.</p>
			<a class="tombol" href="/pengaturan/kategori">Atur anggaran</a>
		</div>
	{:else}
		<div class="kolom">
		<div class="setengah">
			<svg viewBox="0 0 361 196" role="img" aria-label="Terpakai {Math.round(used)} persen dari jatah hari ini">
				<path d={arc} fill="none" stroke="var(--pill)" stroke-width="22" stroke-linecap="round" />
				{#if used > 0}
					<path d={arc} pathLength="100" stroke-dasharray="{used} 200" fill="none" stroke="#fff" stroke-width="22" stroke-linecap="round" />
				{/if}
			</svg>
			<div>
				<p class="sub">{data.daily < 0 ? 'Lewat jatah hari ini' : 'Sisa jatah hari ini'}</p>
				<p class="display">{formatRupiah(Math.abs(data.daily))}</p>
				<p class="sub untuk">untuk {covers}</p>
			</div>
		</div>
		<div class="jumlah sub tebal angka">
			<span>Terpakai hari ini {formatRupiah(data.spentToday)}</span>
			<span>Jatah {formatRupiah(quota)}</span>
		</div>

		</div>
		<div class="kolom">
		<h2 class="title">Sisa per kategori</h2>
		{#each data.budgets as c (c.id)}
			{const status = $derived(budgetStatus(c.spent, c.budget))}
			<Baris name={c.name} icon={c.icon} value={`${c.spent > c.budget ? 'Lewat' : 'Sisa'} ${formatRupiah(Math.abs(c.budget - c.spent))}`}>
				{#snippet below()}
					<Ruas percent={(c.spent / c.budget) * 100} tone={tone[status]} tinggi={8} />
					<span class="sub rinci angka">
						<span class="redup">{formatNumber(c.spent)} dari {formatNumber(c.budget)} {c.period === 'week' ? 'minggu ini' : 'bulan ini'}</span>
						<span class="caption status" style:color={tone[status]}>{statusLabel[status]}</span>
					</span>
					<span class="sub angka">
						{#if c.spent >= c.budget}
							Habis sampai {formatDateInline(c.until)}
						{:else}
							Jatah {formatNumber(c.daily + c.spentToday)} per hari sampai {formatDateInline(c.until)}
							{#if data.budgets.length > 1}<br />Hari ini {c.daily < 0 ? 'lewat' : 'sisa'} {formatNumber(c.daily)}{/if}
						{/if}
					</span>
				{/snippet}
			</Baris>
		{/each}
		{#each data.free as c (c.id)}
			<Baris name={c.name} icon={c.icon} value={`Terpakai ${formatRupiah(c.spent)}`} sub="Bulan ini, tanpa batas" />
		{/each}
		<Baris name="Atur anggaran" href="/pengaturan/kategori" />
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
		padding: 2px 8px;
		border-radius: 10px;
		background: var(--card);
	}
	.rinci {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}
</style>
