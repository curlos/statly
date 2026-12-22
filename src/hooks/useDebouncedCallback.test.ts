import { fireEvent, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import useDebouncedCallback from './useDebouncedCallback';

describe('useDebouncedCallback', () => {
	beforeEach(() => void vi.useFakeTimers());

	it('runs once, with the last value, after the user stops', () => {
		const save = vi.fn();
		const { result } = renderHook(() => useDebouncedCallback(save, 500));
		result.current('a');
		vi.advanceTimersByTime(400);
		result.current('b');
		vi.advanceTimersByTime(499);
		expect(save).not.toHaveBeenCalled();
		vi.advanceTimersByTime(1);
		expect(save.mock.calls).toEqual([['b']]);
	});

	it('runs again for a later change', () => {
		const save = vi.fn();
		const { result } = renderHook(() => useDebouncedCallback(save, 500));
		result.current('a');
		vi.advanceTimersByTime(500);
		result.current('b');
		vi.advanceTimersByTime(500);
		expect(save.mock.calls).toEqual([['a'], ['b']]);
	});

	it('in keyboard-only mode, waits after a key press but not after a click', () => {
		const save = vi.fn();
		const { result } = renderHook(() => useDebouncedCallback(save, 500, true));
		result.current('first');
		expect(save.mock.calls).toEqual([['first']]);

		fireEvent.keyDown(document.body, { key: 'ArrowDown' });
		result.current('arrow');
		expect(save).toHaveBeenCalledTimes(1);
		vi.advanceTimersByTime(500);
		expect(save).toHaveBeenLastCalledWith('arrow');

		fireEvent.mouseDown(document.body);
		result.current('click');
		expect(save).toHaveBeenLastCalledWith('click');
	});
});
