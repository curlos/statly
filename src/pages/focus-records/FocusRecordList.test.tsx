import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { ComponentProps } from 'react';
import { describe, expect, it } from 'vitest';
import { API_URL } from '../../mocks/handlers';
import { server } from '../../mocks/server';
import { makeFocusRecord, makeUserSettings } from '../../test-utils/fixtures';
import { renderWithApp } from '../../test-utils/render';
import FocusRecordList from './FocusRecordList';

const renderList = (props: Partial<ComponentProps<typeof FocusRecordList>> = {}) =>
	renderWithApp(
		<FocusRecordList
			isFetching={false}
			focusRecords={[]}
			emotionCounts={{}}
			showEmotionCount={false}
			sortByOptions={['Newest', 'Oldest']}
			showFilterSidebar={false}
			setShowFilterSidebar={() => undefined}
			{...props}
		/>,
		{ url: '/focus-records' }
	);

const RECORDS = [makeFocusRecord({ id: 'b', note: 'Second note' }), makeFocusRecord({ id: 'a', note: 'First note' })];

describe('FocusRecordList', () => {
	it('shows a card per record, in the given order', async () => {
		renderList({ focusRecords: RECORDS });
		const cards = await screen.findAllByRole('article');
		expect(cards.map((card) => card.textContent?.match(/(First|Second) note/)?.[0])).toEqual([
			'Second note',
			'First note',
		]);
		expect(screen.queryByText('No Focus Records')).toBeNull();
	});

	it('shows neither old records nor the empty message while loading', () => {
		renderList({ focusRecords: RECORDS, isFetching: true });
		expect(screen.queryAllByRole('article')).toEqual([]);
		expect(screen.queryByText('No Focus Records')).toBeNull();
	});

	it.each([
		[false, /Add TickTick Cookie & Sync/],
		[true, /Sync Now/],
	])('says when there is nothing, and offers to sync (cookie set: %s)', async (tickTickCookieSet, name) => {
		server.use(
			http.get(`${API_URL}/user-settings`, () => HttpResponse.json(makeUserSettings({ tickTickCookieSet })))
		);
		renderList();
		expect(screen.getByText('No Focus Records')).toBeTruthy();
		await screen.findByRole('button', { name });
	});
});
