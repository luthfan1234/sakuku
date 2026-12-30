<script lang="ts" generics="T extends string">
	let {
		items,
		value = $bindable(),
		label,
		terang = false,
		menyatu = false,
		onpick
	}: {
		items: { value: T; label: string }[];
		value: T;
		label: string;
		/** Dipakai di bagian layar yang putih, bukan di atas hero. */
		terang?: boolean;
		/** Pilihan berbagi satu wadah kaca, seperti segmented control. */
		menyatu?: boolean;
		onpick?: (value: T) => void;
	} = $props();
</script>

<div class={['chips', { terang, menyatu }]} role="group" aria-label={label}>
	{#each items as item (item.value)}
		<button
			type="button"
			class="sub tebal"
			aria-pressed={item.value === value}
			onclick={() => {
				value = item.value;
				onpick?.(item.value);
			}}>{item.label}</button
		>
	{/each}
</div>

<style>
	.chips {
		--fokus: #fff;
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	button {
		min-height: 44px;
		padding: 0 15px;
		border-radius: 22px;
		background: var(--chip);
		color: #fff;
		box-shadow: inset 0 0 0 1px var(--tepi-hero);
	}
	.menyatu {
		flex: 1;
		flex-wrap: nowrap;
		gap: 0;
		padding: 4px;
		border-radius: 26px;
		background: var(--pill);
		box-shadow: inset 0 0 0 1px var(--tepi-hero);
	}
	.menyatu button {
		outline-offset: -3px;
		flex: 1;
		background: none;
		box-shadow: none;
	}
	button[aria-pressed='true'] {
		background: var(--chip-on);
		color: var(--chip-on-ink);
	}
	.menyatu button[aria-pressed='true'] {
		--fokus: var(--blue);
	}
	.terang {
		--fokus: var(--blue);
	}
	@media (hover: hover) {
		button[aria-pressed='false']:hover {
			box-shadow: inset 0 0 0 1.5px var(--fokus);
		}
	}
	.terang button {
		background: var(--kaca);
		color: var(--ink);
		box-shadow: inset 0 0 0 1px var(--line);
	}
	.terang button[aria-pressed='true'] {
		background: var(--blue);
		color: var(--bg);
	}
</style>
