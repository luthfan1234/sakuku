<script lang="ts">
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	import HeroAngka from '#lib/components/HeroAngka.svelte';
	import Layar from '#lib/components/Layar.svelte';
	import Lembar from '#lib/components/Lembar.svelte';
	import Nominal from '#lib/components/Nominal.svelte';
	import Tanggal from '#lib/components/Tanggal.svelte';
	import { formatDate } from '#lib/domain/date.js';
	import { formatRupiah } from '#lib/domain/money.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const t = $derived(data.transaction);
	let amount = $state<number | null>(untrack(() => data.transaction.amount));
	let accountId = $state(untrack(() => data.transaction.accountId));
	let toId = $state(untrack(() => data.transaction.toAccountId ?? ''));
	let occurredOn = $state(untrack(() => data.transaction.occurredOn));
	let sheet = $state<ReturnType<typeof Lembar>>();

	// Akun, kategori, atau dana yang sudah diarsipkan tetap muncul kalau dipakai transaksi ini.
	const withOld = <T extends { id: string; name: string }>(list: T[], id: string | null, name: string | null) =>
		id && name && !list.some((x) => x.id === id) ? [...list, { id, name }] : list;
	const accounts = $derived(withOld(withOld(data.accounts, t.accountId, t.account), t.toAccountId, t.toAccount));
	const categories = $derived(withOld(data.categories.filter((c) => c.kind === t.type), t.categoryId, t.category));
	const goals = $derived(
		withOld(
			data.goals.filter((g) => (t.type === 'transfer' ? g.accountId === accountId || g.accountId === toId : g.kind === 'wish')),
			t.goalId,
			t.goal
		)
	);
	const label = { expense: 'Pengeluaran', income: 'Pemasukan', transfer: 'Transfer', adjustment: 'Penyesuaian saldo' };
</script>

{#snippet kaki()}
	{#if form?.message}<p class="salah sub tebal" role="alert">{form.message}</p>{/if}
	{#if t.type !== 'adjustment'}<button class="tombol" form="ubah">Simpan</button>{/if}
	<button class="tombol-teks salah" onclick={() => sheet?.open()}>Hapus</button>
{/snippet}

<Layar title={label[t.type]} back="/transaksi" footer={kaki}>
	<HeroAngka label={formatDate(t.occurredOn)} value={formatRupiah(t.amount)} note={t.account + (t.toAccount ? ` ke ${t.toAccount}` : '')} />
	{#if t.type !== 'adjustment'}
		<form id="ubah" class="isian-grup" method="POST" action="?/save" {@attach enhance(() => ({ update }) => update({ reset: false }))}>
			<label class="isian">Nominal<Nominal name="amount" bind:value={amount} required /></label>
			<label class="isian">Catatan<input name="note" value={t.note} maxlength="200" placeholder="Tanpa catatan" /></label>
			<Tanggal label="Tanggal" name="occurredOn" bind:value={occurredOn} />
			{#if t.type !== 'transfer'}
				<label class="isian">
					Kategori
					<select name="categoryId" value={t.categoryId}>
						{#each categories as c (c.id)}<option value={c.id}>{c.name}</option>{/each}
					</select>
				</label>
			{/if}
			<label class="isian">
				{t.type === 'transfer' ? 'Dari akun' : 'Akun'}
				<select name="accountId" bind:value={accountId}>
					{#each accounts as a (a.id)}<option value={a.id}>{a.name}</option>{/each}
				</select>
			</label>
			{#if t.type === 'transfer'}
				<label class="isian">
					Ke akun
					<select name="toAccountId" bind:value={toId}>
						{#each accounts as a (a.id)}<option value={a.id}>{a.name}</option>{/each}
					</select>
				</label>
			{/if}
			{#if t.type !== 'income' && goals.length}
				<label class="isian">
					Dana
					<select name="goalId" value={t.goalId ?? ''}>
						<option value="">Tidak ada</option>
						{#each goals as g (g.id)}<option value={g.id}>{g.name}</option>{/each}
					</select>
				</label>
			{/if}
		</form>
	{/if}
</Layar>

<Lembar bind:this={sheet} label="Hapus transaksi">
	<h2 class="title">Hapus transaksi ini?</h2>
	<p>{formatRupiah(t.amount)} akan hilang dari riwayat dan saldo dihitung ulang. Ini tidak bisa dibatalkan.</p>
	<form method="POST" action="?/delete" {@attach enhance()}><button class="tombol">Hapus</button></form>
	<button class="tombol-teks" onclick={() => sheet?.close()}>Batal</button>
</Lembar>

<style>
	#ubah {
		margin-top: 70px;
	}
</style>
