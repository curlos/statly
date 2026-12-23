import * as Sentry from '@sentry/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hidePrivateText, startErrorReporting } from './errorReporting';

// Collects what would be sent instead of sending it
const startWithFakeSentry = () => {
	const sent: string[] = [];
	vi.stubEnv('VITE_SENTRY_DSN', 'https://key@sentry.test/1');
	vi.stubGlobal('fetch', async (_url: string, { body }: { body: string | Uint8Array }) => {
		sent.push(typeof body === 'string' ? body : new TextDecoder().decode(body));
		return new Response('{}');
	});
	startErrorReporting();
	return async () => {
		await Sentry.flush(2000);
		return sent.join('\n');
	};
};

afterEach(async () => {
	await Sentry.close();
	vi.unstubAllEnvs();
	window.history.replaceState(null, '', '/');
});

describe('errorReporting', () => {
	it.each([
		['Could not find "Call the doctor"', 'Could not find [hidden]'],
		['"my "secret" task" is not valid JSON', '[hidden] is not valid JSON'],
		['`my note` is not allowed', '[hidden] is not allowed'],
		['No account for jo@example.com', 'No account for [hidden]'],
		['GET /tasks?search=doctor failed', 'GET /tasks?[hidden] failed'],
		[
			"Cannot read properties of undefined (reading 'length')",
			"Cannot read properties of undefined (reading 'length')",
		],
	])('hides private text: %s', (text, expected) => {
		expect(hidePrivateText(text)).toBe(expected);
	});

	it('sends an error without the search, the clicks, the user or the text it broke on', async () => {
		window.history.replaceState(null, '', '/focus-records?search=private-search');
		const getSent = startWithFakeSentry();
		Sentry.setUser({ email: 'jo@example.com' });
		Sentry.addBreadcrumb({ message: 'private-click' });
		Sentry.setExtra('note', 'private-note');
		Sentry.captureException(new Error('Could not open "private-title"'));
		// An error without a stack, where Sentry uses the page's whole address as the file name
		window.dispatchEvent(
			new ErrorEvent('error', { message: 'Script broke', filename: window.location.href, lineno: 1, colno: 1 })
		);

		const sent = await getSent();
		expect(sent).toContain('Could not open [hidden]');
		expect(sent).toContain('Script broke');
		expect(sent).toContain('/focus-records');
		expect(sent).not.toMatch(/private-|jo@example/);
	});

	it('ignores a lost internet connection', async () => {
		const getSent = startWithFakeSentry();
		Sentry.captureException(new TypeError('Failed to fetch'));
		Sentry.captureException(new TypeError('Failed to fetch (statly.test)'));
		expect(await getSent()).not.toContain('"exception"');
	});

	it('is off without an address to send to', () => {
		vi.stubEnv('VITE_SENTRY_DSN', '');
		startErrorReporting();
		expect(Sentry.getClient()?.getOptions().enabled ?? false).toBe(false);
	});
});
