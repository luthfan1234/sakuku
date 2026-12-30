<script lang="ts">
	import { angka, isHidden, rupiah } from '#lib/client/privacy.svelte.js';
	import { refreshAll } from '$app/navigation';
	import { request } from '#lib/client/api.js';
	import { newId } from '#lib/client/id.js';
	import Arsip from '#lib/components/Arsip.svelte';
	import Baris from '#lib/components/Baris.svelte';
	import HeroAngka from '#lib/components/HeroAngka.svelte';
	import Ikon from '#lib/components/Ikon.svelte';
	import Layar from '#lib/components/Layar.svelte';
	import Mata from '#lib/components/Mata.svelte';
	import Lembar from '#lib/components/Lembar.svelte';
	import Nominal from '#lib/components/Nominal.svelte';
	import Ruas from '#lib/components/Ruas.svelte';
	import { monthsToTarget } from '#lib/domain/balance.js';
	import { today } from '#lib/domain/date.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	type Goal = (typeof data.goals)[number];

	const percent = (saved: number, target: number) => Math.max(0, Math.min(100, Math.floor((saved / target) * 100)));
	const eta = (target: number, saved: number, monthly: number | null) => {
		const n = monthsToTarget(target, saved, monthly);
		return n === null ? '' : n === 0 ? 'Tercapai' : `${n} bulan lagi`;
	};

	let picked = $state<string | null>(null);
	const current = $derived(
		data.goals.find((g) => g.id === picked) ?? data.goals.find((g) => g.balance < g.target) ?? data.goals[0]
	);
	const step = (g: Goal) => Math.min(g.monthly ?? 0, Math.max(0, g.target - g.balance)) || null;

	const reached = $derived(data.assets ? percent(data.assets.saved, data.assets.target) : 0);
	const curve = 'M10 214C130 206 190 150 336 44';
	let path = $state<SVGPathElement>();
	const dot = $derived(path ? path.getPointAtLength((path.getTotalLength() * reached) / 100) : null);

	let sheet = $state<ReturnType<typeof Lembar>>();
	let amount = $state<number | null>(null);
	let from = $state('');
	let id = $state(newId());
	let busy = $state(false);
	let error = $state('');
	const sources = $derived(data.accounts.filter((a) => a.id !== current?.accountId));

	function deposit() {
		amount = step(current);
		from = sources.find((a) => a.id === data.lastAccountId)?.id ?? sources[0]?.id ?? '';
		id = newId();
		error = '';
		sheet?.open();
	}

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (busy || !amount) return;
		busy = true;
		error = '';
		try {
			const response = await request('/api/transactions', 'POST', {
				id, type: 'transfer', amount, occurredOn: today(), accountId: from, toAccountId: current.accountId, categoryId: null, goalId: current.id
			});
			if (!response.ok) {
				error = (await response.json()).message ?? 'Belum tersimpan. Coba lagi.';
				return;
			}
			sheet?.close();
			await refreshAll();
		} catch {
			error = 'Belum tersimpan. Periksa koneksi, lalu coba lagi.';
		} finally {
			busy = false;
		}
	}
</script>

