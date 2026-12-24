import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as dates from './date.utils';

// Local year-month-day, worked out here so it doesn't lean on the code being tested
const ymd = (date: Date) =>
	`${date.getFullYear()}-${`${date.getMonth() + 1}`.padStart(2, '0')}-${`${date.getDate()}`.padStart(2, '0')}`;
const day = (text: string, time = '12:00') => new Date(`${text}T${time}:00`);
// Newer versions of Node put a narrow space before AM and PM
const plainSpaces = (text: string) => text.replace(/\s/g, ' ');

describe('setTimeOnDateString', () => {
	it.each([
		['12:00 AM', 0, 0],
		['12:30 AM', 0, 30],
		['9:05 AM', 9, 5],
		['12:00 PM', 12, 0],
		['11:59 PM', 23, 59],
	])('puts %s on the same day', (time, hours, minutes) => {
		const result = dates.setTimeOnDateString(day('2026-01-05', '15:45'), time);
		expect(ymd(result)).toBe('2026-01-05');
		expect([result.getHours(), result.getMinutes(), result.getSeconds()]).toEqual([hours, minutes, 0]);
	});

	it('leaves the original date alone', () => {
		const original = day('2026-01-05');
		dates.setTimeOnDateString(original, '9:00 AM');
		expect(original.getHours()).toBe(12);
	});

	it.each(['2026-01-05', '2026-07-06'])('uses midnight when no time is given (%s)', (date) => {
		expect(dates.setTimeOnDateString(day(date))).toEqual(day(date, '00:00'));
	});

	it.fails('uses midnight of the same day for an evening date when no time is given (known bug)', () => {
		expect(dates.setTimeOnDateString(day('2026-01-05', '21:00'))).toEqual(day('2026-01-05', '00:00'));
	});
});

describe('showing dates and times', () => {
	it.each([
		['00:00', '12:00 AM'],
		['09:05', '9:05 AM'],
		['12:00', '12:00 PM'],
		['23:59', '11:59 PM'],
	])('shows the time %s as %s', (time, expected) => {
		expect(dates.getTimeString(day('2026-01-05', time))).toBe(expected);
		expect(plainSpaces(dates.formatDateTime(day('2026-01-05', time)).time)).toBe(expected);
	});

	it('shows the current time when no date is given', () => {
		vi.useFakeTimers({ toFake: ['Date'], now: day('2026-01-05', '16:20') });
		expect(dates.getTimeString()).toBe('4:20 PM');
	});

	it('shows a UTC time as the local day', () => {
		// 3 AM UTC is 10 PM the day before in New York
		const { time, day: dayText } = dates.formatDateTime('2026-01-01T03:00:00.000Z');
		expect([plainSpaces(time), dayText]).toEqual(['10:00 PM', 'December 31']);
	});

	it('shows long and short days', () => {
		expect(dates.formatCheckedInDayDate(day('2026-09-05'))).toBe('September 5, 2026');
		expect(dates.getFormattedLongDay(day('2026-09-05'))).toBe('September 5, 2026');
		expect(dates.getFormattedShortMonthDay(day('2026-09-05'))).toBe('Sep 5, 2026');
	});

	it('keeps a YYYY-MM-DD date on its own day', () => {
		expect(dates.formatDateWithoutTimezone('2026-01-01')).toBe('Jan 1, 2026');
	});

	it.each(['00:00', '23:59'])('makes a zero-padded key from the local day at %s', (time) => {
		expect(dates.formatDateAsAPIKey(day('2026-01-05', time))).toBe('2026-01-05');
	});

	it.each([
		['00:00', '12:00 AM'],
		['01:00', '1:00 AM'],
		['11:00', '11:00 AM'],
		['12:00', '12:00 PM'],
		['23:00', '11:00 PM'],
	])('shows the hour %s as %s', (hour, expected) => {
		expect(dates.convertTo12HourFormat(hour)).toBe(expected);
	});

	it('names exported files after the current date and time', () => {
		vi.useFakeTimers({ toFake: ['Date'], now: day('2026-01-05', '14:04') });
		expect(dates.getFormattedDateAndTimeForFileName()).toBe('January_5_2026_2_04PM');
	});
});

describe('areDatesEqual', () => {
	it.each([
		[day('2026-01-05', '00:00'), day('2026-01-05', '23:59'), true],
		[day('2026-01-05', '23:59'), day('2026-01-06', '00:00'), false],
		[day('2026-01-05'), day('2026-02-05'), false],
		[day('2026-01-05'), day('2025-01-05'), false],
		[null, day('2026-01-05'), false],
		[null, null, false],
	])('compares only the day: %s and %s', (first, second, expected) => {
		expect(dates.areDatesEqual(first, second)).toBe(expected);
	});
});

