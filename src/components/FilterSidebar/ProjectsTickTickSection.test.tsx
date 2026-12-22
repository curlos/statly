import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { API_URL } from '../../mocks/handlers';
import { server } from '../../mocks/server';
import { makeProject, makeRing, makeUserSettings } from '../../test-utils/fixtures';
import { renderWithApp } from '../../test-utils/render';
import { getTestParams } from '../../test-utils/testUrl';
import ProjectsTickTickSection from './ProjectsTickTickSection';

const PROJECTS = [
	makeProject({ id: 'home', name: 'Home', sortOrder: 3 }),
	makeProject({ id: 'work', name: 'Work', sortOrder: 1 }),
	makeProject({ id: 'novels', name: 'Novels', groupId: 'books', sortOrder: 5 }),
	makeProject({ id: 'lost', name: 'Lost', groupId: 'deleted-group', sortOrder: 4 }),
	makeProject({ id: 'old', name: 'Old', closed: true }),
	{ id: 'todoist-1', source: 'ProjectTodoist', name: 'Todoist Project' },
];

const setProjects = (projects: unknown[]) =>
	server.use(
		http.get(`${API_URL}/projects`, () => HttpResponse.json(projects)),
		http.get(`${API_URL}/projects/project-groups`, () =>
			HttpResponse.json([
				{ id: 'books', name: 'Books', sortOrder: 2 },
				{ id: 'empty', name: 'Empty Group', sortOrder: 0 },
			])
		)
	);

beforeEach(() => setProjects(PROJECTS));

const box = (name: string) => screen.getByRole<HTMLInputElement>('checkbox', { name });
const openGroup = (name: string) => fireEvent.click(screen.getByRole('button', { name: new RegExp(name) }));

describe('ProjectsTickTickSection', () => {
	const renderAt = async (url: string) => {
		renderWithApp(<ProjectsTickTickSection page="focus-records-page" />, { url });
		await screen.findByRole('checkbox', { name: 'Work' });
	};

	it("lists projects and groups in the user's order, with archived ones last", async () => {
		await renderAt('/focus-records');
		const names = ['Work', 'Books', 'Home', 'Lost', 'Archived'];
		const elements = names.map((name) => screen.getByText(name));
		const inOrder = [...elements].sort((a, b) =>
			a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
		);
		expect(inOrder.map((element) => element.textContent)).toEqual(names);
		expect(screen.queryByText('Empty Group')).toBeNull();
		expect(screen.queryByText('Todoist Project')).toBeNull();
	});

	it('filters by several projects, also from groups and archived ones, from page 1', async () => {
		await renderAt('/focus-records?search=a&page=3');
		fireEvent.click(box('Work'));
		expect(getTestParams()).toEqual({ search: 'a', projects: 'work' });
		openGroup('Books');
		fireEvent.click(box('Novels'));
		openGroup('Archived');
		fireEvent.click(box('Old'));
		expect(getTestParams()).toEqual({ search: 'a', projects: 'work,novels,old' });
		fireEvent.click(box('Novels'));
		expect(getTestParams()).toEqual({ search: 'a', projects: 'work,old' });
	});

	it('ticks the projects in the URL', async () => {
		await renderAt('/focus-records?projects=home');
		expect([box('Home').checked, box('Work').checked]).toEqual([true, false]);
	});

	it('is hidden for someone without TickTick projects', async () => {
		setProjects([]);
		renderWithApp(<ProjectsTickTickSection page="focus-records-page" />);
		expect(screen.getByText('Projects (TickTick)')).toBeTruthy();
		await waitFor(() => expect(screen.queryByText('Projects (TickTick)')).toBeNull());
	});
});

describe('ProjectsTickTickSection for a focus goal', () => {
	let savedRings: { id: string; projects: Record<string, boolean> }[] | undefined;

	beforeEach(() => {
		savedRings = undefined;
		const rings = [
			makeRing({ projects: { home: true } }),
			makeRing({ id: 'ring-2', name: 'Ring 2', projects: { old: true } }),
		];
		server.use(
			http.get(`${API_URL}/user-settings`, () =>
				HttpResponse.json(makeUserSettings({ pages: { focusHoursGoal: { rings } } }))
			),
			http.put(`${API_URL}/user-settings/edit`, async ({ request }) => {
				const body = (await request.json()) as {
					pages: { focusHoursGoal: { rings: NonNullable<typeof savedRings> } };
				};
				savedRings = body.pages.focusHoursGoal.rings;
				return HttpResponse.json({});
			})
		);
	});

	const renderGoal = async () => {
		renderWithApp(<ProjectsTickTickSection page="focus-time-goal" />, { url: '/focus-time-goal' });
		await waitFor(() => expect(box('Home').checked).toBe(true));
	};
	const savedProjects = () => savedRings?.map(({ id, projects }) => [id, projects]);

	it('saves the choice in the ring, not in the URL, and leaves other rings alone', async () => {
		await renderGoal();
		fireEvent.click(box('Work'));
		await waitFor(() =>
			expect(savedProjects()).toEqual([
				['ring-1', { home: true, work: true }],
				['ring-2', { old: true }],
			])
		);
		expect(getTestParams()).toEqual({});
	});

	it('shows the chosen projects, and can remove them all at once', async () => {
		await renderGoal();
		fireEvent.click(screen.getByRole('button', { name: 'Remove filter for Projects (TickTick): Home' }));
		await waitFor(() =>
			expect(savedProjects()).toEqual([
				['ring-1', { home: false }],
				['ring-2', { old: true }],
			])
		);
	});
});
