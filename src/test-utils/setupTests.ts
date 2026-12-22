import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';
import { server } from '../mocks/server';
import { baseAPI } from '../services/api';
import { resetAnalysis } from '../slices/sentimentAnalysisSlice';
import { resetImport } from '../slices/importProgressSlice';
import { resetModals } from '../slices/modalSlice';
import { resetSyncStatus } from '../slices/syncSlice';
import { hideToast } from '../slices/toastSlice';
import { logoutUser } from '../slices/userSlice';
import store from '../store/store';
import { setTestUrl } from './testUrl';

vi.mock('vike-react/usePageContext', async () => ({
	usePageContext: (await import('./testUrl')).useTestPageContext,
}));
vi.mock('vike/client/router', async () => ({
	navigate: vi.fn((await import('./testUrl')).setTestUrl),
}));

// jsdom has no layout or fonts, so these don't exist in it
window.matchMedia ??= ((query: string) => ({
	matches: false,
	media: query,
	addEventListener: () => undefined,
	removeEventListener: () => undefined,
	addListener: () => undefined,
	removeListener: () => undefined,
})) as unknown as typeof window.matchMedia;
class NoopObserver {
	observe() {}
	unobserve() {}
	disconnect() {}
}
window.ResizeObserver ??= NoopObserver as unknown as typeof ResizeObserver;
window.IntersectionObserver ??= NoopObserver as unknown as typeof IntersectionObserver;
Object.defineProperty(document, 'fonts', { value: { load: async () => [] }, configurable: true });

// A request without a fake answer is blocked and fails the test, so none can reach a real server or go unnoticed
let unhandledRequests: string[] = [];
beforeAll(() => {
	server.listen({ onUnhandledRequest: 'error' });
	server.events.on('request:unhandled', ({ request }) => {
		unhandledRequests.push(`${request.method} ${request.url}`);
	});
});
afterEach(() => {
	const unhandled = unhandledRequests;
	unhandledRequests = [];
	cleanup();
	vi.useRealTimers();
	server.resetHandlers();
	// Every test starts logged out, with nothing saved or loaded
	[logoutUser(), resetModals(), resetSyncStatus(), resetAnalysis(), resetImport(), hideToast()].forEach((action) =>
		store.dispatch(action)
	);
	store.dispatch(baseAPI.util.resetApiState());
	localStorage.clear();
	sessionStorage.clear();
	setTestUrl('/');
	if (unhandled.length > 0) {
		throw new Error(`Requests without a fake answer: ${unhandled.join(', ')}`);
	}
});
afterAll(() => server.close());
