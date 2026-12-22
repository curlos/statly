import { waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { API_URL } from '../../mocks/handlers';
import { server } from '../../mocks/server';
import { renderHookWithApp } from '../../test-utils/render';
import { useMedalsQuery } from './useMedalsQuery';

let requests: { path: string; query: Record<string, string> }[];

beforeEach(() => {
	requests = [];
	const answer = ({ request }: { request: Request }) => {
		const { pathname, searchParams } = new URL(request.url);
		requests.push({ path: pathname, query: Object.fromEntries(searchParams) });
		return HttpResponse.json({ from: pathname });
	};
	server.use(http.get(`${API_URL}/focus-records/medals`, answer), http.get(`${API_URL}/tasks/medals`, answer));
});

const loadAt = async (url: string, props: { type: string; interval: string }) => {
	const { result } = renderHookWithApp(() => useMedalsQuery(props), { url });
	expect(result.current.isLoading).toBe(true);
	await waitFor(() => expect(result.current.isLoading).toBe(false));
	return result;
};

describe('useMedalsQuery', () => {
	it.each([
		['focus', '/focus-records/medals'],
		['tasks', '/tasks/medals'],
	])('asks only for %s medals, with the filters in the URL', async (type, path) => {
		const url = '/medals?projects=p1&year-agnostic=true&start-date=Jan+5%2C+2026&end-date=Jan+11%2C+2026';
		const result = await loadAt(url, { type, interval: 'weekly' });
		expect(requests.map((request) => request.path)).toEqual([path]);
		expect(requests[0].query).toMatchObject({
			interval: 'weekly',
			'projects-ticktick': 'p1',
			'year-agnostic': 'true',
			'start-date': 'Jan 5, 2026',
			'end-date': 'Jan 11, 2026',
			timezone: 'America/New_York',
		});
		expect(result.current.medalsData).toEqual({ from: path });
	});

	it('shows daily medals when no interval is chosen', async () => {
		await loadAt('/medals', { type: 'focus', interval: '' });
		expect(requests[0].query.interval).toBe('daily');
	});
});
