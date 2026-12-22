import { describe, expect, it } from 'vitest';
import { shouldBreakAllText, truncateText } from './text.utils';

describe('shouldBreakAllText', () => {
	it.each([
		['many short words that add up to a long line of text', false],
		['x'.repeat(26), false],
		['x'.repeat(27), true],
		[`see\n${'x'.repeat(27)} here`, true],
		['', false],
		[null, false],
		[undefined, false],
	])('only breaks text with a very long word: %s', (text, expected) => {
		expect(shouldBreakAllText(text)).toBe(expected);
	});

	it('can use another limit', () => {
		expect(shouldBreakAllText('abcdef', 5)).toBe(true);
	});
});

describe('truncateText', () => {
	it.each([
		['', 5, ''],
		['Study', 5, 'Study'],
		['Studying', 5, 'Study...'],
	])('shortens "%s" to at most %i letters', (text, max, expected) => {
		expect(truncateText(text, max)).toBe(expected);
	});

	it('keeps 15 letters by default', () => {
		expect(truncateText('123456789012345')).toBe('123456789012345');
		expect(truncateText('1234567890123456')).toBe('123456789012345...');
	});
});
