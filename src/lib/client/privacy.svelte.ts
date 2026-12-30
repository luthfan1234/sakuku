import { formatNumber, formatRupiah } from '#lib/domain/money.js';

// Berlaku di perangkat ini saja. app.html mengaburkan layar sampai nilai ini terbaca,
// supaya angka dari server tidak sempat terlihat.
const privacy = $state({ hidden: false });

export const isHidden = () => privacy.hidden;

export function readHidden() {
	try {
		privacy.hidden = localStorage.getItem('sembunyi') === '1';
	} catch {
		// Penyimpanan browser bisa dimatikan. Angkanya tetap tampil.
	}
}

export function toggleHidden() {
	privacy.hidden = !privacy.hidden;
	try {
		localStorage.setItem('sembunyi', privacy.hidden ? '1' : '0');
	} catch {
		// Pilihan tidak diingat, tapi tetap berlaku sekarang.
	}
}

/** Untuk angka yang dipajang. Isian dan konfirmasi tetap memakai formatRupiah. */
export const rupiah = (amount: number) => (privacy.hidden ? 'Rp•••••' : formatRupiah(amount));
export const angka = (amount: number) => (privacy.hidden ? '•••' : formatNumber(amount));
