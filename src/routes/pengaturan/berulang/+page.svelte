<script lang="ts">
	import { rupiah } from '#lib/client/privacy.svelte.js';
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	import Baris from '#lib/components/Baris.svelte';
	import HeroAngka from '#lib/components/HeroAngka.svelte';
	import Layar from '#lib/components/Layar.svelte';
	import Lembar from '#lib/components/Lembar.svelte';
	import Nominal from '#lib/components/Nominal.svelte';
	import Tanggal from '#lib/components/Tanggal.svelte';
	import { formatDateInline } from '#lib/domain/date.js';
	import { formatRupiah } from '#lib/domain/money.js';
	import { frequencyLabel } from '#lib/domain/schedule.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	type Item = (typeof data.items)[number];

	const items = $derived(data.items.filter((r) => !r.ended));
	const running = $derived(items.filter((r) => !r.pausedAt));

	let sheet = $state<ReturnType<typeof Lembar>>();
	let editing = $state<Item | null>(null);
	let type = $state<'expense' | 'income' | 'transfer'>('expense');
	let from = $state(untrack(() => data.accounts[0]?.id ?? ''));
	let pickedTo = $state('');
	let amount = $state<number | null>(null);
	let startDate = $state(untrack(() => data.today));
	let shown = $state(false);
	const others = $derived(data.accounts.filter((a) => a.id !== from));
	const to = $derived(others.find((a) => a.id === pickedTo)?.id ?? others[0]?.id ?? '');
	const goals = $derived(data.goals.filter((g) => g.accountId === to));

	function open(item: Item | null) {
		editing = item;
		amount = null;
		startDate = data.today;
		shown = false;
		sheet?.open();
	}
	const submit = enhance(() => async ({ result, update }) => {
		shown = true;
		await update({ reset: result.type === 'success' });
		if (result.type === 'success') sheet?.close();
	});
	const icon = (r: Item) => data.categories.find((c) => c.id === r.categoryId)?.icon ?? (r.type === 'transfer' ? 'swap' : 'repeat');
</script>

{#snippet kaki()}<button class="tombol" onclick={() => open(null)} disabled={data.accounts.length === 0}>Tambah jadwal</button>{/snippet}

<Layar title="Transaksi berulang" back="/pengaturan" footer={kaki}>
	<HeroAngka label="Jadwal berjalan" value={String(running.length)} note={running[0] ? `Berikutnya ${running[0].name}, ${formatDateInline(running[0].nextDate)}` : undefined} />
	<div class="daftar">
		{#each items as r, i (r.id)}
			<Baris
				garis={i > 0}
				name={r.name}
				icon={icon(r)}
				value={rupiah(r.type === 'expense' ? -r.amount : r.amount)}
				sub={r.pausedAt ? 'Dijeda' : `${frequencyLabel[r.frequency]}, berikutnya ${formatDateInline(r.nextDate)}${r.autoPost ? ', otomatis' : ''}`}
				onclick={() => open(r)}
			/>
		{:else}
			<p>Belum ada jadwal. Cocok untuk gaji, langganan, dan investasi rutin.</p>
		{/each}
	</div>
</Layar>

<Lembar bind:this={sheet} label={editing ? 'Jadwal' : 'Tambah jadwal'}>
	{#if editing}
		<h2 class="title">{editing.name}</h2>
		<p>
			{formatRupiah(editing.amount)}, {frequencyLabel[editing.frequency].toLowerCase()}.
			{editing.toAccount ? `${editing.account} ke ${editing.toAccount}` : `${editing.category}, ${editing.account}`}.
			{editing.autoPost ? 'Tercatat otomatis.' : 'Menunggu konfirmasimu di daftar tunggu.'}
		</p>
		<form method="POST" action="?/pause" {@attach submit}>
			<input type="hidden" name="id" value={editing.id} />
			<button class="tombol">{editing.pausedAt ? 'Lanjutkan' : 'Jeda'}</button>
		</form>
		<form method="POST" action="?/stop" {@attach submit}>
			<input type="hidden" name="id" value={editing.id} />
			<button class="tombol-teks salah penuh">Akhiri jadwal ini</button>
		</form>
	{:else}
		<h2 class="title">Tambah jadwal</h2>
		<form method="POST" action="?/add" {@attach submit}>
			<label class="isian">Nama<input name="name" maxlength="40" required placeholder="Misalnya gaji" /></label>
			<label class="isian">
				Jenis
				<select name="type" bind:value={type}>
					<option value="expense">Pengeluaran</option><option value="income">Pemasukan</option>
					{#if data.accounts.length > 1}<option value="transfer">Transfer atau investasi rutin</option>{/if}
				</select>
			</label>
			<label class="isian">Nominal<Nominal name="amount" bind:value={amount} required /></label>
			{#if type !== 'transfer'}
				<label class="isian">
					Kategori
					<select name="categoryId">{#each data.categories.filter((c) => c.kind === type) as c (c.id)}<option value={c.id}>{c.name}</option>{/each}</select>
				</label>
			{/if}
			<label class="isian">
				{type === 'transfer' ? 'Dari akun' : 'Akun'}
				<select name="accountId" bind:value={from}>{#each data.accounts as a (a.id)}<option value={a.id}>{a.name}</option>{/each}</select>
			</label>
			{#if type === 'transfer'}
				<label class="isian">
					Ke akun
					<select name="toAccountId" bind:value={() => to, (v) => (pickedTo = v)}>{#each others as a (a.id)}<option value={a.id}>{a.name}</option>{/each}</select>
				</label>
				{#if goals.length}
					<label class="isian">
						Untuk dana
						<select name="goalId"><option value="">Tidak ada</option>{#each goals as g (g.id)}<option value={g.id}>{g.name}</option>{/each}</select>
					</label>
				{/if}
			{/if}
			<div class="isian-dua">
			<label class="isian">
				Frekuensi
				<select name="frequency" value="monthly">{#each Object.entries(frequencyLabel) as [value, label] (value)}<option {value}>{label}</option>{/each}</select>
			</label>
			<Tanggal label="Mulai" name="startDate" bind:value={startDate} />
			</div>
			<label class="isian">Catat tanpa konfirmasi<input type="checkbox" name="autoPost" /></label>
			{#if shown && form?.message}<p class="salah sub tebal" role="alert">{form.message}</p>{/if}
			<button class="tombol">Tambah</button>
		</form>
	{/if}
	<button class="tombol-teks" onclick={() => sheet?.close()}>Batal</button>
</Lembar>

<style>
	.daftar {
		margin-top: 100px;
	}
	form {
		display: grid;
		gap: 8px;
	}
	form .tombol {
		margin-top: 8px;
	}
	.penuh {
		width: 100%;
	}
</style>
