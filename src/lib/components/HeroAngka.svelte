<script lang="ts">
	let { label, value, unit, note }: { label: string; value: string; unit?: string; note?: string } = $props();
</script>

<div class="hero-angka">
	<p class="sub">{label}</p>
	<p class="nilai"><strong class="display">{value}</strong>{#if unit}<span class="title">{unit}</span>{/if}</p>
	{#if note}<p class="sub tebal catatan">{note}</p>{/if}
</div>

<style>
	.hero-angka {
		margin-top: 12px;
		color: #fff;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 4px;
	}
	.nilai {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 8px;
	}
	.title {
		font-weight: 400;
	}
	.catatan {
		margin-top: 6px;
		padding: 5px 12px;
		border-radius: 15px;
		background: var(--pill);
		box-shadow: inset 0 0 0 1px var(--tepi-hero);
	}
</style>
