import { defineEnvVars } from '@sveltejs/kit/env';
import { building } from '$app/env';

// Saat build, rahasia belum tersedia dan tidak dibutuhkan. Pemeriksaan berjalan saat server mulai.

export const variables = defineEnvVars({
	DATABASE_PATH: {
		description: 'Lokasi file SQLite',
		schema: (value) => value || './data/app.db'
	},
	APP_PASSWORD_HASH: {
		description: 'Hasil dari `npm run password`',
		schema: (value) => {
			if (building) return '';
			if (!value || !/^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/.test(value)) {
				throw new Error('APP_PASSWORD_HASH belum benar. Buat dengan: npm run password');
			}
			return value;
		}
	},
	SESSION_SECRET: {
		description: 'Minimal 32 byte acak, dibuat oleh `npm run password`',
		schema: (value) => {
			if (building) return '';
			if (!value || value.length < 32) throw new Error('SESSION_SECRET minimal 32 karakter');
			return value;
		}
	},
	INBOX_TOKEN: {
		description: 'Token untuk Pintasan dan MacroDroid. Kosongkan untuk mematikan notifikasi otomatis',
		schema: (value) => {
			if (!building && value && value.length < 32) throw new Error('INBOX_TOKEN minimal 32 karakter');
			return value || '';
		}
	},
	AI_API_KEY: {
		description: 'Kunci SumoPod untuk membaca struk dan ucapan yang rumit. Kosongkan untuk mematikan',
		schema: (value) => value || ''
	},
	AI_MODEL: {
		description: 'Model yang bisa membaca gambar',
		schema: (value) => value || 'claude-haiku-5-5'
	},
	AI_BASE_URL: {
		description: 'Alamat API yang kompatibel dengan OpenAI',
		schema: (value) => (value || 'https://ai.sumopod.com/v1').replace(/\/+$/, '')
	}
});
