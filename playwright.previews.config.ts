import { defineConfig } from '@playwright/test';
import e2eConfig from './playwright.config';

// Takes the theme picker's pictures (npm run theme-previews), on the same temporary app and database as the browser tests.
export default defineConfig({
	...e2eConfig,
	testDir: './scripts',
	testMatch: 'themePreviews.ts',
	reporter: 'list',
});
