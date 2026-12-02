import { describe, expect, it } from 'vitest';
import {
	besideRect,
	isReachable,
	newNoteRect,
	placeNote,
	rescue,
	screenOf,
	tidyColumns,
	tidyNotes,
	tidyOrder,
	usableSize,
	type Screen
} from './placement';

// A 1920×1080 primary monitor with a 40px taskbar, and a 2560×1440 monitor
// to its left (negative x).
const primary: Screen = { workArea: { x: 0, y: 0, width: 1920, height: 1040 }, scale: 1 };
const left: Screen = { workArea: { x: -2560, y: 0, width: 2560, height: 1400 }, scale: 1 };
const note = (x: number, y: number) => ({ x, y, width: 276, height: 276 });

describe('isReachable', () => {
	it('is true for a note well inside a screen', () => {
		expect(isReachable(note(100, 100), [primary])).toBe(true);
	});

	it('needs 48px of the header on screen', () => {
		expect(isReachable(note(1900, 100), [primary])).toBe(false);
		expect(isReachable(note(1700, 100), [primary])).toBe(true);
	});

	it('is false when the header is behind the taskbar', () => {
		expect(isReachable(note(100, 1030), [primary])).toBe(false);
	});

	it('follows a monitor at negative coordinates', () => {
		expect(isReachable(note(-500, 100), [primary, left])).toBe(true);
		expect(isReachable(note(-500, 100), [primary])).toBe(false);
	});
});

describe('rescue', () => {
	it('pulls a note back inside the screen it mostly overlaps', () => {
		expect(rescue(note(1900, 100), [primary])).toEqual(note(1644, 100));
	});

	it('moves a note from a missing monitor to the nearest screen', () => {
		expect(rescue(note(-500, 100), [primary])).toEqual(note(0, 100));
	});

	it('shrinks a note bigger than the screen', () => {
		expect(rescue({ x: -10, y: 0, width: 3000, height: 500 }, [primary])).toEqual({
			x: 0,
			y: 0,
			width: 1920,
			height: 500
		});
	});
});

describe('placeNote', () => {
	it('goes home when home is reachable', () => {
		expect(placeNote(note(100, 100), { x: -500, y: 100 }, [primary, left])).toEqual(
			note(-500, 100)
		);
	});

	it('stays put when home is gone but where it is now is fine', () => {
		expect(placeNote(note(100, 100), { x: -500, y: 100 }, [primary])).toEqual(note(100, 100));
	});

	it('is rescued when neither home nor where it is now is reachable', () => {
		expect(placeNote(note(-500, 100), { x: -600, y: 100 }, [primary])).toEqual(note(0, 100));
	});

	it('uses where it is now when it has no home', () => {
		expect(placeNote(note(100, 100), null, [primary])).toEqual(note(100, 100));
	});
});

describe('newNoteRect', () => {
	it('puts the cursor on the header, 24px in from the paper’s left edge', () => {
		expect(newNoteRect({ x: 500, y: 500 }, primary)).toEqual(note(468, 482));
	});

	it('scales with the monitor', () => {
		const hiDpi: Screen = { ...primary, scale: 1.5 };
		expect(newNoteRect({ x: 500, y: 500 }, hiDpi)).toEqual({
			x: 452,
			y: 473,
			width: 414,
			height: 414
		});
	});

	it('stays inside the work area near a corner', () => {
		expect(newNoteRect({ x: 1910, y: 1035 }, primary)).toEqual(note(1644, 764));
	});
});

describe('besideRect', () => {
	// The welcome window, centred on the primary monitor.
	const welcome = { x: 740, y: 280, width: 440, height: 480 };

	it('goes 16px to the right, level with the top', () => {
		expect(besideRect(welcome, primary)).toEqual({ x: 1196, y: 280, width: 276, height: 376 });
	});

	it('goes to the left when the right has no room', () => {
		const nearRight = { ...welcome, x: 1500 };
		expect(besideRect(nearRight, primary).x).toBe(1500 - 16 - 276);
	});

	it('scales with the monitor', () => {
		const hiDpi: Screen = { workArea: { x: 0, y: 0, width: 2880, height: 1560 }, scale: 1.5 };
		const rect = besideRect({ x: 1110, y: 420, width: 660, height: 720 }, hiDpi);
		expect(rect).toEqual({ x: 1110 + 660 + 24, y: 420, width: 414, height: 564 });
	});

	it('stays on the screen when neither side has room', () => {
		const wide = { x: 0, y: 0, width: 1920, height: 480 };
		expect(besideRect(wide, primary).x).toBe(0);
	});
});

