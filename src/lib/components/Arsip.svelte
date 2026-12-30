<script lang="ts">
	import { enhance } from '$app/forms';
	import Baris from './Baris.svelte';

	/** Yang sudah diarsipkan, dengan tombol untuk mengembalikannya lewat action `?/restore`. */
	let { items, message }: { items: { id: string; name: string; icon: string | null; sub: string }[]; message?: string } = $props();
</script>

{#if items.length}
	<h2 class="title">Diarsipkan</h2>
	{#if message}<p class="salah sub tebal" role="alert">{message}</p>{/if}
	{#each items as item, i (item.id)}
		<Baris garis={i > 0} name={item.name} icon={item.icon} sub={item.sub}>
			{#snippet trailing()}
				<form method="POST" action="?/restore" {@attach enhance()}>
					<input type="hidden" name="id" value={item.id} />
					<button class="tombol-teks" aria-label="Kembalikan {item.name}">Kembalikan</button>
				</form>
			{/snippet}
		</Baris>
	{/each}
{/if}

<style>
	h2 {
		margin: 24px 0 4px;
	}
</style>
