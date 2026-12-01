<script lang="ts">
	import { NOTE_COLORS, type NoteColor } from '../notes';
	import CheckIcon from '~icons/mage/check';

	type Props = { value: NoteColor; onpick: (color: NoteColor) => void };

	let { value, onpick }: Props = $props();

	const name = (color: NoteColor) => color[0].toUpperCase() + color.slice(1);
</script>

<!-- DESIGN.md colour picker: six 20px swatches, each ringed in its swatch-ring
     colour, the current one ringed in note ink with a check on top. Used in
     the note's More actions menu and in Settings. Contrast themes (D-20): the
     papers keep their colours, the current one gets a CanvasText outline (the
     ring is a shadow, which they drop) and focus a Highlight ring. -->
<div class="flex gap-1.5">
	{#each NOTE_COLORS as color (color)}
		<button
			type="button"
			aria-label={name(color)}
			title={name(color)}
			aria-pressed={color === value}
			class={[
				'grid size-5 place-items-center rounded-sm text-note-ink',
				'forced-color-adjust-none forced-colors:focus-visible:outline-[color:Highlight]',
				color === value
					? 'ring-[1.5px] ring-note-ink forced-colors:outline-2 forced-colors:outline-[color:CanvasText] forced-colors:outline-solid'
					: 'ring-1 ring-(--ring)'
			]}
			style:background="var(--paper-{color})"
			style:--ring="var(--swatch-ring-{color})"
			onclick={() => onpick(color)}>
			{#if color === value}<CheckIcon class="size-3" />{/if}
		</button>
	{/each}
</div>
