import { describe, expect, it } from 'vitest';
import { isReachable, newNoteRect, placeNote, rescue, type Screen } from './placement';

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
		expect(newNoteRect({ x: 500, y: 500 }, primary)).toEqual(note(468, 481));
	});

	it('scales with the monitor', () => {
		const hiDpi: Screen = { ...primary, scale: 1.5 };
		expect(newNoteRect({ x: 500, y: 500 }, hiDpi)).toEqual({
			x: 452,
			y: 472,
			width: 414,
			height: 414
		});
	});

	it('stays inside the work area near a corner', () => {
		expect(newNoteRect({ x: 1910, y: 1035 }, primary)).toEqual(note(1644, 764));
	});
});
