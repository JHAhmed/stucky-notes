<script lang="ts">
	import { SORTS, type Sort } from '../dashboard';
	import { NOTE_COLORS, type NoteColor } from '../notes';
	import IconButton from './IconButton.svelte';
	import Popover from './Popover.svelte';
	import CheckIcon from '~icons/mage/check';
	import FilterIcon from '~icons/mage/filter';

	type Props = {
		sort: Sort;
		/** Null: every colour. */
		color: NoteColor | null;
		onsort: (sort: Sort) => void;
		oncolor: (color: NoteColor | null) => void;
	};

	let { sort, color, onsort, oncolor }: Props = $props();

	let panel: HTMLElement | undefined = $state();

	const name = (each: NoteColor) => each[0].toUpperCase() + each.slice(1);

	// Close the menu, then act: the list changes behind it.
	function pick(action: () => void) {
		panel?.hidePopover();
		action();
	}
</script>

<!-- The Notes list's sort and colour filter, in one button so the header
     keeps its room for search. A dot on it says a colour filter is on. -->
<span class="relative shrink-0">
	<IconButton
		label={color ? `Sort and filter: ${name(color)} notes` : 'Sort and filter'}
		popovertarget="list-menu"
		style="anchor-name: --list-button">
		<FilterIcon class="size-4" />
	</IconButton>
	{#if color}
		<span
			aria-hidden="true"
			class="pointer-events-none absolute top-1 right-1 size-2 rounded-full ring-1 ring-(--ring)"
			style:background="var(--paper-{color})"
			style:--ring="var(--swatch-ring-{color})"></span>
	{/if}
</span>

{#snippet item(label: string, checked: boolean, action: () => void)}
	<!-- DESIGN.md popover menu items: 32px, rounded fill on hover. -->
	<button
		type="button"
		role="menuitemradio"
		aria-checked={checked}
		class="flex h-8 w-full items-center gap-2 rounded-sm px-2 type-body whitespace-nowrap transition-colors duration-120 ease-out hover:bg-fill"
		onclick={() => pick(action)}>
		<CheckIcon class={['size-4 text-ink-subtle', !checked && 'invisible']} />
		{label}
	</button>
{/snippet}

<Popover id="list-menu" anchor="--list-button" bind:element={panel}>
	<div role="menu" aria-label="Sort and filter" class="flex min-w-44 flex-col">
		<p class="px-2 pt-1 pb-0.5 type-caption text-ink-muted">Sort by</p>
		{#each SORTS as option (option.value)}
			{@render item(option.label, sort === option.value, () => onsort(option.value))}
		{/each}
		<div class="mx-2 my-1.5 border-t border-hairline"></div>
		<p class="px-2 pt-1 pb-0.5 type-caption text-ink-muted">Colour</p>
		{@render item('All colours', color === null, () => oncolor(null))}
		<!-- DESIGN.md colour picker swatches. Picking the current one clears it. -->
		<div class="flex gap-1.5 px-2 pt-1 pb-1.5">
			{#each NOTE_COLORS as each (each)}
				<button
					type="button"
					role="menuitemradio"
					aria-checked={color === each}
					aria-label="{name(each)} notes"
					title="{name(each)} notes"
					class={[
						'grid size-5 place-items-center rounded-sm text-note-ink',
						color === each ? 'ring-[1.5px] ring-note-ink' : 'ring-1 ring-(--ring)'
					]}
					style:background="var(--paper-{each})"
					style:--ring="var(--swatch-ring-{each})"
					onclick={() => pick(() => oncolor(color === each ? null : each))}>
					{#if color === each}<CheckIcon class="size-3" />{/if}
				</button>
			{/each}
		</div>
	</div>
</Popover>
