import type { NoteKind } from '../notes';
import type { Caret } from './handle';

/** What a note is at one moment. */
export type NoteState = { content: string; kind: NoteKind };

/** A step to go back (or forward) to, with where the caret was. */
export type Snapshot = NoteState & { caret: Caret | null };

/**
 * What just changed. Inserts and deletes inside one row group into one step;
 * an edit (Enter, a join, Tab, a tick, paste, a kind switch) is always its own.
 */
export type Change = {
	type: 'insert' | 'delete' | 'edit';
	/** The row it happened in. */
	row: number;
	/** A typed space: the word is finished, so the next keystroke starts a new step. */
	boundary?: boolean;
	/** When, in milliseconds. */
	at: number;
};

/** A pause this long ends a typing step. */
export const PAUSE = 1000;
/** Steps kept; the oldest go first. */
export const LIMIT = 200;

type Group = { type: 'insert' | 'delete'; row: number; at: number; closed: boolean };

const same = (a: NoteState, b: NoteState) => a.content === b.content && a.kind === b.kind;

/** One note's undo and redo steps. */
export class NoteHistory {
	private past: Snapshot[] = [];
	private future: Snapshot[] = [];
	// The last state this history saw: what the note should be now.
	private present: NoteState | null = null;
	// The typing step still open, which the next keystroke may join.
	private group: Group | null = null;

	/** A change happened: `before` is the note just before it, `after` the note now. */
	record(before: Snapshot, after: NoteState, change: Change) {
		this.present = { content: after.content, kind: after.kind };
		if (same(before, after)) return;
		this.future = [];
		const open = this.group;
		const joins =
			change.type !== 'edit' &&
			open !== null &&
			!open.closed &&
			open.type === change.type &&
			open.row === change.row &&
			change.at - open.at < PAUSE;
		if (!joins) {
			this.past.push(before);
			if (this.past.length > LIMIT) this.past.shift();
		}
		this.group =
			change.type === 'edit'
				? null
				: {
						type: change.type,
						row: change.row,
						at: change.at,
						closed: change.boundary === true
					};
	}

	/** The step to go back to, or null. `now` is kept so redo can return to it. */
	undo(now: Snapshot): Snapshot | null {
		return this.step(this.past, this.future, now);
	}

	/** The step undo last left, or null. */
	redo(now: Snapshot): Snapshot | null {
		return this.step(this.future, this.past, now);
	}

	get canUndo(): boolean {
		return this.past.length > 0;
	}

	get canRedo(): boolean {
		return this.future.length > 0;
	}

	/**
	 * The editor was loaded with this state. If it isn't what this history last
	 * saw, another window changed the note, so the steps no longer apply.
	 */
	loaded(state: NoteState) {
		if (this.present && !same(this.present, state)) this.clear();
		this.present = { content: state.content, kind: state.kind };
	}

	clear() {
		this.past = [];
		this.future = [];
		this.group = null;
	}

	private step(from: Snapshot[], to: Snapshot[], now: Snapshot): Snapshot | null {
		const target = from.pop();
		if (!target) return null;
		to.push(now);
		this.group = null;
		this.present = { content: target.content, kind: target.kind };
		return target;
	}
}

// One history per note, for as long as this window is open.
const histories = new Map<string, NoteHistory>();

export function historyFor(id: string): NoteHistory {
	let history = histories.get(id);
	if (!history) {
		history = new NoteHistory();
		histories.set(id, history);
	}
	return history;
}
