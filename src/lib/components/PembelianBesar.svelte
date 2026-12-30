<script lang="ts">
	import { rupiah } from '#lib/client/privacy.svelte.js';
	import { formatRupiah } from '#lib/domain/money.js';
	import Lembar from './Lembar.svelte';

	type Goal = { id: string; name: string; kind: string; balance: number };
	let { goals, onpick }: { goals: Goal[]; onpick: (goalId: string | null) => void } = $props();

	let sheet: ReturnType<typeof Lembar>;
	let amount = $state(0);
	let category = $state('');
	const wishes = $derived(goals.filter((g) => g.kind === 'wish'));

	export function ask(value: number, name: string) {
		amount = value;
		category = name;
		sheet.open();
	}
	function pick(goalId: string | null) {
		sheet.close();
		onpick(goalId);
	}
	const note = (g: Goal) =>
		g.balance >= amount
			? `Terkumpul ${rupiah(g.balance)}`
			: `Kurang ${rupiah(amount - Math.max(0, g.balance))}, sisanya dari tabungan`;
</script>

<Lembar bind:this={sheet} label="Dibayar dari mana?">
	<div class="atas">
		<p class={amount > 99_999_999 ? 'headline' : 'display'}>{formatRupiah(amount)}</p>
		<h2 class="redup">Dibayar dari mana?</h2>
	</div>
	{#each wishes as g (g.id)}
		<button class="pilihan" onclick={() => pick(g.id)}>
			<strong class="tebal">Dana {g.name}</strong><span class="sub redup">{note(g)}</span>
		</button>
	{:else}
		<p class="sub redup tengah">Belum ada dana keinginan. Kamu bisa membuatnya di halaman Dana.</p>
	{/each}
	<button class="pilihan" onclick={() => pick(null)}>
		<strong class="tebal">Pengeluaran biasa</strong><span class="sub redup">Mengurangi anggaran {category}</span>
	</button>
	<button class="tombol-teks" onclick={() => sheet.close()}>Batal</button>
</Lembar>

<style>
	.atas,
	.tengah {
		text-align: center;
	}
	h2 {
		font: inherit;
	}
	.pilihan {
		min-height: 64px;
		padding: 10px 20px;
		border-radius: 22px;
		background: var(--tile);
		display: flex;
		flex-direction: column;
		justify-content: center;
		text-align: left;
	}
</style>
