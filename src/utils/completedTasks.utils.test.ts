import { describe, expect, it } from 'vitest';
import { makeProject, makeTask } from '../test-utils/fixtures';
import {
	serializeDayWithCompletedTasks,
	serializeNestedDay,
	serializeNestedTaskNode,
	serializeTaskToMarkdown,
} from './completedTasks.utils';

const task = (title: string, fields = {}) => makeTask({ id: title, title, ...fields });
const node = (directCompletedSubtasks = [] as ReturnType<typeof task>[], children = {}) => ({
	directCompletedSubtasks,
	parentDirectChildrenCompletedTasks: children,
});
const tasksById = { Website: task('Website'), Stats: task('Stats') };
const projectsById = { 'project-1': makeProject({ name: 'Work' }) };

describe('serializeDayWithCompletedTasks', () => {
	it('lists each group of tasks under its parent', () => {
		const markdown = serializeDayWithCompletedTasks(
			'January 05, 2026',
			[
				{ name: 'Website', completedSubtasks: [task('Fix'), task('Skip it', { status: -1 })] },
				{ name: 'Home', completedSubtasks: [task('Clean')] },
			],
			3
		);
		expect(markdown.split('\n')).toEqual([
			'### 📅 January 5, 2026 (3)',
			'',
			'📝 Website',
			'- [x] Fix',
			'- ❌ Skip it',
			'',
			'📝 Home',
			'- [x] Clean',
		]);
	});

	it('keeps two-digit days as they are', () => {
		expect(serializeDayWithCompletedTasks('January 10, 2026', [], 0)).toContain('January 10, 2026 (0)');
	});
});

describe('serializeTaskToMarkdown', () => {
	it('uses the title, or the content of tasks without one', () => {
		expect(serializeTaskToMarkdown(task('Fix'))).toBe('Fix');
		expect(serializeTaskToMarkdown(task('', { content: 'From Todoist' }))).toBe('From Todoist');
		expect(serializeTaskToMarkdown(task(''))).toBe('');
	});
});

describe('nested tasks', () => {
	it('indents every level and names the project', () => {
		const tree = node([task('Deploy')], { Stats: node([task('Pie chart')]) });
		expect(serializeNestedTaskNode('Website', tree, tasksById, 0, projectsById).split('\n')).toEqual([
			'- **Website** - (Work)',
			'  - [x] Deploy',
			'  - **Stats** - (Work)',
			'    - [x] Pie chart',
		]);
	});

	it('does not repeat a task that is only nested under itself', () => {
		const tree = node([], { Website: node([task('Website')]) });
		expect(serializeNestedTaskNode('Website', tree, tasksById, 0).split('\n')).toEqual([
			'- **Website**',
			'  - [x] Website',
		]);
	});

	it('names tasks that were grouped by name', () => {
		expect(serializeNestedTaskNode('grouped-Stretch', node([task('Stretch')]), {}, 0).split('\n')).toEqual([
			'- **Stretch**',
			'  - [x] Stretch',
		]);
	});

	it('leaves out unknown tasks and tasks with nothing completed', () => {
		expect(serializeNestedTaskNode('missing', node([task('Fix')]), tasksById, 0)).toBe('');
		expect(serializeNestedTaskNode('Website', node(), tasksById, 0)).toBe('');
	});

	it('shows a whole day with a blank line between topmost tasks', () => {
		const dayData = { taskCount: 2, Website: node([task('Deploy')]), Stats: node([task('Pie chart')]) };
		expect(serializeNestedDay('January 05, 2026', dayData, tasksById).split('\n')).toEqual([
			'### 📅 January 5, 2026 (2)',
			'',
			'- **Website**',
			'  - [x] Deploy',
			'',
			'- **Stats**',
			'  - [x] Pie chart',
		]);
	});
});
