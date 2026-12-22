import { describe, expect, it } from 'vitest';
import { buildQueryString } from './api';

describe('buildQueryString', () => {
	it.each([
		['leaves out empty, null and undefined values', { a: '', b: null, c: undefined, d: 'x' }, 'd=x'],
		['keeps 0 and false', { page: 0, fullData: false }, 'page=0&fullData=false'],
		['escapes special characters', { search: 'a&b=c d' }, 'search=a%26b%3Dc+d'],
		['joins lists with commas', { ids: ['a', 'b'] }, 'ids=a%2Cb'],
		['gives nothing for no values', {}, ''],
	])('%s', (_name, params, expected) => {
		expect(buildQueryString(params)).toBe(expected);
	});

	it('gives nothing when there are no params at all', () => {
		expect(buildQueryString(undefined as unknown as Record<string, unknown>)).toBe('');
	});
});
