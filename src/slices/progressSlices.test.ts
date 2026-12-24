import { describe, expect, it } from 'vitest';
import store from '../store/store';
import * as importing from './importProgressSlice';
import * as sentiment from './sentimentAnalysisSlice';

const { dispatch, getState } = store;

const makeChunk = (chunkIndex: number, status: sentiment.ChunkStatus['status']): sentiment.ChunkStatus => ({
	chunkIndex,
	recordCount: 1,
	startRecord: chunkIndex + 1,
	endRecord: chunkIndex + 1,
	status,
});
const makeBatch = (batchIndex: number, status: importing.BatchStatus['status']): importing.BatchStatus => ({
	batchIndex,
	fileNames: [`${batchIndex}.json`],
	status,
});

describe('note analysis progress', () => {
	const start = (...statuses: sentiment.ChunkStatus['status'][]) =>
		dispatch(
			sentiment.setChunks({ chunks: statuses.map((status, i) => makeChunk(i, status)), recordIds: ['a', 'b'] })
		);

	it.each([
		[[], false],
		[['idle'], true],
		[['success', 'analyzing'], true],
		[['success', 'error'], false],
	] as [sentiment.ChunkStatus['status'][], boolean][])(
		'with chunks %j, still analyzing is %s',
		(statuses, expected) => {
			start(...statuses);
			expect(sentiment.selectIsAnalyzing(getState())).toBe(expected);
		}
	);

	it('cancels only the chunks that have not started', () => {
		start('success', 'analyzing', 'idle');
		dispatch(sentiment.cancelAnalysis());
		const chunks = sentiment.selectSentimentChunks(getState());
		expect(chunks.map(({ status }) => status)).toEqual(['success', 'analyzing', 'error']);
		expect(chunks[2].errorMessage).toBe('Cancelled by user');
		expect(sentiment.selectSentimentCancelled(getState())).toBe(true);
	});

	it('is no longer cancelled when a new analysis starts', () => {
		dispatch(sentiment.cancelAnalysis());
		start('idle');
		expect(sentiment.selectSentimentCancelled(getState())).toBe(false);
	});

	it('updates one chunk and ignores one that is gone', () => {
		start('analyzing', 'idle');
		dispatch(sentiment.updateChunk({ index: 0, chunk: { status: 'success' } }));
		dispatch(sentiment.updateChunk({ index: 5, chunk: { status: 'error' } }));
		expect(sentiment.selectSentimentChunks(getState())).toEqual([makeChunk(0, 'success'), makeChunk(1, 'idle')]);
	});
});

describe('import progress', () => {
	it.each([
		[[], false],
		[['idle'], true],
		[['success', 'importing'], true],
		[['success', 'error'], false],
	] as [importing.BatchStatus['status'][], boolean][])(
		'with batches %j, still importing is %s',
		(statuses, expected) => {
			dispatch(importing.setBatches(statuses.map((status, i) => makeBatch(i, status))));
			expect(importing.selectIsImporting(getState())).toBe(expected);
		}
	);

	it('updates one batch and ignores one that is gone', () => {
		dispatch(importing.setBatches([makeBatch(0, 'importing'), makeBatch(1, 'idle')]));
		dispatch(importing.updateBatch({ index: 0, batch: { status: 'error', errorMessage: 'No' } }));
		// An import can be reset while a request is still running
		dispatch(importing.updateBatch({ index: 5, batch: { status: 'error' } }));
		expect(importing.selectImportBatches(getState())).toEqual([
			{ ...makeBatch(0, 'error'), errorMessage: 'No' },
			makeBatch(1, 'idle'),
		]);
	});
});
