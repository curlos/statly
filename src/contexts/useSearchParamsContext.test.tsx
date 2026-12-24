import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderHookWithApp } from '../test-utils/render';
import { getTestParams, getTestUrl } from '../test-utils/testUrl';
import { useSearchParamsContext } from './useSearchParamsContext';

const renderAt = (url: string) => renderHookWithApp(() => useSearchParamsContext(), { url }).result;

describe('useSearchParamsContext', () => {
	it('adds and changes filters while keeping the others', () => {
		const result = renderAt('/focus-records?search=a&projects=p1');
		act(() => result.current.updateQueryParams({ search: 'b', emotions: 'joy' }));
		expect(getTestParams()).toEqual({ search: 'b', projects: 'p1', emotions: 'joy' });
		expect(result.current.searchParams.get('emotions')).toBe('joy');
	});

	it('removes a filter set to an empty value', () => {
		const result = renderAt('/focus-records?search=a&page=3');
		act(() => result.current.updateQueryParams({ page: '' }));
		expect(getTestUrl()).toBe('/focus-records?search=a');
	});

	it('leaves a clean URL once the last filter is removed', () => {
		const result = renderAt('/focus-records?search=a');
		act(() => result.current.updateQueryParams({ search: '' }));
		expect(getTestUrl()).toBe('/focus-records');
	});

	it('keeps special characters in a value intact', () => {
		const result = renderAt('/focus-records');
		act(() => result.current.updateQueryParams({ search: 'R&D = 100% + ?#é' }));
		expect(getTestParams()).toEqual({ search: 'R&D = 100% + ?#é' });
		expect(result.current.searchParams.get('search')).toBe('R&D = 100% + ?#é');
	});

	it('can go to another page and take the filters along', () => {
		const result = renderAt('/stats?projects=p1');
		act(() => result.current.updateQueryParams({ search: 'a' }, '/focus-records'));
		expect(getTestUrl()).toBe('/focus-records?projects=p1&search=a');
	});

	it('builds a link without going to it, with or without the current filters', () => {
		const result = renderAt('/stats?projects=p1');
		const build = result.current.buildUrlWithQueryParams;
		expect(build({ search: 'a' })).toBe('/stats?projects=p1&search=a');
		expect(build({ search: 'a' }, '/focus-records', false)).toBe('/focus-records?search=a');
		expect(build({ projects: '' }, '/focus-records')).toBe('/focus-records');
		expect(getTestUrl()).toBe('/stats?projects=p1');
	});

	it('explains the mistake when used outside its provider', () => {
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		expect(() => renderHook(() => useSearchParamsContext())).toThrow('within SearchParamsProvider');
	});
});
