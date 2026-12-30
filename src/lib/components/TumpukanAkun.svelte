<script lang="ts" module>
	export const accountTypes = { bank: 'Bank', ewallet: 'E-wallet', cash: 'Tunai', investment: 'Investasi' };
	const COLORS = 6;
</script>

<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { cubicOut } from 'svelte/easing';
	import { rupiah } from '#lib/client/privacy.svelte.js';

	type Account = { id: string; name: string; type: keyof typeof accountTypes; balance: number };
	/** `onpick` dipanggil saat kartu paling depan diketuk. Kartu di belakang maju dulu ke depan. */
	let { accounts, onpick }: { accounts: Account[]; onpick: (id: string) => void } = $props();

	let order = $state<string[]>([]);
	let ready = false;
	onMount(async () => {
		try {
			order = localStorage.getItem('kartu')?.split(',') ?? [];
		} catch {
			// Penyimpanan browser bisa dimatikan. Urutannya kembali ke awal.
		}
		await tick();
		ready = true;
	});
	function reorder(next: string[]) {
		order = next;
		try {
			localStorage.setItem('kartu', next.join(','));
		} catch {
			// Tidak diingat, tapi tetap berlaku sekarang.
		}
	}
	let dx = $state(0);
	let dragging = $state(false);
	let start: { x: number; y: number } | null = null;
	let swiped = false;

	const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length);
	// Paling depan lebih dulu, awalnya akun yang pertama dibuat. Warnanya ikut akunnya, bukan posisinya.
	const cards = $derived(
		accounts.map((a, i) => ({ ...a, color: `var(--kartu-${(i % COLORS) + 1})` })).sort((a, b) => rank(a.id) - rank(b.id))
	);
	const ids = $derived(cards.map((c) => c.id));

	function down(e: PointerEvent) {
		swiped = false;
		start = e.isPrimary && e.button === 0 && cards.length > 1 ? { x: e.clientX, y: e.clientY } : null;
	}
	function move(e: PointerEvent) {
		if (!start) return;
		const x = e.clientX - start.x;
		if (!dragging) {
			if (Math.abs(x) < 8 || Math.abs(x) < Math.abs(e.clientY - start.y)) return;
			dragging = swiped = true;
			(e.currentTarget as Element).setPointerCapture(e.pointerId);
		}
		dx = x;
	}
	function up(e: PointerEvent) {
		start = null;
		if (!dragging) return;
		dragging = false;
		if (e.type === 'pointerup' && Math.abs(dx) > 60) reorder(dx < 0 ? [...ids.slice(1), ids[0]] : [ids[ids.length - 1], ...ids.slice(0, -1)]);
		dx = 0;
	}
	function pick(id: string) {
		if (swiped) swiped = false;
		else if (id === ids[0]) onpick(id);
		else reorder([id, ...ids.filter((x) => x !== id)]);
	}
	/** Kartu meluncur dari tempat lamanya, termasuk dari posisi terakhir jari. */
	function luncur(_: Element, { from, to }: { from: DOMRect; to: DOMRect }) {
		const x = from.left - to.left;
		const y = from.top - to.top;
		return {
			duration: !ready || matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 320,
			easing: cubicOut,
			css: (_t: number, u: number) => `transform: translate(${x * u}px, ${y * u}px)`
		};
	}
</script>

