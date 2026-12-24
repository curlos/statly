import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../mocks/handlers';
import { server } from '../../mocks/server';
import { makeUserSettings } from '../../test-utils/fixtures';
import { renderWithApp } from '../../test-utils/render';
import { MEDALS_GAMES } from '../medals/medalsLinks';
import CardImage from './CardImage';

// An image someone uploaded when that was possible
const UPLOADED = 'https://images.test/uploaded.webp';
const CARDS = MEDALS_GAMES['BO2 (CALLING CARDS)'].MEDALS_OBJ.GENERAL as string[];

let sent: { pages: { challenges: { selectedChallengeCardImage: unknown } } }[];

const open = async (imageSrc: string) => {
	const settings = makeUserSettings();
	Object.assign(settings.pages, { challenges: { selectedChallengeCardImage: { focus: imageSrc, tasks: 'b' } } });
	server.use(
		http.get(`${API_URL}/user-settings`, () => HttpResponse.json(settings)),
		http.put(`${API_URL}/user-settings/edit`, async ({ request }) => {
			sent.push((await request.json()) as (typeof sent)[number]);
			return HttpResponse.json(settings);
		})
	);
	const view = renderWithApp(<CardImage cardType="focus" page="challenges" imageSrc={imageSrc} />);
	fireEvent.click(screen.getByRole('button', { name: 'Change Focus card image' }));
	await screen.findByRole('radiogroup');
	return view;
};
const savedImage = () => sent[0].pages.challenges.selectedChallengeCardImage;

// Images only load once they're on the screen, which jsdom never says
class EverythingOnScreen {
	constructor(private callback: (entries: object[]) => void) {}
	observe() {
		this.callback([{ isIntersecting: true }]);
	}
	disconnect() {}
}

beforeEach(() => {
	sent = [];
	vi.stubGlobal('IntersectionObserver', EverythingOnScreen);
});
afterEach(() => vi.unstubAllGlobals());

describe('choosing a card image', () => {
	it("offers Statly's own sets and nothing to upload", async () => {
		await open(CARDS[0]);
		fireEvent.click(screen.getByText('BO2 (CALLING CARDS)'));
		expect(await screen.findByText('BF1 (MEDALS)')).toBeTruthy();
		expect(screen.queryByText('CUSTOM')).toBeNull();
		expect(document.querySelector('input[type=file]')).toBeNull();
	});

	it('saves the picked image', async () => {
		await open(CARDS[0]);
		fireEvent.click(screen.getAllByRole('radio')[1]);
		fireEvent.click(screen.getByRole('button', { name: 'Ok' }));
		await waitFor(() => expect(sent).toHaveLength(1));
		expect(savedImage()).toEqual({ focus: CARDS[1], tasks: 'b' });
	});

	it('still shows an image that was uploaded before, and opens on the first set', async () => {
		const { container } = await open(UPLOADED);
		expect(container.querySelector(`img[src="${UPLOADED}"]`)).toBeTruthy();
		expect(screen.getAllByRole('radio').some((radio) => radio.getAttribute('aria-checked') === 'true')).toBe(false);
		expect(screen.getByText('BO2 (CALLING CARDS)')).toBeTruthy();
	});
});
