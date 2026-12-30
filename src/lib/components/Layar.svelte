<script lang="ts">
	import type { Snippet } from 'svelte';
	import Ikon from './Ikon.svelte';

	let {
		title,
		back,
		tab = false,
		penuh = false,
		dua = false,
		actions,
		footer,
		children
	}: {
		title: string;
		back?: string;
		/** Layar utama dengan tab bar di bawah. */
		tab?: boolean;
		/** Isi mengikuti tinggi layar, tanpa menggulir halaman. */
		penuh?: boolean;
		/** Dua kolom di desktop. Isinya dua elemen `.kolom`. */
		dua?: boolean;
		actions?: Snippet;
		footer?: Snippet;
		children: Snippet;
	} = $props();
</script>

<svelte:head><title>{title} · Sakuku</title></svelte:head>

<div class={['layar', { tab, penuh, dua }]}>
	<div class={['hero', { pendek: !dua }]} aria-hidden="true"></div>
	<header>
		{#if back}<a class="bulat" href={back} aria-label="Kembali"><Ikon name="back" /></a>{/if}
		<h1 class="headline">{title}</h1>
		{@render actions?.()}
	</header>
	<main>{@render children()}</main>
	{#if footer}<footer>{@render footer()}</footer>{/if}
</div>

<style>
	.layar {
		position: relative;
		isolation: isolate;
		/* Kartu akun yang digeser boleh lewat tepi layar tanpa membuat halaman melebar. */
		overflow-x: clip;
		min-height: 100svh;
		max-width: 480px;
		margin: 0 auto;
		padding: env(safe-area-inset-top) 16px calc(20px + env(safe-area-inset-bottom));
		display: flex;
		flex-direction: column;
	}
	.layar.tab {
		padding-bottom: calc(var(--tab-ruang) + 12px);
	}
	.layar.penuh {
		height: 100svh;
	}
	.hero {
		position: absolute;
		z-index: -1;
		top: 0;
		left: 50%;
		width: 100vw;
		height: 640px;
		max-height: 100%;
		translate: -50%;
		background: var(--hero);
	}
	.hero.pendek {
		background: var(--hero-pendek);
	}
	.hero::after {
		content: '';
		position: absolute;
		inset: 0;
		background: url('/grain.png');
		mix-blend-mode: overlay;
		opacity: 0.8;
		mask-image: linear-gradient(#000 60%, transparent);
	}
	header {
		min-height: 56px;
		margin-top: 8px;
		display: flex;
		align-items: center;
		gap: 12px;
		color: #fff;
	}
	header h1 {
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	header {
		--fokus: #fff;
	}
	@media (hover: hover) {
		header :global(.bulat:hover) {
			background: rgb(255 255 255 / 0.3);
		}
	}
	header :global(.bulat) {
		position: relative;
		width: 44px;
		height: 44px;
		flex: none;
		border-radius: 22px;
		border: 1px solid var(--tepi-hero);
		background: rgb(255 255 255 / 0.18);
		transition: background 0.15s;
		box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.3);
		color: #fff;
		display: grid;
		place-items: center;
		cursor: pointer;
	}
	main {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
	}
	footer {
		position: sticky;
		bottom: 0;
		margin: 0 -16px;
		padding: 16px 16px calc(12px + env(safe-area-inset-bottom));
		margin-bottom: calc(-20px - env(safe-area-inset-bottom));
		background: linear-gradient(transparent, var(--bg) 16px);
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.tab footer {
		bottom: var(--tab-ruang);
		margin-bottom: -12px;
		padding-bottom: 12px;
	}
	/* Desktop: menu ada di samping, lihat +layout.svelte. */
	@media (min-width: 900px) {
		.layar,
		.layar.tab {
			max-width: none;
			padding: 16px 40px 32px 292px;
		}
		.hero {
			width: 100%;
		}
		header,
		main,
		footer {
			width: 100%;
			max-width: 640px;
			margin-inline: auto;
		}
		.dua > :is(header, main, footer) {
			max-width: 1000px;
		}
		.dua main {
			flex: none;
			display: grid;
			grid-template-columns: minmax(0, 400px) minmax(0, 1fr);
			align-items: start;
			gap: 48px;
		}
		footer,
		.tab footer {
			bottom: 0;
			margin-bottom: -32px;
			padding: 16px 0 24px;
		}
		.dua footer {
			margin-top: auto;
		}
		.dua footer :global(.tombol) {
			max-width: 400px;
		}
	}
</style>
