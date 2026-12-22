import type { FocusRecord, ProjectTickTick, TaskTickTick, User } from '../types/models';

// Small, valid versions of what the backend sends. Pass only the fields a test cares about.

export const makeUser = (fields: Partial<User> = {}): User => ({
	_id: 'user-1',
	name: 'John Smith',
	email: 'john@test.com',
	displayEmail: 'john@test.com',
	...fields,
});

export const makeRing = (fields: Record<string, unknown> = {}) => ({
	id: 'ring-1',
	name: 'Ring 1',
	color: '#fa114f',
	useThemeColor: false,
	isActive: true,
	projects: {},
	goalSeconds: 3600,
	showStreakCount: true,
	goalDays: 7,
	showGoalDays: true,
	selectedDaysOfWeek: {
		monday: true,
		tuesday: true,
		wednesday: true,
		thursday: true,
		friday: true,
		saturday: true,
		sunday: true,
	},
	restDays: {},
	customDailyFocusGoal: {},
	inactivePeriods: [],
	createdAt: '2026-01-01T00:00:00.000Z',
	updatedAt: '2026-01-01T00:00:00.000Z',
	...fields,
});

export const makeUserSettings = (fields: Record<string, unknown> = {}) => ({
	userId: 'user-1',
	source: 'UserSettings',
	theme: { color: 'blue-500', colorMode: 'dark', uiTheme: 'default', useCustomColor: false, customColor: '#3b82f6' },
	autoSyncEnabled: false,
	tickTickCookieSet: false,
	defaultDateRangeInterval: 'All',
	defaultCustomStartDate: '',
	pages: {
		focusRecords: { maxFocusRecordsPerPage: 25, taskIdIncludeFocusRecordsFromSubtasks: true },
		completedTasks: { maxDaysPerPage: 7 },
		focusHoursGoal: { rings: [makeRing()] },
	},
	...fields,
});

export const makeProject = (fields: Partial<ProjectTickTick> = {}): ProjectTickTick => ({
	id: 'project-1',
	source: 'ProjectTickTick',
	name: 'Project 1',
	color: '#ff0000',
	closed: false,
	...fields,
});

export const makeTask = (fields: Partial<TaskTickTick> = {}): TaskTickTick => ({
	id: 'task-1',
	source: 'TaskTickTick',
	taskType: 'full',
	title: 'Task 1',
	projectId: 'project-1',
	completedTime: '2026-01-05T15:00:00.000Z',
	ancestorIds: [fields.id ?? 'task-1'],
	...fields,
});

export const makeFocusRecord = (fields: Partial<FocusRecord> = {}): FocusRecord => ({
	id: 'record-1',
	source: 'FocusRecordTickTick',
	startTime: '2026-01-05T15:00:00.000Z',
	endTime: '2026-01-05T16:00:00.000Z',
	duration: 3600,
	note: '',
	emotions: [],
	tasks: [
		{
			taskId: 'task-1',
			title: 'Task 1',
			projectId: 'project-1',
			projectName: 'Project 1',
			startTime: '2026-01-05T15:00:00.000Z',
			endTime: '2026-01-05T16:00:00.000Z',
			duration: 3600,
		},
	],
	...fields,
});
