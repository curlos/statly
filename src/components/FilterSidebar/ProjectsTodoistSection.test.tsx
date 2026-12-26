import { fireEvent, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { API_URL } from '../../mocks/handlers';
import { server } from '../../mocks/server';
import { renderWithApp } from '../../test-utils/render';
import { getTestParams } from '../../test-utils/testUrl';
import ProjectsTodoistSection from './ProjectsTodoistSection';

const project = { source: 'ProjectTodoist', color: 'red' };

describe('ProjectsTodoistSection', () => {
	it('shows active and archived projects with just their name, and filters by them', async () => {
		server.use(
			http.get(`${API_URL}/projects`, () =>
				HttpResponse.json([
					{ ...project, id: 't1', name: 'Inbox', isInboxProject: true },
					{ ...project, id: 't2', name: 'Errands' },
					{ ...project, id: 't3', name: 'Old job', isArchived: true },
				])
			)
		);
		renderWithApp(<ProjectsTodoistSection />, { url: '/completed-tasks' });

		await screen.findByRole('checkbox', { name: 'Inbox' });
		fireEvent.click(screen.getByText('Archived'));
		const names = screen
			.getAllByRole('checkbox')
			.map((checkbox) => checkbox.closest('label')?.lastChild?.textContent);
		expect(names).toEqual(['Inbox', 'Errands', 'Old job']);

		fireEvent.click(screen.getByRole('checkbox', { name: 'Old job' }));
		expect(getTestParams()).toEqual({ 'projects-todoist': 't3' });
	});
});
