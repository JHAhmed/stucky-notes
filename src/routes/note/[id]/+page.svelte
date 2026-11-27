<script lang="ts">
	import { onMount } from 'svelte';
	import { getCurrentWindow, PhysicalPosition, PhysicalSize } from '@tauri-apps/api/window';
	import { db } from '#lib/db.ts';
	import { getNote, updateNote, type Note } from '#lib/notes.ts';
	import { debounce, otherLayer, savedPlacement, setNoteLayer } from '#lib/note-window.ts';
	import NoteHeaderButton from '#lib/ui/NoteHeaderButton.svelte';
	import PinIcon from '~icons/mage/pin';
	import PinFillIcon from '~icons/mage/pin-fill';
	import MultiplyIcon from '~icons/mage/multiply';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();

	const appWindow = getCurrentWindow();
	let note: Note | null = $state(null);
	let focused = $state(false);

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
		});
	}

	async function togglePin() {
		if (!note) return;
		const layer = otherLayer(note.layer);
		await setNoteLayer(layer);
		await updateNote(db, note.id, { layer });
		note.layer = layer;
	}

	// × hides the note: it stays in the Dashboard, and its window is destroyed
	// so it stops using memory.
	async function hide() {
		await updateNote(db, params.id, { visible: false });
		await appWindow.destroy();
	}

	onMount(() => {
		void setUp();
	});
</script>

<div class="group h-screen p-2">
	{#if note}
		<article
			class="flex h-full flex-col overflow-hidden rounded-md text-note-ink shadow-note"
			style:background="var(--paper-{note.color})"
		>
			<!-- "deep": a press anywhere in the header drags the window; the
			     buttons inside still click. -->
			<header
				data-tauri-drag-region="deep"
				class="flex h-5.5 shrink-0 items-center justify-end bg-note-header pr-0.5 pl-2"
			>
				<!-- DESIGN.md: the buttons fade in while the pointer is over the note
				     or the note has focus. The drag region always works. -->
				<div
					class={[
						'flex gap-0.5 transition-opacity duration-150',
						focused ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
					]}
				>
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
					<NoteHeaderButton label="Hide" onclick={() => void hide()}>
						<MultiplyIcon class="size-3.5" />
					</NoteHeaderButton>
				</div>
			</header>
			<!-- Read-only until the editor arrives in chunk 4. -->
			<p class="flex-1 overflow-auto px-3.5 pt-2 pb-3.5 type-note-body whitespace-pre-wrap">
				{note.content}
			</p>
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
