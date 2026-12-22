import react from '@vitejs/plugin-react';
import { configDefaults, defineConfig } from 'vitest/config';

// A time zone behind UTC with clock changes, where date mistakes show up
process.env.TZ = 'America/New_York';
// Set here so it wins over the real address in .env
process.env.VITE_SERVER_URL = 'http://statly.test';

// Separate from vite.config.ts, since the tests don't need the app's page routing or offline plugins.
export default defineConfig({
	plugins: [react()],
	test: {
		environment: 'jsdom',
		setupFiles: ['./src/test-utils/setupTests.ts'],
		include: ['src/**/*.test.{ts,tsx}'],
		exclude: [...configDefaults.exclude, 'e2e/**'],
		testTimeout: 10_000,
		restoreMocks: true,
		unstubGlobals: true,
		coverage: {
			provider: 'v8',
			reporter: ['text', 'html', 'json-summary'],
			include: ['src/**/*.{ts,tsx}'],
			exclude: ['**/*.test.{ts,tsx}', 'src/test-utils/**', 'src/mocks/**', 'src/types/**', 'src/vite-env.d.ts'],
		},
	},
});
