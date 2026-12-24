import { beforeEach, describe, expect, it, vi } from 'vitest';
import { syncWithRetry } from './syncRetry';

const CONFLICT = { status: 409 };

describe('syncWithRetry', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.spyOn(console, 'log').mockImplementation(() => undefined);
	});

	it('returns the result without waiting when the sync works', async () => {
		const sync = vi.fn().mockResolvedValue('done');
		await expect(syncWithRetry(sync)).resolves.toBe('done');
		expect(sync).toHaveBeenCalledTimes(1);
	});

	it('tries again after 2 and then 4 seconds while another sync is running', async () => {
		const sync = vi.fn().mockRejectedValueOnce(CONFLICT).mockRejectedValueOnce(CONFLICT).mockResolvedValue('done');
		const result = syncWithRetry(sync);
		await vi.advanceTimersByTimeAsync(1999);
		expect(sync).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(1);
		expect(sync).toHaveBeenCalledTimes(2);
		await vi.advanceTimersByTimeAsync(3999);
		expect(sync).toHaveBeenCalledTimes(2);
		await vi.advanceTimersByTimeAsync(1);
		await expect(result).resolves.toBe('done');
		expect(sync).toHaveBeenCalledTimes(3);
	});

	it.each([[{ status: 500 }], [new Error('offline')], [undefined]])(
		'fails right away for any other error: %s',
		async (error) => {
			const sync = vi.fn().mockRejectedValue(error);
			await expect(syncWithRetry(sync)).rejects.toBe(error);
			expect(sync).toHaveBeenCalledTimes(1);
		}
	);

	it('stops retrying when a retry fails with another error', async () => {
		const sync = vi.fn().mockRejectedValueOnce(CONFLICT).mockRejectedValue({ status: 500 });
		const failure = expect(syncWithRetry(sync)).rejects.toEqual({ status: 500 });
		await vi.advanceTimersByTimeAsync(2000);
		await failure;
		expect(sync).toHaveBeenCalledTimes(2);
	});

	it.each([
		['the given number of retries', 2, 3],
		['8 retries by default', undefined, 9],
		['no retries', 0, 1],
	])('gives up after %s', async (_name, retries, attempts) => {
		const sync = vi.fn().mockRejectedValue(CONFLICT);
		const failure = expect(syncWithRetry(sync, retries)).rejects.toBe(CONFLICT);
		await vi.advanceTimersByTimeAsync(60 * 60 * 1000);
		await failure;
		expect(sync).toHaveBeenCalledTimes(attempts);
	});
});
