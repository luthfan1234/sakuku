<script lang="ts">
	import type { Snippet } from 'svelte';
	import Ikon from './Ikon.svelte';

	let { label, children, onclose }: { label: string; children: Snippet; onclose?: () => void } = $props();
	let dialog: HTMLDialogElement;

	export const open = () => dialog.showModal();
	export const close = () => dialog.close();
</script>

<dialog
	bind:this={dialog}
	aria-label={label}
	{onclose}
	onclick={(e) => {
		if (e.target === dialog) dialog.close();
	}}
>
	<div class="isi">
		<button type="button" class="tutup" aria-label="Tutup" onclick={() => dialog.close()}><Ikon name="x" size={18} /></button>
		{@render children()}
	</div>
</dialog>

<style>
	dialog {
		width: calc(100% - 16px);
		max-width: 480px;
		max-height: 90svh;
		margin: auto auto max(8px, calc(env(safe-area-inset-bottom) - 12px));
		padding: 0;
		border: 1px solid var(--tepi);
		border-radius: 34px;
		background: var(--kaca-tebal);
		-webkit-backdrop-filter: var(--buram);
		backdrop-filter: var(--buram);
		box-shadow: var(--kilau);
		color: var(--ink);
	}
	dialog::backdrop {
		background: rgb(8 20 50 / 0.32);
	}
	dialog[open] {
		animation: naik 0.32s cubic-bezier(0.2, 0.9, 0.3, 1);
	}
	@keyframes naik {
		from {
			opacity: 0;
			translate: 0 40px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		dialog[open] {
			animation: none;
		}
	}
	@media (min-width: 900px) {
		dialog {
			max-width: 440px;
			margin: auto;
		}
	}
	.tutup {
		position: absolute;
		top: 14px;
		right: 12px;
		width: 44px;
		height: 44px;
		border-radius: 22px;
		background: var(--kaca-tombol);
		color: var(--ink2);
		display: grid;
		place-items: center;
	}
	.isi > :global(h2) {
		margin-bottom: 8px;
		padding-right: 52px;
		overflow-wrap: anywhere;
	}
	.isi {
		position: relative;
		padding: 24px 16px 16px;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
</style>
