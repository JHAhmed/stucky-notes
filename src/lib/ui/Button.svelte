<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';

	type Props = HTMLButtonAttributes & {
		variant?: 'primary' | 'secondary' | 'danger';
		// lg: the Dashboard's New note.
		size?: 'md' | 'lg';
		// Icon only: as wide as it is tall (the sidebar rail).
		square?: boolean;
		// bind:element to focus it.
		element?: HTMLButtonElement;
		children: Snippet;
	};

	let {
		variant = 'secondary',
		size = 'md',
		square = false,
		type = 'button',
		class: className,
		element = $bindable(),
		children,
		...rest
	}: Props = $props();

	// The neutral raised look that secondary and danger share. Hover lifts it a
	// step; pressed flips the gradient and sinks it in.
	const raised = [
		'border-hairline-strong from-raised-top to-raised-bottom shadow-raised',
		'enabled:hover:from-raised-hover-top enabled:hover:to-raised-hover-bottom',
		'enabled:active:from-raised-bottom enabled:active:to-raised-top enabled:active:shadow-sunken',
		'disabled:text-ink-disabled'
	];

	const variants = {
		primary: [
			'border-accent-edge from-accent to-accent-bottom text-on-accent shadow-primary',
			'enabled:hover:to-accent',
			'enabled:active:from-accent-bottom enabled:active:to-accent enabled:active:shadow-sunken',
			'disabled:opacity-50'
		],
		secondary: [raised, 'text-ink'],
		danger: [raised, 'text-danger']
	};
</script>

<!-- `enabled:` keeps hover and press off disabled buttons. -->
<button
	bind:this={element}
	{type}
	class={[
		'inline-flex items-center justify-center gap-1.5 rounded-md border bg-linear-to-b',
		size === 'lg' ? 'h-10 type-button-lg' : 'h-8 type-button',
		square ? (size === 'lg' ? 'w-10' : 'w-8') : size === 'lg' ? 'px-4' : 'px-3',
		'transition duration-120 ease-out select-none',
		variants[variant],
		className
	]}
	{...rest}>
	{@render children()}
</button>
