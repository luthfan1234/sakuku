<script lang="ts">
	import type { Attachment } from 'svelte/attachments';
	import { enhance } from '$app/forms';

	/** Hapus permanen lewat action `?/delete`. Ketukan pertama hanya meminta kepastian. */
	let {
		id,
		name,
		kind,
		ringkas = false,
		submit = enhance()
	}: { id: string; name: string; kind?: string; ringkas?: boolean; submit?: Attachment<HTMLFormElement> } = $props();
	let sure = $state(false);

	function ask(e: MouseEvent) {
		if (sure) return;
		e.preventDefault();
		sure = true;
		setTimeout(() => (sure = false), 4000);
	}
</script>

<form method="POST" action="?/delete" {@attach submit}>
	<input type="hidden" name="id" value={id} />
	{#if kind}<input type="hidden" name="kind" value={kind} />{/if}
	<button class={['tombol-teks salah', { penuh: !ringkas }]} aria-label={ringkas ? `${sure ? 'Yakin hapus' : 'Hapus'} ${name}` : null} onclick={ask}>
		{sure ? (ringkas ? 'Yakin?' : 'Ketuk lagi untuk menghapus') : 'Hapus'}
	</button>
</form>

<style>
	.penuh {
		width: 100%;
	}
</style>
