<script lang="ts">
	import type { NoteColor } from '../notes';
	import CheckIcon from '~icons/mage/check';

	type Props = { value: NoteColor; onpick: (color: NoteColor) => void };

	let { value, onpick }: Props = $props();

	const colors: NoteColor[] = ['yellow', 'mint', 'sky', 'pink', 'lilac', 'peach'];
	const name = (color: NoteColor) => color[0].toUpperCase() + color.slice(1);
</script>

<!-- DESIGN.md colour picker: six 20px swatches, the current one ringed in
     note ink with a check on top. Used in the note's colour popover and in Settings. -->
<div class="flex gap-1.5">
	{#each colors as color (color)}
		<button
			type="button"
			aria-label={name(color)}
			title={name(color)}
			aria-pressed={color === value}
			class={[
				'grid size-5 place-items-center rounded-sm text-note-ink ring-1 ring-hairline-strong',
				color === value && 'ring-[1.5px] ring-note-ink'
			]}
			style:background="var(--paper-{color})"
			onclick={() => onpick(color)}>
			{#if color === value}<CheckIcon class="size-3" />{/if}
		</button>
	{/each}
</div>
