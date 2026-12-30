<script lang="ts">
	import Chip from '#lib/components/Chip.svelte';
	import Layar from '#lib/components/Layar.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let tab = $state<'android' | 'iphone' | 'struk'>('android');
	let copied = $state('');

	const body = '{"device":"android","app":"{not_app_name}","title":"{not_title}","body":"{notification}"}';

	async function copy(name: string, text: string) {
		try {
			await navigator.clipboard.writeText(text);
			copied = name;
			setTimeout(() => (copied = ''), 2000);
		} catch {
			copied = '';
		}
	}
</script>

{#snippet salin(name: string, text: string, rahasia = false)}
	<div class="salin">
		<div><p class="sub tebal">{name}</p><p class="sub redup isi">{rahasia ? '••••••••••••' : text}</p></div>
		<button class="pil sub tebal" onclick={() => copy(name, text)}>{copied === name ? 'Tersalin' : 'Salin'}</button>
	</div>
{/snippet}

{#snippet status(on: boolean)}
	<p class="tebal">
		{on ? 'Aktif. Notifikasi sudah masuk dalam 30 hari terakhir.' : 'Belum ada notifikasi transaksi yang masuk.'}
	</p>
{/snippet}

{#snippet mati()}
	<p>Fitur ini belum dinyalakan di server. Isi <code>INBOX_TOKEN</code> di pengaturan Environment, lalu deploy ulang. Caranya ada di README.</p>
{/snippet}

<Layar title="Catat otomatis" back="/pengaturan">
	<div class="tab">
		<Chip
			label="Pilih perangkat"
			items={[{ value: 'android', label: 'Android' }, { value: 'iphone', label: 'iPhone' }, { value: 'struk', label: 'Struk' }]}
			bind:value={tab}
		/>
	</div>

	<div class="kartu">
		{#if tab === 'struk'}
			<h2 class="title">Baca struk dengan AI</h2>
			{#if data.receipt}
				<p class="tebal">Aktif. Ketuk ikon kamera di layar Catat.</p>
				<p>Di Android, kamu juga bisa membagikan screenshot bukti transfer dari galeri ke aplikasi Keuangan.</p>
			{:else}
				<ol>
					<li>Buat kunci API baru di SumoPod, khusus untuk aplikasi ini.</li>
					<li>Isi <code>AI_API_KEY</code> di pengaturan Environment, lalu deploy ulang.</li>
				</ol>
				<p class="sub redup">Foto struk dikirim ke SumoPod untuk dibaca. Kunci ini juga dipakai untuk ucapan yang rumit di layar Catat.</p>
			{/if}
		{:else if !data.token}
			<h2 class="title">Belum dinyalakan</h2>
			{@render mati()}
		{:else if tab === 'android'}
			<h2 class="title">Android dengan MacroDroid</h2>
			{@render status(data.android)}
			<ol>
				<li>Pasang <strong>MacroDroid</strong>, lalu beri izin akses notifikasi dan matikan penghemat baterai untuknya.</li>
				<li>Buat makro baru. Pemicu: <strong>Device Events, Notification, Notification Received</strong>. Pilih hanya aplikasi bank dan e-wallet, isi konten <strong>Any</strong>.</li>
				<li>Aksi: <strong>Web Interactions, HTTP Request</strong>. Metode <strong>POST</strong>, lalu tempel alamat ini.</li>
			</ol>
			{@render salin('Alamat', data.address)}
			<ol start="4">
				<li>Di Header, tambahkan <strong>Authorization</strong> dengan nilai ini.</li>
			</ol>
			{@render salin('Authorization', `Bearer ${data.token}`, true)}
			<ol start="5">
				<li>Di Content Body, pilih <strong>application/json</strong>, lalu tempel isi ini persis.</li>
			</ol>
			{@render salin('Isi', body)}
			<ol start="6">
				<li>Simpan makronya. Coba dengan transfer kecil, lalu buka daftar tunggu dari ikon lonceng.</li>
			</ol>
		{:else}
			<h2 class="title">iPhone dengan Pintasan</h2>
			{@render status(data.iphone)}
			<ol>
				<li>Butuh iOS 27. Di Pintasan, buat otomasi dengan pemicu <strong>Notifikasi</strong>, lalu pilih aplikasi bank dan e-wallet.</li>
				<li>Tambahkan aksi <strong>Dapatkan Konten URL</strong>, lalu tempel alamat ini.</li>
			</ol>
			{@render salin('Alamat', data.address)}
			<ol start="3">
				<li>Metode <strong>POST</strong>. Di Header, tambahkan <strong>Authorization</strong> dengan nilai ini.</li>
			</ol>
			{@render salin('Authorization', `Bearer ${data.token}`, true)}
			<ol start="4">
				<li>
					Isi permintaan: <strong>JSON</strong>, empat kolom teks: <code>device</code> diisi <code>iphone</code>, lalu <code>app</code>,
					<code>title</code>, dan <code>body</code> diisi variabel Notifikasi untuk App, Judul, dan Isi.
				</li>
				<li>Izinkan berjalan saat terkunci, dan atur pratinjau notifikasi bank ke <strong>Selalu</strong>.</li>
				<li>Coba dengan transfer kecil, lalu buka daftar tunggu dari ikon lonceng.</li>
			</ol>
		{/if}
	</div>
	{#if tab !== 'struk'}
		<p class="sub redup catatan">
			Yang disimpan hanya nominal, arah, nama aplikasi, dan nama toko. Isi notifikasinya tidak disimpan. Tidak ada yang tercatat tanpa konfirmasimu.
		</p>
	{/if}
</Layar>

<style>
	.tab {
		margin: 12px 0 20px;
	}
	.kartu {
		display: grid;
		gap: 12px;
	}
	ol {
		margin: 0;
		padding-left: 22px;
		display: grid;
		gap: 8px;
	}
	code {
		font-size: 14px;
		overflow-wrap: anywhere;
	}
	.salin {
		min-width: 0;
		padding: 8px 8px 8px 14px;
		border-radius: 18px;
		background: var(--field);
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}
	.salin > div {
		min-width: 0;
	}
	.salin button {
		flex: none;
	}
	.isi {
		overflow-wrap: anywhere;
	}
	.catatan {
		margin-top: 16px;
	}
</style>
