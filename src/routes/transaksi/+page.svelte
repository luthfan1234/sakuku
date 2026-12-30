<script lang="ts">
	import { rupiah } from '#lib/client/privacy.svelte.js';
	import { goto } from '$app/navigation';
	import { untrack } from 'svelte';
	import Baris from '#lib/components/Baris.svelte';
	import Chip from '#lib/components/Chip.svelte';
	import HeroAngka from '#lib/components/HeroAngka.svelte';
	import Ikon from '#lib/components/Ikon.svelte';
	import KartuMelayang from '#lib/components/KartuMelayang.svelte';
	import Layar from '#lib/components/Layar.svelte';
	import Mata from '#lib/components/Mata.svelte';
	import { formatDate } from '#lib/domain/date.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	type Item = (typeof data.transactions)[number];

	let query = $state(untrack(() => data.query));
	let timer: ReturnType<typeof setTimeout> | undefined;

	const days = $derived(Object.entries(Object.groupBy(data.transactions, (t) => t.occurredOn)));
	const address = (type: string, cari: string, jumlah?: number) => {
		const p = new URLSearchParams();
		if (type !== 'all') p.set('jenis', type);
		if (cari.trim()) p.set('cari', cari.trim());
		if (jumlah) p.set('jumlah', String(jumlah));
		return `/transaksi?${p}`;
	};
	function search() {
		clearTimeout(timer);
		timer = setTimeout(() => goto(address(data.type, query), { replace: true, reset: false }), 250);
	}

	const name = (t: Item) => t.note ?? t.category ?? (t.type === 'transfer' ? (t.goal ? `Dana ${t.goal}` : 'Transfer') : 'Penyesuaian saldo');
	const sub = (t: Item) =>
		[t.note ? t.category : null, t.toAccount ? `${t.account} ke ${t.toAccount}` : t.account, t.goal && (t.note || t.type === 'expense') ? `dana ${t.goal}` : null]
			.filter(Boolean)
			.join(', ');
	const amount = (t: Item) => (t.type === 'expense' ? rupiah(-t.amount) : t.type === 'income' ? `+${rupiah(t.amount)}` : rupiah(t.amount));
</script>

{#snippet kaki()}
	<label class="cari">
		<Ikon name="find" />
		<input type="search" aria-label="Cari transaksi" placeholder="Cari catatan, kategori, atau akun" bind:value={query} oninput={search} />
	</label>
{/snippet}

<Layar title="Riwayat" back="/ringkasan" footer={kaki}>
	{#snippet actions()}<Mata />{/snippet}
	<HeroAngka label="Keluar minggu ini" value={rupiah(data.week.total)} />
	{#if data.week.top}
		<div class="sorot">
			<KartuMelayang>
				<p class="sub redup">Paling banyak untuk {data.week.top.name}</p>
				<p class="title">{rupiah(data.week.top.total)}</p>
			</KartuMelayang>
		</div>
	{/if}
	<div class="saring">
		<Chip
			label="Saring transaksi"
			items={[
				{ value: 'all', label: 'Semua' },
				{ value: 'expense', label: 'Keluar' },
				{ value: 'income', label: 'Masuk' },
				{ value: 'transfer', label: 'Transfer' }
			]}
			value={data.type}
			onpick={(v) => goto(address(v, query), { replace: true, reset: false })}
		/>
	</div>

	{#each days as [day, items] (day)}
		<h2 class="title">{formatDate(day)}</h2>
		{#each items ?? [] as t (t.id)}
			<a class="tautan" href="/transaksi/{t.id}">
				<Baris
					garis={false}
					name={name(t)}
					sub={sub(t)}
					icon={t.icon ?? (t.type === 'transfer' ? 'swap' : t.type === 'adjustment' ? 'chart' : 'dots')}
					value={amount(t)}
				/>
			</a>
		{/each}
	{:else}
		<div class="kosong">
			<h2 class="title">{data.query || data.type !== 'all' ? 'Tidak ada yang cocok' : 'Belum ada transaksi'}</h2>
			{#if data.query || data.type !== 'all'}<p>Coba kata atau jenis lain.</p>{:else}<p><a href="/">Catat yang pertama</a></p>{/if}
		</div>
	{/each}
	{#if data.more}<a class="tombol-teks lagi" href={address(data.type, data.query, data.more)} data-sveltekit-noscroll>Tampilkan lebih banyak</a>{/if}
</Layar>

<style>
	.sorot {
		margin: 20px 4px 0;
		align-self: flex-end;
	}
	.saring {
		margin: 28px 0 8px;
	}
	h2.title {
		margin: 12px 0 2px;
	}
	.tautan {
		text-decoration: none;
	}
	.kosong {
		margin-top: 24px;
	}
	.cari {
		height: 52px;
		padding: 0 18px;
		border-radius: 26px;
		background: var(--field);
		color: var(--ink2);
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.cari:focus-within {
		box-shadow: 0 0 0 2px var(--blue);
	}
	.cari input {
		flex: 1;
		min-width: 0;
		height: 44px;
		border: 0;
		outline: 0;
		background: none;
		color: var(--ink);
		appearance: none;
	}
	.lagi {
		display: grid;
		place-items: center;
		text-decoration: none;
	}
</style>