{#snippet isi(a: Account, depan: boolean)}
	<span class="atas">
		<span class={['nama', depan ? 'title' : 'tebal']}>{a.name}</span>
		{#if depan}<span class="sub">{accountTypes[a.type]}</span>{:else}<span class="tebal angka">{rupiah(a.balance)}</span>{/if}
	</span>
	{#if depan}
		<svg class="chip" width="42" height="32" viewBox="0 0 42 32" aria-hidden="true">
			<rect width="42" height="32" rx="7" fill="var(--chip-emas)" />
			<path d="M0 11h14v10H0M42 11H28v10h14M14 11V7q0-3 3-3h8q3 0 3 3v18q0 3-3 3h-8q-3 0-3-3V11M21 0v4M21 28v4" fill="none" stroke="var(--chip-garis)" />
			<path d="M1 9q0-8 8-8h24" fill="none" stroke="#fff" stroke-opacity=".6" />
		</svg>
		<span class="bawah">
			<span class="headline saldo">{rupiah(a.balance)}</span>
			<svg width="22" height="26" viewBox="0 0 22 26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
				<path d="M3 9q2.5 4 0 8M8.5 6q4.5 7 0 14M14 3q6.5 10 0 20" />
			</svg>
		</span>
	{/if}
{/snippet}

<div class="tumpukan">
	{#each cards.toReversed() as a (a.id)}
		<button
			type="button"
			class={['akun', { depan: a.id === ids[0], ditarik: dragging }]}
			style:--warna={a.color}
			style:translate={a.id === ids[0] && dx ? `${dx}px 0` : null}
			style:rotate={a.id === ids[0] && dx ? `${dx * 0.02}deg` : null}
			animate:luncur
			onclick={() => pick(a.id)}
			onpointerdown={a.id === ids[0] ? down : null}
			onpointermove={a.id === ids[0] ? move : null}
			onpointerup={a.id === ids[0] ? up : null}
			onpointercancel={a.id === ids[0] ? up : null}
		>
			{@render isi(a, a.id === ids[0])}
		</button>
	{/each}
</div>
{#if cards.length > 1}<p class="sub petunjuk">Geser kartu untuk menggantinya.</p>{/if}

<style>
	.tumpukan {
		width: 100%;
		max-width: 440px;
	}
	/* 46 px terlihat, 24 px sisanya tertutup kartu di depannya. */
	.akun {
		position: relative;
		width: 100%;
		height: 70px;
		padding: 0 18px;
		border-radius: 24px;
		/* Kaca berwarna: kartu di belakangnya terlihat samar, tepinya menangkap cahaya. */
		background: color-mix(in srgb, var(--warna) var(--kaca-kartu), transparent);
		-webkit-backdrop-filter: blur(12px) saturate(180%);
		backdrop-filter: blur(12px) saturate(180%);
		box-shadow:
			inset 0 1.5px 1px rgba(255, 255, 255, 0.55),
			inset 1.5px 0 1px rgba(255, 255, 255, 0.2),
			inset -1.5px 0 1px rgba(255, 255, 255, 0.12),
			inset 0 0 14px rgba(255, 255, 255, 0.1),
			0 -5px 16px rgba(8, 24, 70, 0.2);
		color: #fff;
		text-align: left;
		display: flex;
		flex-direction: column;
	}
	.akun + .akun {
		margin-top: -24px;
	}
	.depan {
		touch-action: pan-y;
		user-select: none;
		-webkit-user-select: none;
		/* Perbandingan kartu asli. */
		height: auto;
		aspect-ratio: 1.62;
		padding-bottom: 16px;
		box-shadow:
			inset 0 1.5px 1px rgba(255, 255, 255, 0.6),
			inset 1.5px 0 1px rgba(255, 255, 255, 0.24),
			inset -1.5px -1.5px 1px rgba(255, 255, 255, 0.3),
			inset 0 0 22px rgba(255, 255, 255, 0.12),
			0 -5px 16px rgba(8, 24, 70, 0.2),
			0 14px 30px rgba(8, 24, 70, 0.2);
	}
	/* Motif timbul: garis terang, dan garis gelap yang sama digeser 1 px. Di atasnya pantulan cahaya. Pudar di belakang teks. */
	.depan::before,
	.depan::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: inherit;
		pointer-events: none;
	}
	.depan::before {
		background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='56' fill='none'%3E%3Cg stroke='%23000' stroke-opacity='.3' transform='translate(1 1)'%3E%3Cpath d='M28 28C28 13 16 3 3 3 3 16 13 28 28 28ZM28 28C43 28 53 16 53 3 40 3 28 13 28 28ZM28 28C28 43 40 53 53 53 53 40 43 28 28 28ZM28 28C13 28 3 40 3 53 16 53 28 43 28 28ZM28 28L10 10M28 28L46 10M28 28L46 46M28 28L10 46'/%3E%3Ccircle cx='28' cy='6' r='3'/%3E%3Ccircle cx='6' cy='28' r='3'/%3E%3C/g%3E%3Cg stroke='%23fff' stroke-opacity='.34'%3E%3Cpath d='M28 28C28 13 16 3 3 3 3 16 13 28 28 28ZM28 28C43 28 53 16 53 3 40 3 28 13 28 28ZM28 28C28 43 40 53 53 53 53 40 43 28 28 28ZM28 28C13 28 3 40 3 53 16 53 28 43 28 28ZM28 28L10 10M28 28L46 10M28 28L46 46M28 28L10 46'/%3E%3Ccircle cx='28' cy='6' r='3'/%3E%3Ccircle cx='6' cy='28' r='3'/%3E%3C/g%3E%3C/svg%3E") center / 56px;
		-webkit-mask: radial-gradient(120% 90% at 70% 48%, #000 30%, transparent 78%);
		mask: radial-gradient(120% 90% at 70% 48%, #000 30%, transparent 78%);
	}
	.depan::after {
		background: linear-gradient(118deg, transparent 52%, rgba(255, 255, 255, 0.2) 66%, rgba(255, 255, 255, 0.04) 80%, transparent 92%);
		-webkit-mask: linear-gradient(transparent 48px, #000 90px);
		mask: linear-gradient(transparent 48px, #000 90px);
	}
	.depan > * {
		position: relative;
		z-index: 1;
	}
	.chip {
		margin-top: 4px;
	}
	.bawah {
		margin-top: auto;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}
	.bawah svg {
		flex: none;
	}
	.atas {
		width: 100%;
		height: 46px;
		flex: none;
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.depan .atas {
		height: 60px;
	}
	.nama {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.angka,
	.saldo {
		white-space: nowrap;
	}
	.akun:focus-visible {
		outline: 2px solid #fff;
		outline-offset: -5px;
	}
	@media (prefers-reduced-motion: no-preference) {
		.akun {
			top: 0;
			transition: top 0.2s;
		}
		@media (hover: hover) {
			.akun:not(.depan):hover {
				top: -5px;
			}
		}
		/* Geseran yang terlalu pendek: kartunya meluncur kembali. */
		.depan:not(.ditarik) {
			transition: translate 0.25s, rotate 0.25s;
		}
	}
	.petunjuk {
		max-width: 440px;
		margin-top: 10px;
		color: var(--ink2);
		text-align: center;
	}
</style>
