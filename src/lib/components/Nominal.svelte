<script lang="ts">
	import { MAX_AMOUNT, formatNumber } from '#lib/domain/money.js';

	let {
		name,
		value = $bindable(null),
		placeholder = '0',
		required = false,
		label
	}: { name?: string; value?: number | null; placeholder?: string; required?: boolean; label?: string } = $props();
	const shown = $derived(value == null ? '' : `Rp${formatNumber(value)}`);
</script>

<input
	class="angka"
	{name}
	{required}
	{placeholder}
	aria-label={label}
	inputmode="numeric"
	autocomplete="off"
	value={shown}
	oninput={(e) => {
		const digits = e.currentTarget.value.replace(/\D/g, '');
		value = digits ? Math.min(MAX_AMOUNT, Number(digits)) : null;
		e.currentTarget.value = value == null ? '' : `Rp${formatNumber(value)}`;
	}}
/>
