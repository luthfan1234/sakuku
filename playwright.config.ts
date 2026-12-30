import { defineConfig } from '@playwright/test';
import { scryptSync } from 'node:crypto';

const salt = Buffer.alloc(16, 1);

export default defineConfig({
	testDir: 'e2e',
	timeout: 120_000,
	workers: 1,
	use: {
		baseURL: 'http://localhost:4173',
		viewport: { width: 393, height: 852 },
		hasTouch: true,
		isMobile: true,
		locale: 'id-ID',
		timezoneId: 'Asia/Jakarta',
		// Kosongkan untuk memakai Chromium dari `npx playwright install chromium`.
		channel: process.env.PW_CHANNEL
	},
	webServer: {
		command: 'node e2e/server.mjs',
		url: 'http://localhost:4173/healthz',
		env: {
			PORT: '4173',
			ORIGIN: 'http://localhost:4173',
			DATABASE_PATH: 'data/e2e.db',
			BODY_SIZE_LIMIT: '5M',
			INBOX_TOKEN: 'token-untuk-tes-token-untuk-tes-123',
			AI_API_KEY: 'kunci-untuk-tes',
			AI_BASE_URL: 'http://localhost:4174/v1',
			SESSION_SECRET: 'hanya-untuk-tes-hanya-untuk-tes-123',
			APP_PASSWORD_HASH: `scrypt:${salt.toString('hex')}:${scryptSync('sandi-untuk-tes', salt, 64).toString('hex')}`
		}
	}
});
