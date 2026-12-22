import { describe, expect, it } from 'vitest';
import { makeTask } from '../../../test-utils/fixtures';
import type { Task } from '../../../types/models';
import {
	getGroupedSubtasksAndParentTasks,
	getTasksWithParentIdAndNoParent,
} from './getGroupedSubtasksAndParentTasks.util';

const root = makeTask({ id: 'root' });
const child = makeTask({ id: 'child', parentId: 'root', ancestorIds: ['child', 'root'] });
const grandchild = makeTask({ id: 'grandchild', parentId: 'child', ancestorIds: ['grandchild', 'child', 'root'] });
const orphan = makeTask({ id: 'orphan', parentId: 'missing', ancestorIds: ['orphan', 'missing'] });
const ancestorTasksById = { root, child, grandchild, orphan };

const group = (completedTasksForDay: Task[]) => {
	const result = getGroupedSubtasksAndParentTasks({ completedTasksForDay, ancestorTasksById });
	return {
		groups: Object.fromEntries(
			Object.entries(result.groupedSubtasksByParentTask).map(([id, tasks]) => [id, tasks.map((task) => task.id)])
		),
		parents: result.parentTasks.map((task) => task.id),
	};
};

describe('getGroupedSubtasksAndParentTasks', () => {
	it('puts subtasks under their direct parent, and a task without one under itself', () => {
		expect(group([child, grandchild, root])).toEqual({
			groups: { root: ['child', 'root'], child: ['grandchild'] },
			parents: ['root'],
		});
	});

	it('treats a subtask whose parent was never imported as a parent', () => {
		expect(group([orphan])).toEqual({ groups: { orphan: ['orphan'] }, parents: ['orphan'] });
	});

	it('lists a task completed twice in a day twice, but as one parent', () => {
		expect(group([root, root])).toEqual({ groups: { root: ['root', 'root'] }, parents: ['root'] });
	});

	it('skips missing tasks', () => {
		expect(group([undefined as unknown as Task, root]).parents).toEqual(['root']);
	});
});

describe('getTasksWithParentIdAndNoParent', () => {
	it('finds the parent of a task and of everything above it', () => {
		expect(getTasksWithParentIdAndNoParent({ completedTasksForDay: [grandchild], ancestorTasksById })).toEqual({
			tasksWithParentId: { grandchild: 'child', child: 'root', root: null },
			tasksWithNoParent: ['root'],
		});
	});

	it('leaves out a parent that was never imported', () => {
		expect(getTasksWithParentIdAndNoParent({ completedTasksForDay: [orphan], ancestorTasksById })).toEqual({
			tasksWithParentId: { orphan: null },
			tasksWithNoParent: ['orphan'],
		});
	});

	it('includes a task without any ancestors only when asked to', () => {
		const completedTasksForDay = [makeTask({ id: 'alone', ancestorIds: [] })];
		const find = (includeDirectParentTasksWithNoChild?: boolean) =>
			getTasksWithParentIdAndNoParent({
				completedTasksForDay,
				ancestorTasksById,
				includeDirectParentTasksWithNoChild,
			}).tasksWithNoParent;
		expect(find()).toEqual([]);
		expect(find(true)).toEqual(['alone']);
	});
});
