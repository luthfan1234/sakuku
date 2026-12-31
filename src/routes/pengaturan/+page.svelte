<script lang="ts">
	import { onMount } from 'svelte';
	import { readTheme, setTheme, type Theme } from '#lib/client/theme.js';
	import Baris from '#lib/components/Baris.svelte';
	import Chip from '#lib/components/Chip.svelte';
	import HeroAngka from '#lib/components/HeroAngka.svelte';
	import Layar from '#lib/components/Layar.svelte';
	import { formatDateInline } from '#lib/domain/date.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let theme = $state<Theme>('auto');
	onMount(() => {
		theme = readTheme();
	});
	const items = $derived([
		{ name: 'Notifikasi Android', icon: 'phone', on: data.android },
		{ name: 'Notifikasi iPhone', icon: 'phone', on: data.iphone },
		{ name: 'Baca struk', icon: 'cam', on: data.receipt }
	]);
	const active = $derived(items.filter((i) => i.on).length);
	const missing = $derived(items.find((i) => !i.on));
</script>

{#snippet kaki()}
	<a class="tombol" href="/pengaturan/otomatis">{missing ? `Atur ${missing.name.replace(/^./, (c) => c.toLowerCase())}` : 'Lihat pengaturan otomatis'}</a>
	<form method="POST" action="?/logout"><button class="tombol-teks salah keluar">Keluar</button></form>
{/snippet}

<Layar title="Pengaturan" back="/ringkasan" footer={kaki}>
	<HeroAngka label="Catat otomatis" value={String(active)} unit="dari 3 aktif" />
	<section class="kartu">
		<h2 class="title">{missing ? `Tinggal ${missing.name.replace(/^./, (c) => c.toLowerCase())}` : 'Semua sudah aktif'}</h2>
		<div class="ruas" aria-hidden="true">{#each { length: 3 }, i (i)}<span class={{ on: i < active }}></span>{/each}</div>
		{#each items as i (i.name)}
			<Baris garis={false} name={i.name} icon={i.icon} value={i.on ? 'Aktif' : 'Belum diatur'} tone={i.on ? 'var(--ok)' : 'var(--warn)'} />
		{/each}
	</section>

	<h2 class="title data">Tampilan</h2>
	<Chip
		terang
		label="Tampilan"
		items={[{ value: 'auto', label: 'Ikuti perangkat' }, { value: 'light', label: 'Terang' }, { value: 'dark', label: 'Gelap' }]}
		bind:value={theme}
		onpick={setTheme}
	/>

	<h2 class="title data">Data</h2>
	<Baris garis={false} name="Akun" value={String(data.accounts)} href="/pengaturan/akun" />
	<Baris name="Kategori dan anggaran" value={String(data.categories)} href="/pengaturan/kategori" />
	<Baris name="Transaksi berulang" value={String(data.recurring)} href="/pengaturan/berulang" />
	{#if data.archived}<Baris name="Arsip" value={String(data.archived)} href="/pengaturan/arsip" />{/if}
	<a class="unduh" href="/ekspor.csv" download><span class="tebal">Ekspor CSV</span><span class="redup">Unduh</span></a>
	<a class="unduh" href="/backup.db" download>
		<span><span class="tebal">Backup lengkap</span><br /><span class="sub redup">{data.backup ? `Otomatis tiap hari, terakhir ${formatDateInline(data.backup)}` : 'Belum ada backup otomatis'}</span></span>
		<span class="redup">Unduh</span>
	</a>
</Layar>

<style>
	section {
		margin-top: 20px;
	}
	.ruas {
		margin: 12px 0 4px;
		display: flex;
		gap: 4px;
	}
	.ruas span {
		flex: 1;
		height: 10px;
		border-radius: 3px;
		background: var(--track);
	}
	.ruas .on {
		background: var(--blue);
	}
	.data {
		margin: 24px 0 8px;
	}
	.unduh {
		min-height: 56px;
		border-top: 1px solid var(--line);
		display: flex;
		align-items: center;
		justify-content: space-between;
		text-decoration: none;
	}
	.keluar {
		width: 100%;
	}
</style>
