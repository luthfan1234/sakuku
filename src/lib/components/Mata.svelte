<script lang="ts">
	import { isHidden, toggleHidden } from '#lib/client/privacy.svelte.js';
	import Ikon from './Ikon.svelte';
</script>

<button class="bulat" onclick={toggleHidden} aria-label={isHidden() ? 'Tampilkan angka' : 'Sembunyikan angka'}><Ikon name={isHidden() ? 'eyeoff' : 'eye'} /></button>
