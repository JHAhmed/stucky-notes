<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';

	type Props = HTMLButtonAttributes & {
		// Required: it is both the screen-reader name and the tooltip.
		label: string;
		tone?: 'default' | 'danger';
		children: Snippet;
	};

	let {
		label,
		tone = 'default',
		type = 'button',
		class: className,
		children,
		...rest
	}: Props = $props();
</script>

<!-- Transparent at rest; on hover it takes the raised-control look. The
     gradient stops start transparent so they fade in rather than snap. -->
<button
	{type}
	aria-label={label}
	title={label}
	class={[
		'grid size-7 place-items-center rounded-sm border border-transparent',
		'bg-linear-to-b from-transparent to-transparent',
		'transition duration-120 ease-out',
		'enabled:hover:border-hairline-strong enabled:hover:from-raised-top enabled:hover:to-raised-bottom enabled:hover:shadow-raised',
		'enabled:active:from-raised-bottom enabled:active:to-raised-top enabled:active:shadow-sunken',
		'disabled:text-ink-disabled',
		tone === 'danger' ? 'text-danger' : 'text-ink-subtle enabled:hover:text-ink',
		className
	]}
	{...rest}
>
	{@render children()}
</button>
