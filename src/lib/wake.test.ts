// "Hide until…" (R-09): the times the menu offers, and how a waiting note's
// time reads. Local dates; English (UK) where text is checked.

import { describe, expect, it } from 'vitest';
import { describeWake, nextMorning, wakeChoices, wakeLabel } from './wake';

/** 2 Dec 2026 is a Wednesday. */
const local = (day: number, hours: number, minutes = 0) =>
	new Date(2026, 11, day, hours, minutes).getTime();

describe('wakeChoices', () => {
	it('offers an hour, this evening, tomorrow morning and next Monday', () => {
		expect(wakeChoices(new Date(local(2, 14, 30)))).toEqual([
			{ label: 'In 1 hour', at: local(2, 15, 30) },
			{ label: 'This evening', at: local(2, 18) },
			{ label: 'Tomorrow morning', at: local(3, 9) },
			{ label: 'Next week', at: local(7, 9) }
		]);
	});

	it('offers tomorrow evening from 5 pm on', () => {
		expect(wakeChoices(new Date(local(2, 17)))[1]).toEqual({
			label: 'Tomorrow evening',
			at: local(3, 18)
		});
	});

	it('means the Monday a week on, on a Monday', () => {
		expect(wakeChoices(new Date(local(7, 10)))[3].at).toBe(local(14, 9));
	});
});

describe('nextMorning', () => {
	it('is 9 am tomorrow, or today before 9', () => {
		expect(nextMorning(new Date(local(2, 14, 30))).getTime()).toBe(local(3, 9));
		expect(nextMorning(new Date(local(2, 1))).getTime()).toBe(local(2, 9));
	});
});

describe('wakeLabel', () => {
	const now = local(2, 14, 30);

	it('is the time alone today, and the weekday too on another day', () => {
		expect(wakeLabel(local(2, 18), now, 'en-GB')).toBe('18:00');
		expect(wakeLabel(local(7, 9), now, 'en-GB')).toBe('Mon 09:00');
	});
});

describe('describeWake', () => {
	const now = local(2, 14, 30);

	it('says when the note comes back', () => {
		expect(describeWake(local(2, 18), now, 'en-GB')).toBe('Back at 18:00');
		expect(describeWake(local(3, 9), now, 'en-GB')).toBe('Back tomorrow at 09:00');
		expect(describeWake(local(7, 9), now, 'en-GB')).toBe('Back Mon at 09:00');
		expect(describeWake(local(14, 9), now, 'en-GB')).toBe('Back 14 Dec at 09:00');
	});
});
