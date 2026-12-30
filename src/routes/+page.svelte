<script lang="ts">
	import { angka, rupiah } from '#lib/client/privacy.svelte.js';
	import { goto, refreshAll } from '$app/navigation';
	import { photo, request } from '#lib/client/api.js';
	import { newId } from '#lib/client/id.js';
	import Chip from '#lib/components/Chip.svelte';
	import Ikon from '#lib/components/Ikon.svelte';
	import Layar from '#lib/components/Layar.svelte';
	import Numpad from '#lib/components/Numpad.svelte';
	import PembelianBesar from '#lib/components/PembelianBesar.svelte';
	import Tanggal from '#lib/components/Tanggal.svelte';
	import Suara from '#lib/components/Suara.svelte';
	import { formatShortDate, today } from '#lib/domain/date.js';
	import { BIG_PURCHASE, appendDigits, formatNumber, formatRupiah } from '#lib/domain/money.js';
	import type { VoiceResult } from '#lib/domain/voice.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	type Type = 'expense' | 'income' | 'transfer';
	type Category = (typeof data.categories)[number];

	const types: { value: Type; label: string }[] = [
		{ value: 'expense', label: 'Keluar' },
		{ value: 'income', label: 'Masuk' },
		{ value: 'transfer', label: 'Transfer' }
	];

	let id = $state(newId());
	let type = $state<Type>('expense');
	let amount = $state(0);
	// null berarti hari ini, supaya tetap benar jika aplikasi dibiarkan terbuka melewati tengah malam.
	let date = $state<string | null>(null);
	let pickedAccount = $state<string | null>(null);
	let pickedTo = $state<string | null>(null);
	let goalId = $state('');
	let saving = $state(false);
	let error = $state('');

	type Toast = { id: string; text: string; detail: string };
	let toast = $state<Toast | null>(null);
	let noting = $state(false);
	let note = $state('');
	let toastTimer: ReturnType<typeof setTimeout> | undefined;

	let guard = $state<ReturnType<typeof PembelianBesar>>();
	let pending: Category | null = null;

	let voice = $state<ReturnType<typeof Suara>>();
	// Isian dari suara yang belum tersimpan. `hint` kosong berarti hasilnya sudah yakin.
	let spoken = $state<{ note: string | null; hint: string } | null>(null);

	const accountId = $derived(pickedAccount ?? data.lastAccountId ?? data.accounts[0]?.id ?? '');
	const others = $derived(data.accounts.filter((a) => a.id !== accountId));
	const toId = $derived(others.find((a) => a.id === pickedTo)?.id ?? others[0]?.id ?? '');
	const shown = $derived(data.categories.filter((c) => c.kind === type));
	const transferGoals = $derived(data.goals.filter((g) => g.accountId === accountId || g.accountId === toId));

	function setAmount(next: number) {
		amount = next;
		if (next === 0) spoken = null;
	}

	/** Hasil yang yakin langsung disimpan. Selain itu hanya mengisi layar. */
	function applyVoice(result: VoiceResult) {
		if (saving) return;
		const found = data.categories.find((c) => c.id === result.categoryId);
		type = result.type;
		amount = result.amount ?? 0;
		date = result.date === today() ? null : result.date;
		pickedAccount = result.accountId;
		pickedTo = result.toAccountId;
		if (type === 'transfer' && accountId === pickedTo) pickedAccount = others[0]?.id ?? null;
		goalId = '';
		error = '';
		spoken = { note: result.note, hint: '' };
		if (result.sure && type === 'transfer') save(null, null);
		else if (result.sure && found) pickCategory(found);
		else {
			const last = type === 'transfer' ? 'ketuk Simpan' : `ketuk ${found?.name ?? 'kategorinya'}`;
			spoken.hint = amount ? `Cek dulu, lalu ${last}.` : `Nominalnya belum jelas. Ketik dulu, lalu ${last}.`;
		}
	}

	function pickCategory(category: Category) {
		if (saving || amount === 0) return;
		if (type === 'expense' && amount >= BIG_PURCHASE) {
			pending = category;
			guard?.ask(amount, category.name);
		} else save(category, null);
	}

	async function save(category: Category | null, goal: string | null) {
		if (saving || amount === 0) return;
		saving = true;
		error = '';
		const sent = {
			id,
			type,
			amount,
			occurredOn: date ?? today(),
			accountId,
			toAccountId: type === 'transfer' ? toId : null,
			categoryId: category?.id ?? null,
			goalId: goal,
			note: spoken?.note ?? null
		};
		// Dari suara, akun dan tanggalnya ikut ditulis supaya salah dengar cepat ketahuan.
		const heard = spoken
			? [date && formatShortDate(date), data.accounts.find((a) => a.id === accountId)?.name].filter(Boolean).join(', ')
			: '';
		try {
			const response = await request('/api/transactions', 'POST', sent);
			const result = await response.json();
			if (!response.ok) {
				if (response.status === 409) id = newId();
				error = result.message ?? 'Belum tersimpan. Coba lagi.';
				return;
			}
			showToast({
				id: sent.id,
				text: `${category?.name ?? 'Transfer'} ${formatRupiah(sent.amount)} tersimpan`,
				detail: [
					heard,
					result.remaining == null
						? ''
						: result.remaining < 0
							? `Lewat anggaran ${rupiah(-result.remaining)}`
							: `Sisa anggaran ${rupiah(result.remaining)}`
				]
					.filter(Boolean)
					.join(' · ')
			});
			note = sent.note ?? '';
			id = newId();
			setAmount(0);
			date = null;
			pickedAccount = null;
			goalId = '';
			type = 'expense';
		} catch {
			error = 'Belum tersimpan. Periksa koneksi, lalu coba lagi.';
			return;
		} finally {
			saving = false;
		}
		await refreshAll().catch(() => {});
	}

	function showToast(next: Toast) {
		toast = next;
		noting = false;
		note = '';
		clearTimeout(toastTimer);
		toastTimer = setTimeout(() => (toast = null), 5000);
	}

	async function undo() {
		if (!toast) return;
		const target = toast;
		clearTimeout(toastTimer);
		try {
			const response = await request(`/api/transactions/${target.id}?urungkan`, 'DELETE');
			if (!response.ok) throw new Error();
			await refreshAll();
		} catch {
			error = 'Gagal mengurungkan. Hapus lewat Riwayat.';
		}
		toast = null;
	}

	async function saveNote(event: SubmitEvent) {
		event.preventDefault();
		if (!toast) return;
		try {
			const response = await request(`/api/transactions/${toast.id}`, 'PATCH', { note });
			if (!response.ok) throw new Error();
			toast = null;
		} catch {
			error = 'Catatan belum tersimpan. Coba lagi.';
		}
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return;
		if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return;
		if (/^\d$/.test(event.key)) setAmount(appendDigits(amount, event.key));
		else if (event.key === 'Backspace') setAmount(Math.floor(amount / 10));
	}
