import { describe, expect, it } from 'vitest';
import { getStrokeWidthByDataLength } from './chart.utils';
import { getPieChartPaddingAngle } from './pieChart.utils';

describe('charts with more data', () => {
	it.each([
		[0, 3],
		[50, 3],
		[51, 2],
		[150, 2],
		[151, 1.5],
		[400, 1.5],
		[401, 1],
		[700, 1],
		[701, 0.5],
	])('draws a line of %i points %f thick', (points, width) => {
		expect(getStrokeWidthByDataLength(points)).toBe(width);
	});

	it.each([
		[0, 2],
		[10, 2],
		[11, 1],
		[25, 1],
		[26, 0.5],
		[100, 0.5],
		[101, 0.25],
		[300, 0.25],
		[301, 0.2],
		[700, 0.2],
		[701, 0.01],
	])('puts a gap between %i pie slices of %f', (slices, gap) => {
		expect(getPieChartPaddingAngle(slices)).toBe(gap);
	});
});
