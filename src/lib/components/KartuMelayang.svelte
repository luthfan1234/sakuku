<script lang="ts">
	import type { Snippet } from 'svelte';
	let { miring = 2.5, children }: { miring?: number; children: Snippet } = $props();
</script>

<div class="melayang" style:rotate="{Math.max(-3, Math.min(3, miring))}deg">{@render children()}</div>

<style>
	.melayang {
		padding: 14px 18px;
		border: 1px solid var(--tepi);
		border-radius: 22px;
		background: var(--kaca);
		box-shadow: var(--kilau), 0 10px 28px rgba(14, 60, 170, 0.12);
	}
</style>
