import * as Sentry from '@sentry/react';

// Losing the internet connection isn't a bug. Each browser words it differently.
const EXPECTED_ERRORS = [
	/^Failed to fetch( \(.*\))?$/,
	/^Load failed( \(.*\))?$/,
	/^NetworkError when attempting to fetch resource/,
];

// Removes what could be private from an error's message, like a task's title that it quotes.
export const hidePrivateText = (text: string) =>
	text
		.replace(/"[\s\S]*"/g, '[hidden]')
		.replace(/`[^`]*`/g, '[hidden]')
		.replace(/[^\s@]+@[^\s@]+/g, '[hidden]')
		.replace(/\?\S+/g, '?[hidden]')
		.replace(/[\w.%+/=-]{40,}/g, '[hidden]');

// Removes the part of an address that holds searches and filters
const withoutSearch = (url?: string) => url?.split(/[?#]/)[0];

// Only what's listed here ever reaches Sentry. Anything else (clicks, logs, requests, users) is left out, including what Sentry may add later.
const cleanEvent = (event: Sentry.ErrorEvent): Sentry.ErrorEvent => ({
	type: undefined,
	event_id: event.event_id,
	timestamp: event.timestamp,
	platform: event.platform,
	level: event.level,
	environment: event.environment,
	release: event.release,
	sdk: event.sdk,
	request: { url: withoutSearch(event.request?.url), headers: { 'User-Agent': navigator.userAgent } },
	message: event.message && hidePrivateText(event.message),
	exception: {
		values: event.exception?.values?.map(({ type, value, mechanism, stacktrace }) => ({
			type,
			value: value && hidePrivateText(value),
			mechanism: mechanism && { type: mechanism.type, handled: mechanism.handled },
			stacktrace: {
				frames: stacktrace?.frames?.map((frame) => ({
					...frame,
					filename: withoutSearch(frame.filename),
					abs_path: withoutSearch(frame.abs_path),
				})),
			},
		})),
	},
});

// Does nothing without a VITE_SENTRY_DSN, which only the live site has
export const startErrorReporting = () => {
	const dsn = import.meta.env.VITE_SENTRY_DSN;
	if (!dsn || import.meta.env.SSR) return;
	Sentry.init({
		dsn,
		environment: import.meta.env.MODE,
		release: import.meta.env.VITE_VERCEL_GIT_COMMIT_SHA,
		dataCollection: { userInfo: false, httpBodies: [] },
		maxBreadcrumbs: 0,
		ignoreErrors: EXPECTED_ERRORS,
		beforeSend: cleanEvent,
	});
};
