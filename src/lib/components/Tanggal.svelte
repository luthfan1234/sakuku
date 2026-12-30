<script lang="ts">
	import { addDays, formatFieldDate, formatDate, formatMonth, monthDays, today } from '#lib/domain/date.js';
	import { monthStart } from '#lib/domain/summary.js';
	import Ikon from './Ikon.svelte';
	import Lembar from './Lembar.svelte';

	let {
		value = $bindable(),
		label,
		name,
		max,
		pil = false
	}: { value: string; label: string; name?: string; max?: string; pil?: boolean } = $props();

	let sheet: ReturnType<typeof Lembar>;
	let grid = $state<HTMLElement>();
	let now = $state(today());
	let month = $state(today());
	const shown = $derived(monthDays(month));
	const lastMonth = $derived(max !== undefined && monthStart(month, 1) > max);

	function open() {
		now = today();
		month = value || now;
		sheet.open();
	}
	function pick(date: string) {
		value = date;
		sheet.close();
	}
	/** Panah di keyboard pindah per hari dan per minggu. */
	async function onkeydown(event: KeyboardEvent) {
		const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
		const from = (event.target as HTMLElement).dataset.date;
		if (!step || !from) return;
		event.preventDefault();
		const to = addDays(from, step);
		if (max && to > max) return;
		month = to;
		await Promise.resolve();
		requestAnimationFrame(() => grid?.querySelector<HTMLElement>(`[data-date="${to}"]`)?.focus());
	}
</script>

{#if pil}
	<button type="button" class="pil-hero sub tebal" aria-haspopup="dialog" onclick={open}><span class="sr">{label}</span> {formatFieldDate(value)}</button>
{:else}
	<button type="button" class="isian pemilih" aria-haspopup="dialog" onclick={open}>{label}<span class="nilai">{formatFieldDate(value)}</span></button>
{/if}
{#if name}<input type="hidden" {name} {value} />{/if}

<Lembar bind:this={sheet} label="Pilih tanggal">
	<h2 class="title">Pilih tanggal</h2>
	<div class="cepat">
		<button type="button" class="pil sub tebal" onclick={() => pick(now)}>Hari ini</button>
		<button type="button" class="pil sub tebal" onclick={() => pick(addDays(now, -1))}>Kemarin</button>
	</div>
	<div class="bulan">
		<button type="button" aria-label="Bulan sebelumnya" onclick={() => (month = monthStart(month, -1))}><Ikon name="back" size={18} /></button>
		<p class="tebal" aria-live="polite">{formatMonth(month)}</p>
		<button type="button" aria-label="Bulan berikutnya" disabled={lastMonth} onclick={() => (month = monthStart(month, 1))}><Ikon name="next" size={18} /></button>
	</div>
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div class="kisi" role="group" aria-label={formatMonth(month)} bind:this={grid} {onkeydown}>
		{#each ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'] as day (day)}<span class="caption redup" aria-hidden="true">{day}</span>{/each}
		{#each shown.days as day, i (day)}
			<button
				type="button"
				class={['angka', { ini: day === now }]}
				style:grid-column-start={i === 0 ? shown.blanks + 1 : undefined}
				data-date={day}
				aria-label={formatDate(day, now)}
				aria-pressed={day === value}
				disabled={max !== undefined && day > max}
				onclick={() => pick(day)}>{Number(day.slice(8))}</button
			>
		{/each}
	</div>
</Lembar>

<style>
	.pil-hero {
		height: 44px;
		padding: 0 18px;
		border-radius: 22px;
		background: var(--pill);
		color: #fff;
		box-shadow: inset 0 0 0 1px var(--tepi-hero);
		white-space: nowrap;
	}
	.pemilih {
		width: 100%;
		text-align: left;
		cursor: pointer;
	}
	.nilai {
		color: var(--ink);
		font: 600 16px/22px var(--teks);
	}
	.cepat {
		display: flex;
		gap: 8px;
	}
	.bulan {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.bulan button {
		width: 44px;
		height: 44px;
		border-radius: 22px;
		background: var(--kaca-tombol);
		display: grid;
		place-items: center;
	}
	.kisi {
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		justify-items: center;
		gap: 2px 0;
		/* Tinggi enam minggu, supaya tombolnya tidak melompat saat ganti bulan. */
		min-height: 294px;
		align-content: start;
	}
	.kisi span {
		padding-bottom: 4px;
	}
	.kisi button {
		position: relative;
		width: 44px;
		height: 44px;
		border-radius: 22px;
		font-weight: 500;
	}
	.ini::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 5px;
		width: 5px;
		height: 5px;
		border-radius: 3px;
		background: currentColor;
		translate: -50%;
	}
	.kisi [aria-pressed='true'] {
		background: var(--btn);
		color: var(--btn-ink);
		font-weight: 600;
	}
	@media (hover: hover) {
		.pil-hero:hover {
			box-shadow: inset 0 0 0 1.5px rgb(255 255 255 / 0.75);
		}
		.bulan button:not(:disabled):hover,
		.kisi button:not(:disabled):not([aria-pressed='true']):hover {
			background: var(--kaca-aktif);
		}
	}
</style>
