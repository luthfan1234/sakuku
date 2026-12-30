<script lang="ts">
	import { page } from '$app/state';
	import Layar from '#lib/components/Layar.svelte';

	const missing = $derived(page.status === 404);
</script>

<Layar title={missing ? 'Tidak ditemukan' : 'Gagal dimuat'}>
	<div class="kartu">
		<p>{missing ? 'Halaman atau data ini tidak ada.' : 'Data yang sudah tersimpan aman. Coba muat ulang.'}</p>
		<a class="tombol" href="/" data-sveltekit-reload>Ke halaman catat</a>
	</div>
</Layar>

<style>
	.kartu {
		margin-top: 24px;
		display: grid;
		gap: 16px;
	}
</style>
