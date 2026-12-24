import { useSyncExternalStore } from 'react';

// Stands in for vike, which only works in the real app: keeps the current URL, and changes it when the app navigates.
let current = new URL('http://localhost/');
const listeners = new Set<() => void>();

export const setTestUrl = (url: string) => {
	current = new URL(url, 'http://localhost');
	listeners.forEach((listener) => listener());
};

// The path and query of the current URL, for checking where the app went.
export const getTestUrl = () => current.pathname + current.search;
export const getTestParams = () => Object.fromEntries(current.searchParams);

const subscribe = (listener: () => void) => {
	listeners.add(listener);
	return () => listeners.delete(listener);
};

let contextUrl: URL;
let context: object;

// The parts of vike's page context the app uses.
const getPageContext = () => {
	if (contextUrl !== current) {
		contextUrl = current;
		context = {
			urlPathname: current.pathname,
			urlParsed: { pathname: current.pathname, search: Object.fromEntries(current.searchParams) },
		};
	}
	return context;
};

export const useTestPageContext = () => useSyncExternalStore(subscribe, getPageContext);
