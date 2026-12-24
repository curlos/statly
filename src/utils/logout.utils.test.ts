import { expect, it, vi } from 'vitest';
import { setBatches, setModalOpen } from '../slices/importProgressSlice';
import { setModalState } from '../slices/modalSlice';
import { setChunks } from '../slices/sentimentAnalysisSlice';
import store from '../store/store';
import { logIn } from '../test-utils/render';
import { handleLogout } from './logout.utils';

it('logging out leaves nothing of the user behind', () => {
	// jsdom can't open the login page, and logs that
	vi.spyOn(console, 'error').mockImplementation(() => undefined);
	logIn();
	localStorage.setItem('focusHoursGoalPageSettings', '{}');
	sessionStorage.setItem('other', '1');
	store.dispatch(setModalState({ modalId: 'ModalSidebar', isOpen: true }));
	store.dispatch(setBatches([{ batchIndex: 0, fileNames: ['a.json'], status: 'importing' }]));
	store.dispatch(setModalOpen(true));
	store.dispatch(setChunks({ chunks: [], recordIds: ['record-1'] }));

	handleLogout(store.dispatch);

	const { user, modals, importProgress, sentimentAnalysis } = store.getState();
	expect(user).toEqual({ user: null, token: null, isLoggedIn: false });
	expect(modals.modals.ModalSidebar.isOpen).toBe(false);
	expect(importProgress).toMatchObject({ batches: [], isModalOpen: false });
	expect(sentimentAnalysis.recordIds).toEqual([]);
	expect(localStorage.length).toBe(0);
	expect(sessionStorage.length).toBe(0);
});
