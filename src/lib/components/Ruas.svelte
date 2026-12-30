<script lang="ts">
	// Progres beruas: satu ruas sama dengan 4%.
	let { percent, tone = 'var(--blue)', tinggi = 16, hero = false }: { percent: number; tone?: string; tinggi?: number; hero?: boolean } = $props();
	const on = $derived(percent > 0 ? Math.min(25, Math.max(1, Math.round(percent / 4))) : 0);
</script>

<span class="ruas" aria-hidden="true" style:--t="{tinggi}px">
	{#each { length: 25 }, i (i)}<span style:background={i < on ? tone : hero ? 'var(--empty)' : 'var(--track)'}></span>{/each}
</span>

<style>
	.ruas {
		display: flex;
		gap: 3px;
		margin: 4px 0;
	}
	.ruas span {
		flex: 1;
		height: var(--t);
		border-radius: min(4px, calc(var(--t) / 3));
	}
</style>
