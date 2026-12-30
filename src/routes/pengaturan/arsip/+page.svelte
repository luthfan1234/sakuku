<script lang="ts">
	import { rupiah } from '#lib/client/privacy.svelte.js';
	import { enhance } from '$app/forms';
	import Baris from '#lib/components/Baris.svelte';
	import Hapus from '#lib/components/Hapus.svelte';
	import HeroAngka from '#lib/components/HeroAngka.svelte';
	import Layar from '#lib/components/Layar.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const groups = $derived(
		[
			{ kind: 'goal', title: 'Dana' },
			{ kind: 'account', title: 'Akun' },
			{ kind: 'category', title: 'Kategori' }
		]
			.map((g) => ({ ...g, items: data.archived.filter((a) => a.kind === g.kind) }))
			.filter((g) => g.items.length)
	);
</script>

<Layar title="Arsip" back="/pengaturan">
	<HeroAngka label="Diarsipkan" value={String(data.archived.length)} />
	<div class="daftar">
		{#if form?.message}<p class="kartu peringatan sub tebal" role="alert">{form.message}</p>{/if}
		{#each groups as g (g.kind)}
			<h2 class="title">{g.title}</h2>
			{#each g.items as a, i (a.id)}
				<Baris garis={i > 0} name={a.name} icon={a.icon} sub={a.target === null ? a.sub : `${a.sub}, target ${rupiah(a.target)}`}>
					{#snippet trailing()}
						{#if !a.used}<Hapus id={a.id} name={a.name} kind={a.kind} ringkas />{/if}
						<form method="POST" action="?/restore" {@attach enhance()}>
							<input type="hidden" name="kind" value={a.kind} />
							<input type="hidden" name="id" value={a.id} />
							<button class="tombol-teks" aria-label="Kembalikan {a.name}">Kembalikan</button>
						</form>
					{/snippet}
				</Baris>
			{/each}
		{:else}
			<p>Arsipnya kosong.</p>
		{/each}
	</div>
</Layar>

<style>
	.daftar {
		margin-top: 112px;
	}
	h2 {
		margin: 20px 0 4px;
	}
</style>
