export type Theme = 'auto' | 'light' | 'dark';

const bar = { light: '#1B65F5', dark: '#0D3FA6' };

export function readTheme(): Theme {
	const set = document.documentElement.dataset.tema;
	return set === 'light' || set === 'dark' ? set : 'auto';
}

/** Berlaku di perangkat ini saja. app.html memasangnya lagi saat halaman dibuka. */
export function setTheme(theme: Theme) {
	const root = document.documentElement;
	if (theme === 'auto') delete root.dataset.tema;
	else root.dataset.tema = theme;
	for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]'))
		meta.content = bar[theme === 'auto' ? (meta.media.includes('dark') ? 'dark' : 'light') : theme];
	try {
		if (theme === 'auto') localStorage.removeItem('tema');
		else localStorage.setItem('tema', theme);
	} catch {
		// Penyimpanan browser mati: tema tetap berlaku sampai halaman ditutup.
	}
}