{#snippet kaki()}
	{#if current && current.balance < current.target}
		<button class="tombol" onclick={deposit}>
			{step(current) && !isHidden() ? `Setor ${rupiah(step(current)!)} ke ${current.name}` : `Setor ke ${current.name}`}
		</button>
	{/if}
{/snippet}

<Layar title="Dana" tab dua footer={current && current.balance < current.target ? kaki : undefined}>
	{#snippet actions()}
		<Mata />
		{#if data.accounts.length}<a class="bulat" href="/dana/baru" aria-label="Buat dana"><Ikon name="plus" /></a>{/if}
	{/snippet}

	<div class="kolom">
	{#if data.assets}
		{const a = $derived(data.assets)}
		<HeroAngka label="Menuju {rupiah(a.target)}" value={rupiah(a.saved)} />
		<div class="jalan">
			<svg viewBox="0 0 361 240" role="img" aria-label="{reached} persen dari target aset">
				<path bind:this={path} d={curve} fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="16" stroke-linecap="round" />
				{#if reached > 0}
					<path d={curve} pathLength="100" stroke-dasharray="{reached} 200" fill="none" stroke="var(--blue)" stroke-width="16" stroke-linecap="round" />
				{/if}
				<path d="M336 44V0h-34l9 11-9 11h34" fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round" />
				{#if dot}<circle cx={dot.x} cy={dot.y} r="15" fill="#fff" /><circle cx={dot.x} cy={dot.y} r="7" fill="var(--blue)" />{/if}
			</svg>
			<span class="sub tebal kiri">{reached}% tercapai</span>
			<a class="sub tebal kanan" href="/dana/{a.id}">{eta(a.target, a.saved, a.monthly) || 'Ubah target'}</a>
		</div>
	{:else if data.accounts.length}
		<div class="kartu mulai">
			<h2 class="title">Tentukan target aset</h2>
			<p class="redup">Satu angka jangka panjang untuk semua tabunganmu. Dana keinginan tidak ikut dihitung.</p>
			<a class="tombol" href="/dana/baru?jenis=assets">Buat target aset</a>
		</div>
	{:else}
		<div class="kartu mulai">
			<h2 class="title">Buat akun dulu</h2>
			<p class="redup">Dana perlu akun sebagai tempat menyimpan uangnya.</p>
			<a class="tombol" href="/pengaturan/akun">Buat akun</a>
		</div>
	{/if}

	{#each data.short as s (s.name)}
		<p class="kartu peringatan sub tebal">Saldo {s.name} kurang {rupiah(s.by)} untuk semua dana di dalamnya.</p>
	{/each}

	</div>
	<div class="kolom">
		{#each data.goals as g (g.id)}
			<div class="dana">
				<Baris
					name={g.name}
					icon={g.kind === 'emergency' ? 'shield' : 'flag'}
					iconOn={g.id === current?.id}
					value="{percent(g.balance, g.target)}%"
					onclick={() => (picked = g.id)}
					pressed={g.id === current?.id}
				>
					{#snippet below()}
						<Ruas percent={percent(g.balance, g.target)} tinggi={8} />
						<span class="sub redup rinci angka"><span>{angka(g.balance)} dari {angka(g.target)}</span><span>{eta(g.target, g.balance, g.monthly)}</span></span>
					{/snippet}
				</Baris>
				<a href="/dana/{g.id}" aria-label="Ubah {g.name}"><Ikon name="next" size={18} /></a>
			</div>
		{:else}
			{#if data.accounts.length}
				<p class="redup">Belum ada dana. <a href="/dana/baru">Buat dana keinginan</a> supaya pembelian besar tidak memotong tabungan.</p>
			{/if}
		{/each}
		<Arsip
			items={data.archived.map((g) => ({
				id: g.id,
				name: g.name,
				icon: g.kind === 'emergency' ? 'shield' : 'flag',
				sub: g.kind === 'assets' ? 'Target aset' : g.kind === 'emergency' ? 'Dana darurat' : 'Dana keinginan'
			}))}
			message={form?.message}
		/>
	</div>
</Layar>

<Lembar bind:this={sheet} label="Setor ke dana">
	{#if current}
		<h2 class="title">Setor ke {current.name}</h2>
		{#if sources.length === 0}
			<p>Dana ini disimpan di akun yang sama dengan satu-satunya akunmu. Tambah akun lain untuk mencatat setoran.</p>
			<a class="tombol" href="/pengaturan/akun">Tambah akun</a>
		{:else}
			<form onsubmit={save}>
				<label class="isian">Nominal<Nominal bind:value={amount} required /></label>
				<label class="isian">
					Dari akun
					<select bind:value={from}>
						{#each sources as a (a.id)}<option value={a.id}>{a.name} {isHidden() ? '' : `(${rupiah(a.balance)})`}</option>{/each}
					</select>
				</label>
				{#if error}<p class="salah sub tebal" role="alert">{error}</p>{/if}
				<button class="tombol" disabled={busy || !amount}>{busy ? 'Menyimpan…' : 'Setor'}</button>
			</form>
		{/if}
		<button class="tombol-teks" onclick={() => sheet?.close()}>Batal</button>
	{/if}
</Lembar>

<style>
	.jalan {
		position: relative;
		margin: 4px 0 12px;
	}
	svg {
		display: block;
		width: 100%;
		overflow: visible;
	}
	.kiri {
		position: absolute;
		right: 0;
		bottom: 4px;
	}
	.kanan {
		position: absolute;
		right: 19%;
		top: 2px;
		padding: 5px 12px;
		border-radius: 15px;
		background: var(--pill);
		color: #fff;
		text-decoration: none;
	}
	.mulai {
		margin: 24px 0;
		display: grid;
		gap: 12px;
	}
	.peringatan {
		margin-bottom: 12px;
		color: var(--warn);
	}
	.dana {
		border-top: 1px solid var(--line);
		display: flex;
		align-items: center;
		gap: 4px;
	}
	.dana :global(.baris) {
		border: 0;
	}
	.dana > a {
		width: 44px;
		height: 56px;
		margin-right: -13px;
		color: var(--ink2);
		display: grid;
		place-items: center;
	}
	.rinci {
		display: flex;
		justify-content: space-between;
		gap: 12px;
	}
	form {
		display: grid;
		gap: 12px;
	}
</style>
