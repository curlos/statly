import { describe, expect, it } from 'vitest';
import { makeProject } from '../test-utils/fixtures';
import type { AncestorTask } from '../types/api';
import type { ProgressBarItemData } from '../types/stats';
import { aggregateNestedTasksByParent } from './nestedTaskAggregation.utils';

const ancestor = (id: string, title: string, ancestorIds = [id]): AncestorTask => ({
	id,
	title,
	parentId: ancestorIds[1] ?? null,
	ancestorIds,
	projectId: 'project-1',
});
const byId = (...tasks: AncestorTask[]) => Object.fromEntries(tasks.map((task) => [task.id, task]));
const focused = (id: string, duration: number, fields: Partial<ProgressBarItemData> = {}): ProgressBarItemData => ({
	id,
	name: id,
	duration,
	type: 'task',
	...fields,
});
const done = (id: string, name: string, count = 1): ProgressBarItemData => ({ id, name, count, type: 'task' });

const TREE = byId(
	ancestor('root', 'Website'),
	ancestor('child', 'Stats page', ['child', 'root']),
	ancestor('grandchild', 'Pie chart', ['grandchild', 'child', 'root'])
);

describe('aggregateNestedTasksByParent', () => {
	it('adds the time on every level up to the topmost task', () => {
		const result = aggregateNestedTasksByParent(
			[focused('grandchild', 100), focused('child', 50), focused('root', 30)],
			TREE,
			200,
			'duration',
			{ 'project-1': makeProject({ color: '#123456' }) }
		);
		// 100 + 50 + 30 = 180 of 200
		expect(result.aggregatedData).toEqual([
			expect.objectContaining({ id: 'root', name: 'Website', duration: 180, percentage: 90, color: '#123456' }),
		]);
		expect(result.totalMetricOnParentTask).toEqual({
			root: { value: 180, percentage: 90 },
			child: { value: 150, percentage: 75 },
			grandchild: { value: 100, percentage: 50 },
		});
		expect(result.tasksWithNoParent).toEqual(['root']);
	});

	it('shows the topmost task even when only a deep subtask has time', () => {
		const result = aggregateNestedTasksByParent([focused('grandchild', 100)], TREE, 400, 'duration');
		expect(result.aggregatedData).toEqual([
			expect.objectContaining({ name: 'Website', duration: 100, percentage: 25, color: '#808080' }),
		]);
	});

	it('treats a subtask whose parent was never imported as a topmost task', () => {
		const tasks = byId(ancestor('a', 'Pack', ['a', 'missing']), ancestor('b', 'Clean', ['b', 'missing']));
		const result = aggregateNestedTasksByParent([focused('a', 30), focused('b', 20)], tasks, 50, 'duration');
		expect(result.aggregatedData.map(({ name, duration }) => [name, duration])).toEqual([
			['Pack', 30],
			['Clean', 20],
		]);
	});

	it('keeps focus app tasks that are not real tasks, with their own numbers', () => {
		const forest = focused('forest-1', 20, { name: 'Forest study', percentage: 40 });
		const result = aggregateNestedTasksByParent([focused('root', 30), forest], TREE, 50, 'duration');
		expect(result.aggregatedData).toHaveLength(2);
		expect(result.aggregatedData[1]).toEqual(forest);
		expect(result.totalMetricOnParentTask['forest-1']).toEqual({ value: 20, percentage: 40 });
		expect(result.virtualAncestorsById['forest-1']).toMatchObject({ title: 'Forest study' });
		expect(result.tasksWithNoParent).toEqual(['root', 'forest-1']);
	});

	it('puts separate tasks with the same name that were each done once together', () => {
		const tasks = byId(
			ancestor('a', 'Stretch'),
			ancestor('b', 'Stretch'),
			ancestor('c', 'Stretch'),
			ancestor('d', 'Read'),
			ancestor('e', 'Cook')
		);
		const result = aggregateNestedTasksByParent(
			[done('a', 'Stretch'), done('b', 'Stretch'), done('c', 'Stretch'), done('d', 'Read'), done('e', 'Cook', 4)],
			tasks,
			8,
			'count',
			undefined,
			8
		);
		const shown = Object.fromEntries(
			result.aggregatedData.map(({ name, count, percentage }) => [name, [count, percentage]])
		);
		expect(result.aggregatedData).toHaveLength(3);
		expect(shown).toEqual({ Stretch: [3, 37.5], Read: [1, 12.5], Cook: [4, 50] });

		const [grouped] = Object.values(result.groupedTasksInfo);
		expect(grouped).toMatchObject({ name: 'Stretch', isGrouped: true, instanceCount: 3 });
		expect([...result.tasksWithNoParent].sort()).toEqual(['d', 'e', grouped.id].sort());
	});

	it('has nothing to show without data', () => {
		const result = aggregateNestedTasksByParent([], TREE, 0);
		expect(result.aggregatedData).toEqual([]);
		expect(result.tasksWithNoParent).toEqual([]);
	});
});
