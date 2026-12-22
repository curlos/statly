import { expect, it } from 'vitest';
import store from '../store/store';
import { setModalState } from './modalSlice';

it('opens one modal without the others, and closing it clears what it showed', () => {
	const modal = (id: string) => store.getState().modals.modals[id];
	store.dispatch(setModalState({ modalId: 'ModalErrorMessenger', isOpen: true, props: { error: 'No' } }));
	expect(modal('ModalErrorMessenger')).toEqual({ isOpen: true, props: { error: 'No' } });
	expect(modal('ModalSidebar').isOpen).toBe(false);

	store.dispatch(setModalState({ modalId: 'ModalErrorMessenger', isOpen: false }));
	expect(modal('ModalErrorMessenger')).toEqual({ isOpen: false, props: {} });
});