</script>

<svelte:window {onkeydown} />

{#if data.accounts.length === 0 || data.categories.length === 0}
	<Layar title="Catat" tab>
		<div class="kartu mulai">
			<h2 class="title">Mulai mencatat</h2>
			<p class="redup">Buat minimal satu akun dan satu kategori dulu.</p>
			<a class="tombol" href={data.accounts.length === 0 ? '/pengaturan/akun' : '/pengaturan/kategori'}>
				{data.accounts.length === 0 ? 'Buat akun' : 'Buat kategori'}
			</a>
		</div>
	</Layar>
{:else}
	<Layar title="Catat" tab penuh dua>
		{#snippet actions()}
			<a class="bulat" href="/tunggu" aria-label={data.waiting ? `${data.waiting} menunggu konfirmasi` : 'Tidak ada yang menunggu'}>
				<Ikon name="bell" />
				{#if data.waiting}<span class="jumlah caption">{data.waiting > 99 ? '99+' : data.waiting}</span>{/if}
			</a>
			{#if data.canScan}
				<label class="bulat">
					<span class="sr">Foto struk</span>
					<Ikon name="cam" />
					<input
						class="sr"
						type="file"
						accept="image/*"
						onchange={(e) => {
							photo.file = e.currentTarget.files?.[0] ?? null;
							if (photo.file) goto('/struk');
						}}
					/>
				</label>
			{/if}
		{/snippet}

		<div class="kolom kiri">
		<div class="jenis">
			<Chip
				menyatu
				items={types}
				bind:value={type}
				label="Jenis transaksi"
				onpick={() => {
					goalId = '';
					error = '';
				}}
			/>
		</div>

		<p class="nominal" aria-live="polite"><span class="title">Rp</span> <strong class={amount > 99_999_999 ? 'display' : 'jumbo'}>{formatNumber(amount)}</strong><span class="kursor" aria-hidden="true"></span></p>

		<div class="kapan">
			<Tanggal pil label="Tanggal" bind:value={() => date ?? today(), (v) => (date = v === today() ? null : v)} />
			<label class="pilih">
				<span class="sr">{type === 'transfer' ? 'Dari akun' : 'Akun'}</span>
				<span class="sub tebal" aria-hidden="true">{type === 'transfer' ? 'Dari ' : ''}{data.accounts.find((a) => a.id === accountId)?.name}</span>
				<select bind:value={() => accountId, (v) => (pickedAccount = v)}>
					{#each data.accounts as a (a.id)}<option value={a.id}>{a.name}</option>{/each}
				</select>
			</label>
			<button class="mik" aria-label="Catat dengan suara" disabled={saving} onclick={() => voice?.open()}><Ikon name="mic" /></button>
		</div>

		{#if spoken?.hint}
			<p class="kartu cek sub" role="status"><strong class="tebal">{spoken.hint}</strong>{#if spoken.note}<br />{spoken.note}{/if}</p>
		{/if}
		{#if error}<p class="kartu gagal sub tebal" role="alert">{error}</p>{/if}

		{#if type === 'transfer'}
			<div class="transfer">
				{#if others.length === 0}
					<p>Transfer butuh dua akun. <a href="/pengaturan/akun">Tambah akun</a></p>
				{:else}
					<label class="isian">
						Ke akun
						<select bind:value={() => toId, (v) => (pickedTo = v)}>
							{#each others as a (a.id)}<option value={a.id}>{a.name}</option>{/each}
						</select>
					</label>
					{#if transferGoals.length > 0}
						<label class="isian">
							Untuk dana
							<select bind:value={goalId}>
								<option value="">Tidak ada</option>
								{#each transferGoals as g (g.id)}
									<option value={g.id}>{g.accountId === toId ? 'Setor ke' : 'Kurangi'} {g.name}</option>
								{/each}
							</select>
						</label>
						<p class="sub redup">Mencairkan dana untuk belanja? Pilih “Tidak ada”. Dananya berkurang saat belanjanya dicatat.</p>
					{/if}
					<button
						class="tombol"
						disabled={amount === 0 || saving}
						onclick={() => save(null, transferGoals.some((g) => g.id === goalId) ? goalId : null)}
					>
						{saving ? 'Menyimpan…' : 'Simpan'}
					</button>
				{/if}
			</div>
		{:else}
			<div class="kategori" aria-busy={saving}>
				{#each shown as c (c.id)}
					<button disabled={amount === 0 || saving} onclick={() => pickCategory(c)}>
						<span class="bulatan"><Ikon name={c.icon} isi size={24} /></span>
						<span class="sub tebal nama">{c.name}</span>
						<span class={['caption angka', { redup: c.remaining == null || c.remaining >= 0, tebal: c.remaining != null && c.remaining < 0 }]}>
							{c.remaining == null ? (type === 'expense' ? 'tanpa batas' : '') : `${c.remaining < 0 ? 'lewat' : 'sisa'} ${angka(c.remaining)}`}
						</span>
					</button>
				{:else}
					<p>Belum ada kategori. <a href="/pengaturan/kategori">Tambah kategori</a></p>
				{/each}
			</div>
		{/if}

		</div>
		<div class="bawah">
			{#if toast}
				<div class="pesan sub" role="status">
					{#if noting}
						<form onsubmit={saveNote}>
							<!-- svelte-ignore a11y_autofocus -->
							<input aria-label="Catatan" placeholder="Catatan" maxlength="200" bind:value={note} autofocus />
							<button class="tebal">Simpan</button>
						</form>
					{:else}
						<p><strong class="tebal">{toast.text}</strong>{#if toast.detail}<br /><span class="angka">{toast.detail}</span>{/if}</p>
						<div>
							<button
								class="tebal"
								onclick={() => {
									clearTimeout(toastTimer);
									noting = true;
								}}>Catatan</button
							>
							<button class="tebal" onclick={undo}>Urungkan</button>
						</div>
					{/if}
				</div>
			{/if}
			<Numpad
				onDigits={(d) => setAmount(appendDigits(amount, d))}
				onBackspace={() => setAmount(Math.floor(amount / 10))}
				onClear={() => setAmount(0)}
			/>
		</div>
	</Layar>
	<Suara bind:this={voice} onresult={applyVoice} />
	<PembelianBesar bind:this={guard} goals={data.goals} onpick={(goal) => save(pending, goal)} />
{/if}

<style>
	.mulai {
		margin-top: 24px;
		display: grid;
		gap: 12px;
	}
	.jumlah {
		position: absolute;
		right: -3px;
		top: -4px;
		min-width: 20px;
		padding: 2px 5px;
		border-radius: 10px;
		background: var(--chip-on);
		color: var(--chip-on-ink);
		text-align: center;
	}
	label.bulat:focus-within {
		outline: 2px solid #fff;
		outline-offset: 2px;
	}
	.jenis {
		margin-top: 4px;
		display: flex;
		justify-content: center;
	}
	.nominal {
		margin: 14px 0 8px;
		text-align: center;
		color: #fff;
		white-space: nowrap;
	}
	.kursor {
		display: inline-block;
		width: 2px;
		height: 36px;
		margin-left: 5px;
		border-radius: 1px;
		background: currentColor;
		animation: kedip 1.1s steps(1) infinite;
	}
	@keyframes kedip {
		50% {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.kursor {
			animation: none;
		}
	}
	/* Layar pendek: beri ruang untuk kategori. */
	@media (max-height: 700px) {
		.nominal {
			margin: 6px 0 4px;
		}
		.nominal .jumbo {
			font-size: 40px;
			line-height: 44px;
		}
	}
	.nominal .title {
		font-weight: 400;
	}
	.kapan {
		--fokus: #fff;
		display: flex;
		justify-content: center;
		gap: 8px;
	}
	.pilih {
		position: relative;
		max-width: 60%;
		height: 44px;
		padding: 0 18px;
		border-radius: 22px;
		background: var(--pill);
		color: #fff;
		box-shadow: inset 0 0 0 1px var(--tepi-hero);
		display: flex;
		align-items: center;
	}
	.mik {
		flex: none;
		width: 44px;
		height: 44px;
		border-radius: 22px;
		background: var(--pill);
		color: #fff;
		box-shadow: inset 0 0 0 1px var(--tepi-hero);
		display: grid;
		place-items: center;
	}
	.pilih .sub {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.pilih select {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		opacity: 0;
	}
	/* Garisnya di dalam pil, karena isian aslinya tidak terlihat. */
	.pilih:has(:focus-visible) {
		box-shadow: inset 0 0 0 2px #fff;
	}
	@media (hover: hover) {
		.pilih:hover,
		.mik:not(:disabled):hover {
			box-shadow: inset 0 0 0 1.5px rgb(255 255 255 / 0.75);
		}
		.kategori button:not(:disabled):hover .bulatan {
			background: var(--kaca-tebal);
		}
	}
	.kategori button:focus-visible {
		outline: 0;
	}
	.kategori button:focus-visible .bulatan {
		background: var(--blue);
		color: var(--bg);
	}
	.cek,
	.gagal {
		margin-top: 10px;
		padding: 10px 16px;
		overflow-wrap: anywhere;
	}
	.gagal {
		color: var(--bad);
	}
	.kategori {
		flex: 1;
		min-height: 0;
		margin: 8px 0 4px;
		overflow-y: auto;
		scrollbar-width: none;
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		grid-auto-rows: 100px;
		align-content: safe center;
	}
	.kategori button {
		min-width: 0;
		border-radius: 22px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
	}
	.kategori button:disabled {
		opacity: 1;
	}
	.kategori button:disabled .bulatan {
		opacity: 0.6;
	}
	.kategori p {
		grid-column: 1 / -1;
		text-align: center;
	}
	.bulatan {
		width: 48px;
		height: 48px;
		margin-bottom: 5px;
		border-radius: 24px;
		border: 1px solid var(--tepi);
		background: var(--kaca);
		color: var(--blue);
		box-shadow: var(--kilau), 0 6px 18px rgba(14, 60, 170, 0.12);
		display: grid;
		place-items: center;
	}
	.kategori button:active .bulatan {
		background: var(--blue);
		color: var(--bg);
	}
	.nama {
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.transfer {
		flex: 1;
		min-height: 0;
		margin-top: 12px;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.transfer .isian {
		flex: none;
	}
	.kiri {
		flex: 1;
		min-height: 0;
	}
	.bawah {
		position: relative;
		margin: 0 -8px;
		padding: 8px;
		border: 1px solid var(--tepi);
		border-radius: 34px;
		background: var(--kaca);
		box-shadow: var(--kilau), 0 -6px 28px rgba(14, 60, 170, 0.1);
	}
	.pesan {
		position: absolute;
		inset: auto 0 calc(100% + 8px);
		padding: 10px 6px 10px 18px;
		border-radius: 20px;
		background: var(--btn);
		box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.22), 0 8px 24px rgb(14 60 170 / 0.25);
		color: var(--btn-ink);
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
	.pesan div {
		display: flex;
		flex: none;
	}
	.pesan button {
		min-height: 44px;
		padding: 0 10px;
		font-size: 14px;
		line-height: 20px;
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.pesan form {
		flex: 1;
		display: flex;
	}
	.pesan input {
		flex: 1;
		min-width: 0;
		height: 44px;
		padding: 0 16px;
		border: 0;
		border-radius: 22px;
		outline: 0;
		background: rgb(255 255 255 / 0.16);
		color: inherit;
	}
	.pesan input:focus {
		box-shadow: inset 0 0 0 1.5px rgb(255 255 255 / 0.75);
	}
	.pesan form {
		margin-left: -8px;
	}
	.pesan button:focus-visible {
		outline-color: #fff;
		outline-offset: -4px;
	}
	.pesan ::placeholder {
		color: inherit;
		opacity: 0.75;
	}
	@media (min-width: 900px) {
		.kategori {
			margin-top: 24px;
			overflow: visible;
		}
		.bawah {
			max-width: 400px;
			margin: 4px 0 0;
		}
		.pesan {
			inset: calc(100% + 12px) 0 auto;
		}
	}
</style>
