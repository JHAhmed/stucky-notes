<script lang="ts">
	import { onMount } from 'svelte';
	import { getCurrentWindow, PhysicalPosition, PhysicalSize } from '@tauri-apps/api/window';
	import { db } from '#lib/db.ts';
	import {
		getNote,
		trashNote,
		updateNote,
		type Note,
		type NoteChanges,
		type NoteColor
	} from '#lib/notes.ts';
	import { debounce, otherLayer, savedPlacement, setNoteLayer } from '#lib/note-window.ts';
	import { convertContent } from '#lib/rows.ts';
	import { announceChange, onNoteChanged } from '#lib/sync.ts';
	import RowEditor from '#lib/editor/RowEditor.svelte';
	import NoteHeaderButton from '#lib/ui/NoteHeaderButton.svelte';
	import ColorPicker from '#lib/ui/ColorPicker.svelte';
	import NoteMenu from '#lib/ui/NoteMenu.svelte';
	import NoteTextIcon from '~icons/mage/note-text';
	import ChecklistNoteIcon from '~icons/mage/checklist-note';
	import PinIcon from '~icons/mage/pin';
	import PinFillIcon from '~icons/mage/pin-fill';
	import MultiplyIcon from '~icons/mage/multiply';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();

	const appWindow = getCurrentWindow();
	let note: Note | null = $state(null);
	let focused = $state(false);
	// Bumped to remount the editor with fresh content.
	let revision = $state(0);
	// Both header button groups fade together.
	const fade = $derived([
		'transition-opacity duration-150',
		focused ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
	]);

	// Save, then tell the other windows.
	async function persist(changes: NoteChanges) {
		await updateNote(db, params.id, changes);
		await announceChange(params.id);
	}

	const saveContent = debounce(() => {
		if (note) void persist({ content: note.content });
	}, 300);

	// Moves and resizes fire many events; save once the window settles.
	const saveGeometry = debounce(() => void saveRect(), 400);

	async function saveRect() {
		const position = await appWindow.outerPosition();
		const size = await appWindow.innerSize();
		const scale = await appWindow.scaleFactor();
		await updateNote(db, params.id, {
			x: position.x,
			y: position.y,
			width: size.width,
			height: size.height,
			scale
		});
	}

	// Rust opened this window hidden. Put it where it was, then show it.
	async function setUp() {
		note = await getNote(db, params.id);
		if (!note || !note.visible || note.deletedAt !== null) {
			await appWindow.destroy();
			return;
		}

		const placement = savedPlacement(note);
		if (placement) {
			await appWindow.setPosition(new PhysicalPosition(placement.x, placement.y));
			await appWindow.setSize(new PhysicalSize(placement.width, placement.height));
		}
		await setNoteLayer(note.layer);

		// These listeners live as long as the window, so they're never removed.
		await appWindow.onMoved(saveGeometry);
		await appWindow.onResized(saveGeometry);
		await appWindow.onFocusChanged(({ payload }) => {
			focused = payload;
			// Never hold unsaved text while another window might edit this note.
			if (!payload) saveContent.flush();
		});
		await onNoteChanged((id) => {
			if (id === params.id && !focused) void reload();
		});
	}

	// Another window changed this note.
	async function reload() {
		const fresh = await getNote(db, params.id);
		if (!fresh || !fresh.visible || fresh.deletedAt !== null) {
			await appWindow.destroy();
			return;
		}
		if (fresh.layer !== note?.layer) await setNoteLayer(fresh.layer);
		note = fresh;
		revision += 1;
	}

	function contentChanged(content: string) {
		if (!note) return;
		note.content = content;
		saveContent();
	}

	async function toggleKind() {
		if (!note) return;
		const kind = note.kind === 'text' ? 'checklist' : 'text';
		note.content = convertContent(note.content, note.kind, kind);
		note.kind = kind;
		revision += 1;
		saveContent.cancel();
		await persist({ kind, content: note.content });
	}

	async function pickColor(color: NoteColor) {
		if (!note) return;
		note.color = color;
		await persist({ color });
	}

	async function togglePin() {
		if (!note) return;
		const layer = otherLayer(note.layer);
		await setNoteLayer(layer);
		note.layer = layer;
		await persist({ layer });
	}

	// × hides the note: it stays in the Dashboard, and its window is destroyed
	// so it stops using memory. Unsaved text goes in the same write.
	async function hide() {
		if (!note) return;
		saveContent.cancel();
		await persist({ visible: false, content: note.content });
		await appWindow.destroy();
	}

	async function moveToTrash() {
		if (!note) return;
		saveContent.cancel();
		await updateNote(db, params.id, { content: note.content });
		await trashNote(db, params.id);
		await announceChange(params.id);
		await appWindow.destroy();
	}

	onMount(() => {
		void setUp();
	});
</script>

<div class="group h-screen p-2">
	{#if note}
		<article
			class="flex h-full flex-col overflow-hidden rounded-md bg-(--paper) text-note-ink shadow-note"
			style:--paper="var(--paper-{note.color})"
		>
			<!-- "deep": a press anywhere in the header drags the window; the
			     buttons inside still click. -->
			<header
				data-tauri-drag-region="deep"
				class="flex h-5.5 shrink-0 items-center justify-between bg-note-header px-0.5"
			>
				<!-- DESIGN.md: the buttons fade in while the pointer is over the note
				     or the note has focus. The drag region always works. -->
				<div class={['flex', fade]}>
					<NoteHeaderButton
						label={note.kind === 'text' ? 'Switch to checklist' : 'Switch to text'}
						onclick={() => void toggleKind()}
					>
						{#if note.kind === 'text'}
							<NoteTextIcon class="size-3.5" />
						{:else}
							<ChecklistNoteIcon class="size-3.5" />
						{/if}
					</NoteHeaderButton>
				</div>
				<div class={['flex gap-0.5', fade]}>
					<ColorPicker value={note.color} onpick={(color: NoteColor) => void pickColor(color)} />
					<NoteHeaderButton
						label="Keep on top"
						aria-pressed={note.layer === 'top'}
						onclick={() => void togglePin()}
					>
						{#if note.layer === 'top'}
							<PinFillIcon class="size-3.5" />
						{:else}
							<PinIcon class="size-3.5" />
						{/if}
					</NoteHeaderButton>
					<NoteMenu ontrash={() => void moveToTrash()} />
					<NoteHeaderButton label="Hide" onclick={() => void hide()}>
						<MultiplyIcon class="size-3.5" />
					</NoteHeaderButton>
				</div>
			</header>
			<div class="flex-1 overflow-auto px-3.5 pt-2 pb-3.5 type-note-body">
				{#key revision}
					<RowEditor kind={note.kind} content={note.content} onchange={contentChanged} />
				{/key}
			</div>
		</article>
	{/if}
</div>

<style>
	/* The window is transparent; only the paper should show. */
	:global(html),
	:global(body) {
		background: transparent;
	}
</style>