// C-29: Windows gives a minimised window a 160×28 frame at (-32000, -32000).
describe('usableSize', () => {
	const ghost = { x: -32000, y: -32000, width: 160, height: 28 };

	it('gives a too-small note the size of a new one', () => {
		expect(usableSize(ghost, 1)).toEqual({ ...ghost, width: 276, height: 276 });
		expect(usableSize(ghost, 1.5)).toEqual({ ...ghost, width: 414, height: 414 });
	});

	it('repairs a note that is too small in one direction only', () => {
		expect(usableSize({ x: 0, y: 0, width: 600, height: 100 }, 1)).toMatchObject({
			width: 276,
			height: 276
		});
	});

	it('leaves the smallest allowed note, and anything bigger, as it is', () => {
		const smallest = { x: 10, y: 20, width: 216, height: 176 };
		expect(usableSize(smallest, 1)).toBe(smallest);
		const big = { x: 10, y: 20, width: 324, height: 264 };
		expect(usableSize(big, 1.5)).toBe(big);
	});

	it('brings a ghost back onto a screen at a usable size', () => {
		const placed = placeNote(usableSize(ghost, 1), null, [primary]);
		expect(placed.width).toBe(276);
		expect(placed.height).toBe(276);
		expect(isReachable(placed, [primary])).toBe(true);
	});
});

// R-11: Tidy stacks the papers in columns from the screen's top right, 8px
// apart and 8px in. A window is its paper plus an 8px margin each side.
describe('tidyColumns', () => {
	const win = (id: string, x: number, y: number, width = 276, height = 276) => ({
		id,
		rect: { x, y, width, height }
	});
	const at = (places: Map<string, { x: number; y: number }>) => Object.fromEntries(places);

	it('stacks down the right edge, top to bottom', () => {
		const notes = [win('b', 100, 400), win('a', 100, 0), win('c', 100, 800)];
		expect(at(tidyColumns(notes, primary))).toEqual({
			a: { x: 1644, y: 0 },
			b: { x: 1644, y: 268 },
			c: { x: 1644, y: 536 }
		});
	});

	it('starts a new column to the left when the next would pass the bottom', () => {
		const notes = ['a', 'b', 'c', 'd'].map((id, i) => win(id, 100, i * 300));
		expect(at(tidyColumns(notes, primary)).d).toEqual({ x: 1376, y: 0 });
	});

	it('makes a column as wide as its widest paper', () => {
		const notes = [
			win('a', 100, 0, 392),
			...['b', 'c', 'd'].map((id, i) => win(id, 100, 300 + i * 300))
		];
		const places = at(tidyColumns(notes, primary));
		expect(places.a).toEqual({ x: 1528, y: 0 });
		expect(places.b).toEqual({ x: 1644, y: 268 });
		expect(places.d).toEqual({ x: 1260, y: 0 });
	});

	it('keeps sizes, and scales the margin and gap', () => {
		const scaled: Screen = { ...primary, scale: 1.5 };
		const notes = [win('a', 100, 0, 414, 414), win('b', 100, 500, 414, 414)];
		expect(at(tidyColumns(notes, scaled))).toEqual({
			a: { x: 1506, y: 0 },
			b: { x: 1506, y: 402 }
		});
	});

	it('starts over 24px in when the columns run out', () => {
		const narrow: Screen = { workArea: { x: 0, y: 0, width: 400, height: 600 }, scale: 1 };
		const notes = ['a', 'b', 'c'].map((id, i) => win(id, 100, i * 300));
		expect(at(tidyColumns(notes, narrow))).toEqual({
			a: { x: 124, y: 0 },
			b: { x: 124, y: 268 },
			c: { x: 100, y: 24 }
		});
	});
});

describe('tidyOrder', () => {
	const win = (id: string, x: number, y: number) => ({ id, rect: note(x, y) });

	it('takes the rightmost column first, each top to bottom', () => {
		const notes = [win('a', 1000, 500), win('b', 100, 0), win('c', 1010, 0)];
		expect(tidyOrder(notes).map((n) => n.id)).toEqual(['c', 'a', 'b']);
	});
});

describe('screenOf', () => {
	it('is the screen a note overlaps most, or the nearest', () => {
		expect(screenOf(note(-500, 100), [primary, left])).toBe(left);
		expect(screenOf(note(5000, 100), [primary, left])).toBe(primary);
	});
});

describe('tidyNotes', () => {
	it('tidies each note on the screen it is on', () => {
		const places = tidyNotes(
			[
				{ id: 'l', rect: note(-500, 100) },
				{ id: 'p', rect: note(100, 100) }
			],
			[primary, left]
		);
		expect(Object.fromEntries(places)).toEqual({ l: { x: -276, y: 0 }, p: { x: 1644, y: 0 } });
	});
});
