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

<!-- DESIGN.md note-header-button: 18px, note ink at 55%, full ink plus an 8% ink
     fill on hover. -->
<button
	{type}
	aria-label={label}
	title={label}
	class={[
		'grid size-4.5 place-items-center rounded-xs text-note-ink/55',
		'transition duration-120 ease-out',
		'hover:bg-note-ink/8 hover:text-note-ink active:bg-note-ink/12',
		className
	]}
	{...rest}
>
	{@render children()}
</button>
