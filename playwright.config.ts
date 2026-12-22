import { defineConfig, devices } from '@playwright/test';
import { APP_PORT, APP_URL, BACKEND_PORT, BACKEND_URL } from './e2e/utils/urls';

// Browser tests. They start their own copy of the app and of the backend (from ../statly-backend) on their own ports, with an empty temporary database.
export default defineConfig({
	testDir: './e2e',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	workers: 4,
	// The app is compiled the first time each page opens, which can be slow
	timeout: 60_000,
	expect: { timeout: 15_000 },
	globalTimeout: 10 * 60_000,
	reporter: [['list'], ['html', { open: 'never' }]],
	use: {
		...devices['Desktop Chrome'],
		viewport: { width: 1400, height: 1000 },
		baseURL: APP_URL,
		timezoneId: 'America/New_York',
		// A saved offline copy of the app would get around the blocked requests
		serviceWorkers: 'block',
		trace: 'retain-on-failure',
	},
	webServer: [
		{
			command: 'node -r ts-node/register -r ./src/test-utils/setupEnv.ts src/test-utils/startE2eServer.ts',
			cwd: '../statly-backend',
			url: `${BACKEND_URL}/health`,
			env: { TS_NODE_TRANSPILE_ONLY: 'true', E2E_PORT: String(BACKEND_PORT), E2E_ORIGIN: APP_URL },
			reuseExistingServer: false,
			gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
			timeout: 120_000,
		},
		{
			command: `npx vite --config e2e/vite.config.ts --port ${APP_PORT} --strictPort`,
			url: `${APP_URL}/login`,
			// Set here so it wins over the real address in .env
			env: { VITE_SERVER_URL: BACKEND_URL },
			reuseExistingServer: false,
			timeout: 120_000,
		},
	],
});
