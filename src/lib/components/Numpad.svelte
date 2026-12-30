<script lang="ts">
	import Ikon from './Ikon.svelte';

	let {
		onDigits,
		onBackspace,
		onClear
	}: { onDigits: (digits: string) => void; onBackspace: () => void; onClear: () => void } = $props();

	const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0'];
	let hold: ReturnType<typeof setTimeout> | undefined;
	let cleared = false;

	function startHold() {
		cleared = false;
		hold = setTimeout(() => {
			cleared = true;
			onClear();
		}, 500);
	}
	const endHold = () => clearTimeout(hold);
</script>

<div class="pad" role="group" aria-label="Tombol angka">
	{#each keys as key (key)}
		<button type="button" class="headline" onclick={() => onDigits(key)}>{key}</button>
	{/each}
	<button
		type="button"
		aria-label="Hapus angka terakhir"
		onpointerdown={startHold}
		onpointerup={endHold}
		onpointerleave={endHold}
		onpointercancel={endHold}
		oncontextmenu={(e) => e.preventDefault()}
		onclick={() => {
			if (!cleared) onBackspace();
			cleared = false;
		}}><Ikon name="del" size={28} /></button
	>
</div>

<style>
	.pad {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 6px;
	}
	button {
		height: clamp(44px, 5.8svh, 52px);
		border-radius: 26px;
		background: var(--kaca-tombol);
		box-shadow: var(--kilau);
		font-weight: 500;
		display: grid;
		place-items: center;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
	}
	button:active {
		background: var(--kaca-aktif);
	}
	@media (hover: hover) {
		button:hover {
			background: var(--kaca-aktif);
		}
	}
</style>
