<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';

	type Props = HTMLButtonAttributes & {
		// Required: it is both the screen-reader name and the tooltip.
		label: string;
		children: Snippet;
	};

	let { label, type = 'button', class: className, children, ...rest }: Props = $props();
</script>

<!-- DESIGN.md note-header-button: 20px with a 14px icon, note ink at 65%; hover
     shows full ink on a chip of 8% ink. Buttons sit 4px apart, so their centres
     are 24px apart (WCAG 2.5.8's spacing rule). The chip is ::before, behind
     the icon (isolate keeps it inside the button). The focus ring sits inside
     too: the paper's edge would cut off an outer one (D-47). -->
<button
	{type}
	aria-label={label}
	title={label}
	class={[
		'relative isolate grid size-5 place-items-center text-note-ink/65',
		'transition duration-120 ease-out hover:text-note-ink focus-visible:-outline-offset-2',
		'before:absolute before:inset-0 before:-z-10 before:rounded-xs before:transition before:duration-120 before:ease-out',
		'hover:before:bg-note-ink/8 active:before:bg-note-ink/12',
		className
	]}
	{...rest}>
	{@render children()}
</button>
