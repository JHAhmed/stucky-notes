// Where a note window goes, in physical pixels. Pure functions over plain
// rectangles, so they can be tested without Tauri.
// docs/research/monitors-dpi.md explains the rules.

export type Rect = { x: number; y: number; width: number; height: number };
/** A monitor: the part not covered by the taskbar, and its scale factor. */
export type Screen = { workArea: Rect; scale: number };

// Logical pixels, from DESIGN.md and src-tauri/src/notes.rs.
const MARGIN = 8;
const HEADER = 20;
const NEW_WINDOW = 260 + 2 * MARGIN;
// How much of the header must be on a screen for you to grab it.
const GRAB_WIDTH = 48;
// The smallest a note window can be (NOTE_MIN_SIZE in notes.rs, plus margins).
const MIN_WIDTH = 200 + 2 * MARGIN;
const MIN_HEIGHT = 160 + 2 * MARGIN;

function overlap(a: Rect, b: Rect): Rect | null {
	const x = Math.max(a.x, b.x);
	const y = Math.max(a.y, b.y);
	const right = Math.min(a.x + a.width, b.x + b.width);
	const bottom = Math.min(a.y + a.height, b.y + b.height);
	return right > x && bottom > y ? { x, y, width: right - x, height: bottom - y } : null;
}

/** The header: the strip you drag a note by, inside the transparent margin. */
function headerOf(rect: Rect, scale: number): Rect {
	return {
		x: rect.x + MARGIN * scale,
		y: rect.y + MARGIN * scale,
		width: rect.width - 2 * MARGIN * scale,
		height: HEADER * scale
	};
}

/** True when enough of the note's header is on one screen to grab it. */
export function isReachable(rect: Rect, screens: Screen[]): boolean {
	return screens.some((screen) => {
		const visible = overlap(headerOf(rect, screen.scale), screen.workArea);
		return (
			visible !== null &&
			visible.width >= GRAB_WIDTH * screen.scale &&
			visible.height >= (HEADER / 2) * screen.scale
		);
	});
}

function clampInto(rect: Rect, area: Rect): Rect {
	const width = Math.min(rect.width, area.width);
	const height = Math.min(rect.height, area.height);
	const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
	return {
		x: clamp(rect.x, area.x, area.x + area.width - width),
		y: clamp(rect.y, area.y, area.y + area.height - height),
		width,
		height
	};
}

function centreDistance(a: Rect, b: Rect): number {
	const dx = a.x + a.width / 2 - (b.x + b.width / 2);
	const dy = a.y + a.height / 2 - (b.y + b.height / 2);
	return Math.hypot(dx, dy);
}

/** Moves a note fully onto the screen it overlaps most, or the nearest one if it overlaps none. */
export function rescue(rect: Rect, screens: Screen[]): Rect {
	if (screens.length === 0) return rect;
	const area = (screen: Screen) => {
		const shared = overlap(rect, screen.workArea);
		return shared ? shared.width * shared.height : 0;
	};
	const target = screens.reduce((best, screen) => {
		if (area(screen) !== area(best)) return area(screen) > area(best) ? screen : best;
		return centreDistance(rect, screen.workArea) < centreDistance(rect, best.workArea)
			? screen
			: best;
	});
	return clampInto(rect, target.workArea);
}

/**
 * A saved size the note can be used at. A window minimised when its size was
 * saved comes back as 160×28 (C-29), and setSize doesn't enforce the minimum,
 * so a note smaller than that gets a new note's size instead.
 */
export function usableSize(rect: Rect, scale: number): Rect {
	if (rect.width >= MIN_WIDTH * scale && rect.height >= MIN_HEIGHT * scale) return rect;
	const size = Math.round(NEW_WINDOW * scale);
	return { ...rect, width: size, height: size };
}

/** Where a note window should be: home if reachable, else where it is now if reachable, else rescued. */
export function placeNote(
	current: Rect,
	home: { x: number; y: number } | null,
	screens: Screen[]
): Rect {
	if (home) {
		const atHome = { ...current, x: home.x, y: home.y };
		if (isReachable(atHome, screens)) return atHome;
	}
	if (isReachable(current, screens)) return current;
	return rescue(current, screens);
}

/** A new note's window: the cursor lands on its header, 24px in from the paper's left edge. */
export function newNoteRect(cursor: { x: number; y: number }, screen: Screen): Rect {
	const s = screen.scale;
	const size = Math.round(NEW_WINDOW * s);
	const rect = {
		x: Math.round(cursor.x - (MARGIN + 24) * s),
		y: Math.round(cursor.y - (MARGIN + HEADER / 2) * s),
		width: size,
		height: size
	};
	return clampInto(rect, screen.workArea);
}

// The space between the welcome window and the sample note, in logical pixels.
const GAP = 16;
// The sample note is taller than a new one, so all of it shows: 260 × 360 of
// paper. Still beside the 440px welcome window on a 1366 × 768 screen.
const SAMPLE_WIDTH = 260 + 2 * MARGIN;
const SAMPLE_HEIGHT = 360 + 2 * MARGIN;

/** The sample note's window: beside the welcome window, right if it fits, else left, level with its top. */
export function besideRect(anchor: Rect, screen: Screen): Rect {
	const s = screen.scale;
	const width = Math.round(SAMPLE_WIDTH * s);
	const height = Math.round(SAMPLE_HEIGHT * s);
	const gap = Math.round(GAP * s);
	const area = screen.workArea;
	const right = anchor.x + anchor.width + gap;
	const x = right + width <= area.x + area.width ? right : anchor.x - gap - width;
	return clampInto({ x, y: anchor.y, width, height }, area);
}
