<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import { onMount, tick } from 'svelte';
	import { readHidden } from '#lib/client/privacy.svelte.js';
	import Ikon from '#lib/components/Ikon.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const tabs = [
		{ href: '/', label: 'Catat', icon: 'pen', isi: ['/tunggu', '/struk'] },
		{ href: '/anggaran', label: 'Anggaran', icon: 'pie', isi: [] },
		{ href: '/dana', label: 'Dana', icon: 'flag', isi: ['/dana'] },
		{ href: '/ringkasan', label: 'Ringkasan', icon: 'bars', isi: ['/transaksi', '/pengaturan'] }
	];
	onMount(async () => {
		readHidden();
		await tick();
		delete document.documentElement.dataset.sembunyi;
	});
	const path = $derived(page.url.pathname);
	const utama = $derived(tabs.some((t) => t.href === path));
</script>

{@render children()}

{#if path !== '/login'}
	<!-- Di HP hanya tampil di empat layar utama. Di desktop selalu tampil di samping. -->
	<nav aria-label="Utama" class={{ utama }}>
		{#each tabs as t (t.href)}
			{const on = $derived(path === t.href || t.isi.some((p) => path.startsWith(p)))}
			<a class="caption" href={t.href} aria-current={path === t.href ? 'page' : on ? 'true' : undefined}><Ikon name={t.icon} isi={on} />{t.label}</a>
		{/each}
	</nav>
{/if}

<style>
	nav {
		position: fixed;
		z-index: 1;
		inset: auto 16px var(--tab-bawah);
		max-width: 448px;
		height: var(--tab-tinggi);
		margin: 0 auto;
		padding: 4px;
		border: 1px solid var(--tepi);
		border-radius: 30px;
		background: var(--kaca-tebal);
		-webkit-backdrop-filter: var(--buram);
		backdrop-filter: var(--buram);
		box-shadow: var(--kilau), 0 8px 28px rgba(14, 40, 110, 0.18);
		display: flex;
	}
	a {
		flex: 1;
		border-radius: 26px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		color: var(--tab);
		text-decoration: none;
	}
	a[aria-current] {
		background: var(--kaca-aktif);
		color: var(--ink);
	}
	@media (max-width: 899.9px) {
		nav:not(.utama) {
			display: none;
		}
	}
	@media (min-width: 900px) {
		nav {
			inset: 20px auto 20px 20px;
			width: 232px;
			height: auto;
			margin: 0;
			padding: 12px;
			border-radius: 28px;
			flex-direction: column;
			gap: 4px;
		}
		a {
			flex: none;
			height: 48px;
			padding: 0 16px;
			border-radius: 24px;
			flex-direction: row;
			justify-content: flex-start;
			gap: 12px;
			color: var(--ink2);
			font: 600 16px/22px var(--teks);
		}
		a:hover {
			background: var(--kaca-tombol);
		}
		a[aria-current] {
			background: var(--kaca-aktif);
		}
	}
</style>
