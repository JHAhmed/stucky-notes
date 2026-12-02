<script lang="ts">
	import type { Component } from 'svelte';
	import type { NoteColor } from '../notes';
	import { nextMorning, wakeChoices, wakeLabel, type WakeChoice } from '../wake';
	import Button from './Button.svelte';
	import NoteHeaderButton from './NoteHeaderButton.svelte';
	import Popover from './Popover.svelte';
	import Swatches from './Swatches.svelte';
	import AlarmClockIcon from '~icons/mage/alarm-clock';
	import ArrowLeftIcon from '~icons/mage/arrow-left';
	import CalendarIcon from '~icons/mage/calendar';
	import CopyIcon from '~icons/mage/copy';
	import DotsHorizontalIcon from '~icons/mage/dots-horizontal';
	import EditIcon from '~icons/mage/edit';
	import EyeIcon from '~icons/mage/eye';
	import EyeOffIcon from '~icons/mage/eye-off';
	import TrashIcon from '~icons/mage/trash';

	// Each item shows only if the place using the menu passes it.
	type Props = {
		/** The note's colour: the swatches open the menu (the header has no
		 *  colour button of its own). */
		color?: { value: NoteColor; onpick: (color: NoteColor) => void };
		/** Whether the note has a title, and opening its field: "Add title" or
		 *  "Rename". The way in from the keyboard, and for a note with no title
		 *  to double-click (O-01). */
		title?: { has: boolean; onedit: () => void };
		/** Checklists only: whether ticked items are hidden, and the switch. */
		completed?: { hidden: boolean; ontoggle: () => void };
		onduplicate?: () => void;
		/** "Hide until…" (R-09): hide the note until `at` (ms). */
		onhideuntil?: (at: number) => void;
		ontrash?: () => void;
	};

	let { color, title, completed, onduplicate, onhideuntil, ontrash }: Props = $props();

	let panel: HTMLElement | undefined = $state();

	// "Hide until…" turns the menu into a page of times. Opening the menu
	// always starts on its first page.
	let page: 'main' | 'wake' = $state('main');
	let choices: WakeChoice[] = $state([]);
	// The picker: a datetime-local value, "2026-12-03T09:00".
	let picking = $state(false);
	let picked = $state('');
	const pickedAt = $derived(picked ? new Date(picked).getTime() : NaN);

	/** A local time as a datetime-local value. */
	function local(date: Date): string {
		const pad = (n: number) => String(n).padStart(2, '0');
		return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
	}

	function openWake() {
		const now = new Date();
		choices = wakeChoices(now);
		picked = local(nextMorning(now));
		picking = false;
		page = 'wake';
	}

	// Close the menu, then act.
	function pick(action: () => void) {
		panel?.hidePopover();
		action();
	}
</script>

{#snippet item(Icon: Component, label: string, action: () => void, close = true)}
	<!-- DESIGN.md popover menu items: 32px, rounded fill on hover. -->
	<button
		type="button"
		class="flex h-8 w-full items-center gap-2 rounded-sm px-2 type-body whitespace-nowrap transition-colors duration-120 ease-out hover:bg-fill"
		onclick={() => (close ? pick(action) : action())}>
		<Icon class="size-4 text-ink-subtle" />
		{label}
	</button>
{/snippet}

{#snippet choice(label: string, at: number, now: number)}
	<!-- A menu item with its time on the right. -->
	<button
		type="button"
		class="flex h-8 w-full items-center gap-4 rounded-sm px-2 type-body whitespace-nowrap transition-colors duration-120 ease-out hover:bg-fill"
		onclick={() => pick(() => onhideuntil?.(at))}>
		<span class="flex-1 text-left">{label}</span>
		<span class="type-caption text-ink-subtle tabular-nums">{wakeLabel(at, now)}</span>
	</button>
{/snippet}

<NoteHeaderButton
	label="More actions"
	popovertarget="note-menu"
	style="anchor-name: --menu-button"
	onclick={() => (page = 'main')}>
	<DotsHorizontalIcon class="size-3.5" />
</NoteHeaderButton>

<Popover id="note-menu" anchor="--menu-button" bind:element={panel}>
	{#if page === 'wake' && onhideuntil}
		{@const hide = onhideuntil}
		{@const now = Date.now()}
		<!-- Focus moves to the new page, so the keyboard isn't left on nothing. -->
		<button
			type="button"
			aria-label="Back"
			class="flex h-8 w-full items-center gap-2 rounded-sm px-2 type-label whitespace-nowrap text-ink-muted transition-colors duration-120 ease-out hover:bg-fill"
			onclick={() => (page = 'main')}
			{@attach (button: HTMLButtonElement) => button.focus()}>
			<ArrowLeftIcon class="size-4 text-ink-subtle" />
			Hide until
		</button>
		<div class="mx-0.5 my-1.5 border-t border-hairline"></div>
		{#each choices as { label, at } (label)}
			{@render choice(label, at, now)}
		{/each}
		{#if picking}
			<form
				class="flex flex-col gap-2 px-2 pt-1.5 pb-1"
				onsubmit={(event) => {
					event.preventDefault();
					if (pickedAt > Date.now()) pick(() => hide(pickedAt));
				}}>
				<input
					type="datetime-local"
					aria-label="Date and time"
					class="h-8 rounded-md border border-hairline-strong bg-surface px-2 type-body text-ink tabular-nums"
					min={local(new Date(now))}
					bind:value={picked}
					{@attach (input: HTMLInputElement) => input.focus()} />
				<Button type="submit" variant="primary" disabled={!(pickedAt > Date.now())}>Hide</Button>
			</form>
		{:else}
			{@render item(CalendarIcon, 'Pick a date and time…', () => (picking = true), false)}
		{/if}
	{:else}
		{@render main()}
	{/if}
</Popover>

{#snippet main()}
	{#if color}
		{@const current = color}
		<!-- Colour first, under a label, then a hairline before the actions. -->
		<div class="flex flex-col gap-2 px-2 pt-1.5 pb-2.5">
			<span class="type-label text-ink-muted">Colour</span>
			<Swatches
				value={current.value}
				onpick={(picked: NoteColor) => {
					panel?.hidePopover();
					if (picked !== current.value) current.onpick(picked);
				}} />
		</div>
		<div class="mx-0.5 mb-1.5 border-t border-hairline"></div>
	{/if}
	{#if title}
		{@render item(EditIcon, title.has ? 'Rename' : 'Add title', title.onedit)}
	{/if}
	{#if completed}
		{#if completed.hidden}
			{@render item(EyeIcon, 'Show completed', completed.ontoggle)}
		{:else}
			{@render item(EyeOffIcon, 'Hide completed', completed.ontoggle)}
		{/if}
	{/if}
	{#if onduplicate}
		{@render item(CopyIcon, 'Duplicate', onduplicate)}
	{/if}
	{#if onhideuntil}
		{@render item(AlarmClockIcon, 'Hide until…', openWake, false)}
	{/if}
	{#if ontrash}
		{@render item(TrashIcon, 'Move to Trash', ontrash)}
	{/if}
{/snippet}