describe('lists of days', () => {
	it.each([
		['a month starting on a Sunday', 1, '2026-01-26', '2026-03-08'],
		['a month starting on a Monday', 5, '2026-06-01', '2026-07-12'],
	])('fills a calendar with 6 Monday to Sunday weeks for %s', (_name, month, first, last) => {
		const calendar = dates.getCalendarMonth(2026, month);
		expect(calendar.map((week) => week.length)).toEqual([7, 7, 7, 7, 7, 7]);
		expect(calendar.every((week) => week[0].getDay() === 1 && week[6].getDay() === 0)).toBe(true);
		expect([ymd(calendar[0][0]), ymd(calendar[5][6])]).toEqual([first, last]);
	});

	it('can show fewer weeks in the calendar', () => {
		expect(dates.getCalendarMonth(2026, 1, 2)).toHaveLength(2);
	});

	it.each([
		['a Monday', '2026-01-05', '2026-01-05', '2026-01-11'],
		['a Sunday', '2026-01-11', '2026-01-05', '2026-01-11'],
		['a week across two years', '2026-01-01', '2025-12-29', '2026-01-04'],
		['the week the clocks go forward', '2026-03-08', '2026-03-02', '2026-03-08'],
		['the week the clocks go back', '2026-11-01', '2026-10-26', '2026-11-01'],
	])('gets Monday to Sunday for %s', (_name, date, monday, sunday) => {
		for (const time of ['00:00', '23:59']) {
			const week = dates.getAllDaysInWeekFromDate(day(date, time)).map(ymd);
			expect(week).toHaveLength(7);
			expect(new Set(week).size).toBe(7);
			expect([week[0], week[6]]).toEqual([monday, sunday]);
			expect(ymd(dates.getFirstDayOfWeek(day(date, time)))).toBe(monday);
		}
	});

	it.each([
		['2026-02-10', 28, '2026-02-28'],
		['2024-02-10', 29, '2024-02-29'],
		['2026-03-31', 31, '2026-03-31'],
		['2026-11-01', 30, '2026-11-30'],
		['2026-12-31', 31, '2026-12-31'],
	])('gets every day in the month of %s', (date, count, last) => {
		const days = dates.getAllDaysInMonthFromDate(day(date)).map(ymd);
		expect(new Set(days).size).toBe(count);
		expect([days[0], days[days.length - 1]]).toEqual([`${date.slice(0, 7)}-01`, last]);
	});

	it.each([
		[2026, 365],
		[2024, 366],
		[2100, 365],
	])('gets every day in %i once', (year, count) => {
		for (const list of [dates.getAllDaysInYearFromDate(day(`${year}-06-15`)), dates.getAllDatesInYear(year)]) {
			const days = list.map(ymd);
			expect([days.length, new Set(days).size]).toEqual([count, count]);
			expect([days[0], days[count - 1]]).toEqual([`${year}-01-01`, `${year}-12-31`]);
		}
	});

	it.each([
		['one day', day('2026-01-05'), day('2026-01-05'), ['2026-01-05']],
		[
			'late one day to early the next',
			day('2026-01-05', '23:00'),
			day('2026-01-06', '01:00'),
			['2026-01-05', '2026-01-06'],
		],
		['clocks going forward', day('2026-03-07'), day('2026-03-09'), ['2026-03-07', '2026-03-08', '2026-03-09']],
		['clocks going back', day('2026-10-31'), day('2026-11-02'), ['2026-10-31', '2026-11-01', '2026-11-02']],
		['a leap day', day('2024-02-28'), day('2024-03-01'), ['2024-02-28', '2024-02-29', '2024-03-01']],
		['an end before the start', day('2026-01-06'), day('2026-01-05'), []],
	])('gets each day in a range: %s', (_name, start, end, expected) => {
		expect(dates.getAllDaysInRange(start, end).map(ymd)).toEqual(expected);
	});

	it.each([
		['2026-01-31', '2026-02-28', '2026-04-30'],
		['2024-01-31', '2024-02-29', '2024-04-30'],
		['2026-01-15', '2026-02-15', '2026-04-15'],
	])('gets the same day in all 12 months, or the last day of shorter ones (%s)', (date, february, april) => {
		const months = dates.getAllMonths(day(date));
		expect(months.map((month) => month.getMonth())).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
		expect([ymd(months[1]), ymd(months[3])]).toEqual([february, april]);
	});

	it('splits a day into 24 empty hours', () => {
		const blocks = Object.values(dates.getDailyHourBlocks());
		expect(blocks).toHaveLength(24);
		expect(blocks[0]).toEqual({ from: '00:00', to: '01:00', seconds: 0 });
		expect(blocks[23]).toEqual({ from: '23:00', to: '24:00', seconds: 0 });
	});
});

