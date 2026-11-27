<script lang="ts">
	import type { NoteColor } from '../notes';
	import NoteHeaderButton from './NoteHeaderButton.svelte';
	import Popover from './Popover.svelte';
	import ColorSwatchIcon from '~icons/mage/color-swatch';
	import CheckIcon from '~icons/mage/check';

	type Props = { value: NoteColor; onpick: (color: NoteColor) => void };

	let { value, onpick }: Props = $props();

	const colors: NoteColor[] = ['yellow', 'mint', 'sky', 'pink', 'lilac', 'peach'];
	const name = (color: NoteColor) => color[0].toUpperCase() + color.slice(1);
	let panel: HTMLElement | undefined = $state();

	function pick(color: NoteColor) {
		panel?.hidePopover();
		if (color !== value) onpick(color);
	}
</script>

<NoteHeaderButton label="Colour" popovertarget="color-picker" style="anchor-name: --color-button">
	<ColorSwatchIcon class="size-3.5" />
</NoteHeaderButton>

<Popover id="color-picker" anchor="--color-button" bind:element={panel}>
	<!-- DESIGN.md colour picker: six 20px swatches, the current one ringed in
	     note ink with a check on top. -->
	<div class="flex gap-1.5">
		{#each colors as color (color)}
			<button
				type="button"
				aria-label={name(color)}
				title={name(color)}
				aria-pressed={color === value}
				class={[
					'grid size-5 place-items-center rounded-sm text-note-ink shadow-[0_0_0_1px_rgba(0,0,0,0.08)]',
					color === value && 'ring-[1.5px] ring-note-ink'
				]}
				style:background="var(--paper-{color})"
				onclick={() => pick(color)}
			>
				{#if color === value}<CheckIcon class="size-3" />{/if}
			</button>
		{/each}
	</div>
</Popover>
