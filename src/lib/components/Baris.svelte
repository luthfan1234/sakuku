<script lang="ts">
	import type { Snippet } from 'svelte';
	import Ikon from './Ikon.svelte';

	let {
		name,
		sub,
		subTone,
		icon,
		iconOn = false,
		value,
		tone,
		garis = true,
		href,
		onclick,
		pressed,
		below,
		trailing
	}: {
		name: string;
		sub?: string | null;
		subTone?: string;
		icon?: string | null;
		iconOn?: boolean;
		value?: string;
		tone?: string;
		garis?: boolean;
		href?: string;
		onclick?: () => void;
		pressed?: boolean;
		below?: Snippet;
		trailing?: Snippet;
	} = $props();
</script>

{#snippet isi()}
	{#if icon !== undefined}<span class={['bulatan', { on: iconOn }]}><Ikon name={icon} isi size={20} /></span>{/if}
	<span class="tengah">
		<span class="atas">
			<span class="nama tebal">{name}</span>
			{#if value !== undefined}<span class={['angka', href && !tone && !below ? 'redup' : 'tebal', { status: tone }]} style:color={tone}>{value}</span>{/if}
		</span>
		{@render below?.()}
		{#if sub}<span class="sub" style:color={subTone ?? 'var(--ink2)'}>{sub}</span>{/if}
	</span>
	{@render trailing?.()}
	{#if href}<span class="redup panah"><Ikon name="next" size={18} /></span>{/if}
{/snippet}

{#if href}
	<a class={['baris', { garis }]} {href}>{@render isi()}</a>
{:else if onclick}
	<button type="button" class={['baris', { garis }]} {onclick} aria-pressed={pressed}>{@render isi()}</button>
{:else}
	<div class={['baris', { garis }]}>{@render isi()}</div>
{/if}

<style>
	.baris {
		width: 100%;
		min-height: 56px;
		padding: 7px 0;
		display: flex;
		align-items: center;
		gap: 12px;
		text-align: left;
		text-decoration: none;
	}
	/* Tanpa radius, supaya garis pemisahnya tetap lurus. */
	a,
	button {
		border-radius: 0;
	}
	a:focus-visible,
	button:focus-visible {
		border-radius: 12px;
		outline-offset: 0;
	}
	@media (hover: hover) {
		a:hover .nama,
		button:hover .nama {
			color: var(--blue);
		}
	}
	.garis {
		border-top: 1px solid var(--line);
	}
	.bulatan {
		width: 40px;
		height: 40px;
		flex: none;
		border-radius: 20px;
		background: var(--tile);
		color: var(--blue);
		display: grid;
		place-items: center;
	}
	.bulatan.on {
		background: var(--blue);
		color: var(--bg);
	}
	.tengah {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
	}
	.atas {
		display: flex;
		justify-content: space-between;
		gap: 12px;
	}
	.nama {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.angka {
		white-space: nowrap;
	}
	.status {
		margin-right: -4px;
		padding: 0 10px;
		border-radius: 11px;
		background: var(--card);
	}
	.panah {
		height: 18px;
	}
</style>
