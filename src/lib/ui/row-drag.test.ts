import { describe, expect, it } from 'vitest';
import { dropIndex } from './row-drag';

describe('dropIndex', () => {
	it('stays put until the row is past half of its neighbour', () => {
		expect(dropIndex(1, 0, 52, 4)).toBe(1);
		expect(dropIndex(1, 25, 52, 4)).toBe(1);
		expect(dropIndex(1, 27, 52, 4)).toBe(2);
		expect(dropIndex(1, -60, 52, 4)).toBe(0);
	});

	it('stops at the first and last rows', () => {
		expect(dropIndex(1, -500, 52, 4)).toBe(0);
		expect(dropIndex(1, 500, 52, 4)).toBe(3);
	});
});
