<script lang="ts">
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	import Baris from '#lib/components/Baris.svelte';
	import Chip from '#lib/components/Chip.svelte';
	import HeroAngka from '#lib/components/HeroAngka.svelte';
	import Layar from '#lib/components/Layar.svelte';
	import Nominal from '#lib/components/Nominal.svelte';
	import { monthsToTarget } from '#lib/domain/balance.js';
	import { formatMonth } from '#lib/domain/date.js';
	import { formatRupiah } from '#lib/domain/money.js';
	import { monthStart } from '#lib/domain/summary.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	type Kind = 'wish' | 'emergency' | 'assets';
	let kind = $state<Kind>(untrack(() => data.kind));
	let name = $state('');
	let target = $state<number | null>(null);
	let opening = $state<number | null>(null);
	let monthly = $state<number | null>(200_000);
	let source = $state<'spending' | 'savings'>('spending');

	const kinds = $derived(
		[
			{ value: 'wish' as const, label: 'Keinginan' },
			{ value: 'emergency' as const, label: 'Darurat' },
			...(data.assets ? [] : [{ value: 'assets' as const, label: 'Target aset' }])
		]
	);
	const title = $derived(name.trim() || (kind === 'emergency' ? 'Dana darurat' : kind === 'assets' ? 'Target aset' : ''));
	const months = $derived(target ? monthsToTarget(target, opening ?? 0, monthly) : null);

	const a = $derived(data.assets);
	const now = $derived(a ? monthsToTarget(a.target, a.saved, a.monthly) : null);
	const later = $derived(a?.monthly && monthly && monthly < a.monthly ? monthsToTarget(a.target, a.saved, a.monthly - monthly) : null);
	const effect = $derived(
		!a?.monthly || now === null
			? ''
			: later === null
				? 'Setorannya melebihi tabungan bulananmu'
				: later > now
					? `Target aset mundur ${later - now} bulan`
					: 'Target aset hampir tidak berubah'
	);
</script>

{#snippet kaki()}
	{#if form?.message}<p class="salah sub tebal" role="alert">{form.message}</p>{/if}
	<button class="tombol" form="dana">{title ? `Buat ${kind === 'wish' ? 'dana ' : ''}${title}` : 'Buat dana'}</button>
{/snippet}

<Layar title="Buat dana" back="/dana" footer={kaki}>
	<HeroAngka
		label={kind === 'wish' ? 'Bisa kebeli dalam' : 'Tercapai dalam'}
		value={months === null ? '0' : String(months)}
		unit="bulan"
		note={months === null ? (target ? 'Isi setoran untuk melihat perkiraan' : 'Isi targetnya dulu') : months === 0 ? 'Sudah terkumpul' : `Terkumpul ${formatMonth(monthStart(data.today, months))}`}
	/>
	<div class="jenis"><Chip items={kinds} bind:value={kind} label="Jenis dana" /></div>

	<form id="dana" class="isian-grup" method="POST" {@attach enhance(() => ({ update }) => update({ reset: false }))}>
		<input type="hidden" name="kind" value={kind} />
		<input type="hidden" name="name" value={title} />
		<label class="isian">
			{kind === 'wish' ? 'Barang' : 'Nama'}
			<input bind:value={name} maxlength="40" required={kind === 'wish'} placeholder={kind === 'wish' ? 'Misalnya monitor' : title} />
		</label>
		<label class="isian">{kind === 'wish' ? 'Harga' : 'Target'}<Nominal name="target" bind:value={target} required /></label>
		<label class="isian">Setoran per bulan<Nominal name="monthly" bind:value={monthly} /></label>
		<input
			class="geser"
			type="range"
			aria-label="Geser jumlah setoran"
			aria-valuetext={formatRupiah(monthly ?? 0)}
			min="0"
			max={kind === 'wish' ? 600_000 : 5_000_000}
			step="50000"
			value={monthly ?? 0}
			oninput={(e) => (monthly = Number(e.currentTarget.value) || null)}
		/>
		{#if kind !== 'assets'}
			<label class="isian">Sudah terkumpul<Nominal name="opening" bind:value={opening} /></label>
			<label class="isian">
				Disimpan di
				<select name="accountId">
					{#each data.accounts as x (x.id)}<option value={x.id}>{x.name}</option>{/each}
				</select>
			</label>
		{:else}
			<p class="sub redup ket">Yang dihitung semua saldo akunmu, dikurangi dana keinginan.</p>
		{/if}
		{#if kind === 'wish' && effect}
			<input type="hidden" name="source" value={source} />
			<h2 class="title">Uangnya diambil dari mana?</h2>
			{#each [{ value: 'spending' as const, name: 'Jatah belanja', sub: 'Target aset tidak berubah' }, { value: 'savings' as const, name: 'Tabungan', sub: effect }] as o (o.value)}
				<Baris
					name={o.name}
					sub={o.sub}
					subTone={o.value === 'savings' ? 'var(--warn)' : undefined}
					onclick={() => (source = o.value)}
					pressed={source === o.value}
				>
					{#snippet trailing()}<span class={['radio', { on: source === o.value }]}></span>{/snippet}
				</Baris>
			{/each}
		{/if}
	</form>
</Layar>

<style>
	.jenis {
		margin: 24px 0 20px;
	}
	h2 {
		margin: 20px 0 6px;
	}
	.geser {
		display: block;
		width: 100%;
		height: 44px;
		margin: 0;
		accent-color: var(--blue);
	}
	.ket {
		padding: 12px 0;
	}
	.radio {
		width: 24px;
		height: 24px;
		flex: none;
		border: 2px solid var(--tab);
		border-radius: 12px;
		background: var(--bg);
	}
	.radio.on {
		border: 7px solid var(--blue);
	}
</style>
