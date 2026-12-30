<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
	let busy = $state(false);
</script>

<svelte:head><title>Masuk · Keuangan</title></svelte:head>

<main>
	<img src="/icon-192.png" alt="" width="64" height="64" />
	<h1 class="headline">Keuangan</h1>
	<form
		method="POST"
		{@attach enhance(() => {
			busy = true;
			return async ({ update }) => {
				await update();
				busy = false;
			};
		})}
	>
		<label class="isian">
			Kata sandi
			<input name="password" type="password" autocomplete="current-password" required />
		</label>
		{#if form?.message}<p class="kartu salah tebal" role="alert">{form.message}</p>{/if}
		<button class="tombol" disabled={busy}>{busy ? 'Memeriksa…' : 'Masuk'}</button>
	</form>
</main>

<style>
	main {
		--fokus: #fff;
		min-height: 100svh;
		padding: calc(16svh + env(safe-area-inset-top)) max(20px, calc(50vw - 200px)) 24px;
		background: var(--hero) no-repeat;
	}
	img {
		border-radius: 18px;
		box-shadow: 0 6px 20px rgb(8 40 120 / 0.3);
	}
	h1 {
		margin: 16px 0 28px;
		color: #fff;
	}
	form {
		display: grid;
		gap: 12px;
	}
	.isian {
		border-color: var(--tepi);
		background: var(--kaca-tebal);
	}
	/* Tombol biru tidak terlihat di atas latar biru. */
	.tombol {
		background: #fff;
		color: #1d66ee;
	}
</style>