describe('getDateRangeFromSelectedDates', () => {
	it('uses the first and last day', () => {
		expect(dates.getDateRangeFromSelectedDates([day('2025-12-31'), day('2026-01-01'), day('2026-01-02')])).toEqual({
			startDate: 'December 31, 2025',
			endDate: 'January 2, 2026',
		});
	});

	it('has no dates when nothing is selected', () => {
		expect(dates.getDateRangeFromSelectedDates([])).toEqual({ startDate: null, endDate: null });
	});
});

describe('parseDateRange', () => {
	it.each([
		['day', 'January 5, 2026', '2026-01-05', '2026-01-05'],
		['week', 'Dec 29, 2025 - Jan 4, 2026', '2025-12-29', '2026-01-04'],
		['month', 'February 2026', '2026-02-01', '2026-02-28'],
		['month', 'February 2024', '2024-02-01', '2024-02-29'],
		['month', 'December 2025', '2025-12-01', '2025-12-31'],
		['year', '2024', '2024-01-01', '2024-12-31'],
		['Year', '2026', '2026-01-01', '2026-12-31'],
	])('reads the %s "%s"', (type, value, start, end) => {
		const { startDate, endDate } = dates.parseDateRange(type, value);
		expect([ymd(startDate), ymd(endDate)]).toEqual([start, end]);
	});

	it('refuses an unknown kind of range', () => {
		expect(() => dates.parseDateRange('decade', '2020')).toThrow('Unsupported range type: decade');
	});
});

describe('first day of a period', () => {
	it('gets the first day of the month and year', () => {
		expect(ymd(dates.getFirstDayOfMonth(day('2024-02-29')))).toBe('2024-02-01');
		expect(ymd(dates.getFirstDayOfYear(day('2024-12-31')))).toBe('2024-01-01');
	});
});

// Wednesday. Its week is Monday March 16 to Sunday March 22.
describe('when today is March 18, 2026', () => {
	beforeEach(() => {
		vi.useFakeTimers({ toFake: ['Date'], now: day('2026-03-18', '15:00') });
	});

	it.each([
		['2026-03-18', '00:00', { day: true, week: true, month: true, year: true }],
		['2026-03-18', '23:59', { day: true, week: true, month: true, year: true }],
		['2026-03-16', '00:00', { day: false, week: true, month: true, year: true }],
		['2026-03-22', '23:59', { day: false, week: true, month: true, year: true }],
		['2026-03-15', '23:59', { day: false, week: false, month: true, year: true }],
		['2026-03-23', '00:00', { day: false, week: false, month: true, year: true }],
		['2026-04-18', '12:00', { day: false, week: false, month: false, year: true }],
		['2025-03-18', '12:00', { day: false, week: false, month: false, year: false }],
	])('knows whether %s %s is in the current day, week, month and year', (date, time, expected) => {
		const value = day(date, time);
		expect({
			day: dates.isCurrentDay(value),
			week: dates.isCurrentWeek(value),
			month: dates.isCurrentMonth(value),
			year: dates.isCurrentYear(value),
		}).toEqual(expected);
	});

	it.each([
		// The period being left contains today, so go to today
		['2026-07-10', 'Year', 'Month', '2026-03-18'],
		['2026-03-01', 'Month', 'Day', '2026-03-18'],
		['2026-03-16', 'Week', 'Day', '2026-03-18'],
		['2026-03-22', 'Week', 'Month', '2026-03-18'],
		['2026-03-18', 'Day', 'Week', '2026-03-18'],
		['2020-01-01', 'All', 'Day', '2026-03-18'],
		['2020-01-01', 'Custom', 'Month', '2026-03-18'],
		// A past or future period goes to its first day
		['2025-07-10', 'Year', 'Day', '2025-01-01'],
		['2025-07-10', 'Year', 'Week', '2025-01-01'],
		['2025-07-10', 'Year', 'Month', '2025-01-01'],
		['2027-07-10', 'Year', 'Month', '2027-01-01'],
		['2026-01-20', 'Month', 'Day', '2026-01-01'],
		['2026-01-20', 'Month', 'Week', '2026-01-01'],
		['2026-03-15', 'Week', 'Day', '2026-03-09'],
		// Going to a bigger period keeps the date
		['2026-03-12', 'Week', 'Month', '2026-03-12'],
		['2026-03-12', 'Week', 'Year', '2026-03-12'],
		['2026-03-17', 'Day', 'Week', '2026-03-17'],
		['2026-03-17', 'Day', 'Month', '2026-03-17'],
		['2026-01-20', 'Month', 'Year', '2026-01-20'],
		['2025-07-10', 'Year', 'All', '2025-07-10'],
		['2025-07-10', 'Year', 'Custom', '2025-07-10'],
	])('goes from %s (%s) to %s at %s', (date, from, to, expected) => {
		expect(ymd(dates.getSmartDateForIntervalChange(day(date), from, to))).toBe(expected);
	});
});
