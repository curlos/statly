import { act } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderHookWithApp } from '../../test-utils/render';
import { getTestParams, getTestUrl } from '../../test-utils/testUrl';
import { useHandleEmotionTagClick } from './useHandleEmotionTagClick';

const renderAt = (url: string) => renderHookWithApp(() => useHandleEmotionTagClick(), { url }).result;

describe('useHandleEmotionTagClick', () => {
	it('filters by just the clicked emotion, from page 1, keeping other filters', () => {
		const result = renderAt('/focus-records?emotions=fear,anger&search=a&page=3');
		act(() => result.current.handleEmotionTagClick('joy'));
		expect(getTestParams()).toEqual({ emotions: 'joy', search: 'a' });
	});

	it.each([
		['adds an emotion', 'fear', 'joy', { emotions: 'fear,joy' }],
		['removes one that was on', 'fear,joy', 'fear', { emotions: 'joy' }],
		['removes the last one', 'joy', 'joy', {}],
	])('with several allowed, %s', (_name, current, clicked, expected) => {
		const result = renderAt(`/focus-records?emotions=${current}&page=3`);
		act(() => result.current.handleEmotionTagClick(clicked, true));
		expect(getTestParams()).toEqual(expected);
	});

	it('gives a link to the emotion without going there', () => {
		const url = '/focus-records?search=a&page=3';
		const result = renderAt(url);
		expect(result.current.buildEmotionUrl('joy')).toBe('/focus-records?search=a&emotions=joy');
		expect(getTestUrl()).toBe(url);
	});
});
