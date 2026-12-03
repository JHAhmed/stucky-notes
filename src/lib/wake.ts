// "Hide until…" (R-09): the times the menu offers, and how a waiting note's
// time reads. Local time, in the system's formats (or `locale`).

export type WakeChoice = { label: string; at: number };

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** `hours` o'clock on `day`, `plusDays` later. */
function at(day: Date, hours: number, plusDays = 0): Date {
	const next = new Date(day);
	next.setDate(next.getDate() + plusDays);
	next.setHours(hours, 0, 0, 0);
	return next;
}

function sameDay(a: Date, b: Date): boolean {
	return a.toDateString() === b.toDateString();
}

/** 9 am: today if it's still before then, else tomorrow. The picker's start. */
export function nextMorning(now: Date): Date {
	return now.getHours() < 9 ? at(now, 9) : at(now, 9, 1);
}

/**
 * In 1 hour, this evening (6 pm; tomorrow's from 5 pm, so it's never under an
 * hour away), tomorrow morning (9 am), and next week (Monday 9 am).
 */
export function wakeChoices(now: Date): WakeChoice[] {
	const evening = now.getHours() < 17;
	// getDay() is 1 on a Monday: days to the next one, a full week on a Monday.
	const toMonday = (8 - now.getDay()) % 7 || 7;
	return [
		{ label: 'In 1 hour', at: now.getTime() + HOUR },
		{
			label: evening ? 'This evening' : 'Tomorrow evening',
			at: at(now, 18, evening ? 0 : 1).getTime()
		},
		{ label: 'Tomorrow morning', at: at(now, 9, 1).getTime() },
		{ label: 'Next week', at: at(now, 9, toMonday).getTime() }
	];
}

/** The menu's right-hand time: "18:00" today, "Mon 09:00" another day. */
export function wakeLabel(when: number, now: number, locale?: string): string {
	const date = new Date(when);
	const time = date.toLocaleTimeString(locale, { timeStyle: 'short' });
	if (sameDay(date, new Date(now))) return time;
	return `${date.toLocaleDateString(locale, { weekday: 'short' })} ${time}`;
}

/**
 * The Dashboard badge's tooltip: "Back at 18:00", "Back tomorrow at 09:00",
 * "Back Mon at 09:00" within a week, "Back 14 Dec at 09:00" after that.
 */
export function describeWake(when: number, now: number, locale?: string): string {
	const date = new Date(when);
	const today = new Date(now);
	const time = date.toLocaleTimeString(locale, { timeStyle: 'short' });
	if (sameDay(date, today)) return `Back at ${time}`;
	if (sameDay(date, at(today, 0, 1))) return `Back tomorrow at ${time}`;
	const day =
		when - now < 7 * DAY
			? date.toLocaleDateString(locale, { weekday: 'short' })
			: date.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
	return `Back ${day} at ${time}`;
}
