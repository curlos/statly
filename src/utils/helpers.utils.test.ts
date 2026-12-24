import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	arrayToObjectByKey,
	debounce,
	formatTimeToHoursMinutesSeconds,
	getCommaSeparatedObj,
	getFormattedDuration,
	secondsToHoursAndMinutes,
	toTitleCase,
} from './helpers.utils';

describe('durations', () => {
	it.each([
		[0, 0, 0, 0],
		[59, 0, 0, 59],
		[3599, 0, 59, 59],
		[3600, 1, 0, 0],
		[90061, 25, 1, 1],
	])('splits %i seconds into hours, minutes and seconds', (total, hours, minutes, seconds) => {
		expect(formatTimeToHoursMinutesSeconds(total)).toEqual({ hours, minutes, seconds });
		expect(secondsToHoursAndMinutes(total)).toEqual({ hours, minutes });
	});

	it.each([
		[0, '0s'],
		[45, '45s'],
		[60, '1m'],
		[3600, '1h'],
		[3605, '1h5s'],
		[3661, '1h1m1s'],
		[3600000, '1,000h'],
	])('shows %i seconds as %s', (seconds, expected) => {
		expect(getFormattedDuration(seconds)).toBe(expected);
	});

	it.each([
		[0, '0m'],
		// Less than a minute still shows seconds, or it would look like nothing
		[45, '45s'],
		[119, '1m'],
		[3661, '1h1m'],
	])('shows %i seconds without seconds as %s', (seconds, expected) => {
		expect(getFormattedDuration(seconds, false)).toBe(expected);
	});

	it.each([
		[0, '0h'],
		[5400, '1h'],
	])('shows %i seconds as only hours: %s', (seconds, expected) => {
		expect(getFormattedDuration(seconds, false, false)).toBe(expected);
	});
});

describe('arrayToObjectByKey', () => {
	it('looks up items by the key, and the last one wins', () => {
		const items = [
			{ id: 1, name: 'a' },
			{ id: 2, name: 'b' },
			{ id: 1, name: 'c' },
		];
		expect(arrayToObjectByKey(items, 'id')).toEqual({ '1': { id: 1, name: 'c' }, '2': { id: 2, name: 'b' } });
	});
});

describe('toTitleCase', () => {
	it('capitalizes each word and lowercases the rest', () => {
		expect(toTitleCase('deep WORK session')).toBe('Deep Work Session');
	});
});

describe('getCommaSeparatedObj', () => {
	it.each([
		['a,b', { a: true, b: true }],
		['a', { a: true }],
		['', {}],
		[undefined, {}],
	])('turns %s into a lookup', (text, expected) => {
		expect(getCommaSeparatedObj(text)).toEqual(expected);
	});
});

describe('debounce', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});
	afterEach(() => {
		vi.clearAllTimers();
	});

	it('runs once with the last values, after the calls stop', () => {
		const save = vi.fn();
		const debounced = debounce(save, 500);
		debounced('a');
		vi.advanceTimersByTime(499);
		debounced('b');
		vi.advanceTimersByTime(499);
		expect(save).not.toHaveBeenCalled();
		vi.advanceTimersByTime(1);
		expect(save.mock.calls).toEqual([['b']]);
	});

	it('runs again for a later call', () => {
		const save = vi.fn();
		const debounced = debounce(save, 500);
		debounced('a');
		vi.advanceTimersByTime(500);
		debounced('b');
		vi.advanceTimersByTime(500);
		expect(save.mock.calls).toEqual([['a'], ['b']]);
	});

	it('does not run after being cancelled', () => {
		const save = vi.fn();
		const debounced = debounce(save, 500);
		debounced('a');
		debounced.cancel();
		vi.advanceTimersByTime(1000);
		expect(save).not.toHaveBeenCalled();
	});

	it('runs right away, and only once, when immediate', () => {
		const save = vi.fn();
		const debounced = debounce(save, 500, true);
		debounced('a');
		debounced('b');
		vi.advanceTimersByTime(500);
		expect(save.mock.calls).toEqual([['a']]);
		debounced('c');
		expect(save.mock.calls).toEqual([['a'], ['c']]);
	});
});
