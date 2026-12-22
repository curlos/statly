import { describe, expect, it } from 'vitest';
import type { AncestorTask } from '../types/api';
import { groupTasksByName, groupTasksByParent, type GroupedDataItem } from './taskGrouping.utils';

const item = (id: string, name: string, count: number, fields: Partial<GroupedDataItem> = {}): GroupedDataItem => ({
	id,
	name,
	count,
	percentage: 0,
	type: 'task',
	...fields,
});
const ancestor = (id: string, title: string, parentId: string | null = null): AncestorTask => ({
	id,
	title,
	parentId,
	ancestorIds: parentId ? [id, parentId] : [id],
	projectId: 'project-1',
});
const summary = (items: GroupedDataItem[]) => items.map(({ name, count, percentage }) => [name, count, percentage]);

describe('groupTasksByName', () => {
	it('adds up tasks with the same name that were each done once', () => {
		const result = groupTasksByName(
			[
				item('1', 'Stretch', 1),
				item('2', 'Read', 4, { percentage: 50 }),
				item('3', 'Stretch', 1),
				item('4', 'Stretch', 1),
			],
			'count',
			8
		);
		// 3 of 8 is 37.5%
		expect(summary(result)).toEqual([
			['Read', 4, 50],
			['Stretch', 3, 37.5],
		]);
		expect(result[1].isGrouped).toBe(true);
	});

	it('does not mark a task as grouped when its name is only there once', () => {
		const [result] = groupTasksByName([item('1', 'Stretch', 1, { percentage: 33.3333 })], 'count', 3);
		expect(result).toMatchObject({ name: 'Stretch', count: 1, percentage: 33.33, isGrouped: false });
	});

	it('keeps projects and tasks done more than once apart', () => {
		const items = [
			item('1', 'Home', 1, { type: 'project' }),
			item('2', 'Home', 1, { type: 'project' }),
			item('3', 'Home', 2),
			item('4', 'Home', 2),
		];
		expect(groupTasksByName(items, 'count', 6)).toEqual(items);
	});

	it('gives back an empty list', () => {
		expect(groupTasksByName([], 'count', 0)).toEqual([]);
	});
});

describe('groupTasksByParent', () => {
	it('adds subtasks and the parent itself together under the parent', () => {
		const ancestors = {
			parent: ancestor('parent', 'Move house'),
			a: ancestor('a', 'Pack', 'parent'),
			b: ancestor('b', 'Clean', 'parent'),
		};
		const result = groupTasksByParent(
			[item('a', 'Pack', 3), item('b', 'Clean', 2), item('parent', 'Move house', 1)],
			ancestors,
			8
		);
		// 3 + 2 + 1 = 6 of 8
		expect(summary(result)).toEqual([['Move house', 6, 75]]);
		expect(result[0]).toMatchObject({ id: 'parent', projectId: 'project-1' });
	});

	it('adds up durations when asked to', () => {
		const ancestors = { parent: ancestor('parent', 'Move house'), a: ancestor('a', 'Pack', 'parent') };
		const [result] = groupTasksByParent(
			[
				{ ...item('a', 'Pack', 1), duration: 1800 },
				{ ...item('parent', 'Move house', 1), duration: 600 },
			],
			ancestors,
			9600,
			'duration'
		);
		expect(result).toMatchObject({ name: 'Move house', duration: 2400, percentage: 25 });
	});

	it('puts separate daily tasks with the same name together', () => {
		const ancestors = { a: ancestor('a', 'Stretch'), b: ancestor('b', 'Stretch') };
		const result = groupTasksByParent([item('a', 'Stretch', 1), item('b', 'Stretch', 1)], ancestors, 4);
		expect(summary(result)).toEqual([['Stretch', 2, 50]]);
	});

	it('keeps a task that is not in the task list', () => {
		expect(summary(groupTasksByParent([item('x', 'Unknown', 2)], {}, 4))).toEqual([['Unknown', 2, 50]]);
	});

	it.fails('keeps subtasks apart when their parent was never imported (known bug)', () => {
		const ancestors = { a: ancestor('a', 'Pack', 'missing'), b: ancestor('b', 'Clean', 'missing') };
		const result = groupTasksByParent([item('a', 'Pack', 3), item('b', 'Clean', 2)], ancestors, 10);
		expect(summary(result)).toEqual([
			['Pack', 3, 30],
			['Clean', 2, 20],
		]);
	});
});
