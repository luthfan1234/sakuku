<script lang="ts">
	import { isIcon, line, solid, type IconName } from '#lib/icons.js';

	let { name, isi = false, size = 22 }: { name: IconName | string | null; isi?: boolean; size?: number } = $props();
	const key = $derived(isIcon(name) ? name : 'dots');
</script>

<svg width={size} height={size} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
	<path d={isi ? solid[key] : line[key]} />
</svg>
