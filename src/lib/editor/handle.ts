// What RowEditor exports, and NotePane passes on, for a page that holds one
// with bind:this. Spelled out here because ESLint's type-aware rules see a
// component instance as `any`; svelte-check still checks the component
// against these.

/** Where the caret is: the row's index, and the offset in that row's text. */
export type Caret = { index: number; offset: number };

/** Keeps the caret across a remount of the editor. */
export type CaretKeeper = {
	caret(): Caret | null;
	placeCaret(at: Caret): void;
};

/** Undo and redo from outside the text. False when there's no step to go to. */
export type Undoer = {
	undo(): boolean;
	redo(): boolean;
};

export type EditorHandle = CaretKeeper &
	Undoer & {
		/** Puts the caret in the row nearest a point on the paper. */
		focusNear(x: number, y: number): void;
	};
