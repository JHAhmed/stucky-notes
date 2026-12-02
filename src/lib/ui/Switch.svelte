<script lang="ts">
	type Props = {
		checked: boolean;
		label: string;
		disabled?: boolean;
		onchange: (checked: boolean) => void;
	};

	let { checked, label, disabled = false, onchange }: Props = $props();
</script>

<!-- DESIGN.md switch: 36 × 20. Off is a sunken ink-disabled track (3:1 against
     the surface), on is the marigold gradient; both have a faint ink-subtle
     edge. The thumb is white in both themes, with a small shadow. It slides in
     150ms. With reduced motion the colour still fades but the thumb jumps.
     Contrast themes drop the gradient and the shadows (D-20): the track gets a
     CanvasText edge and, on, a Highlight fill; the thumb keeps its own system
     colour so it shows on either track. -->
<button
	type="button"
	role="switch"
	aria-checked={checked}
	aria-label={label}
	{disabled}
	class={[
		'relative h-5 w-9 shrink-0 rounded-full border border-ink-subtle/10 transition duration-150 ease-out disabled:opacity-50',
		'forced-colors:border-[color:CanvasText]',
		checked
			? 'bg-linear-to-b from-accent to-accent-bottom forced-colors:bg-[color:Highlight]'
			: 'bg-ink-disabled shadow-sunken'
	]}
	onclick={() => onchange(!checked)}>
	<span
		class={[
			'absolute top-px left-px size-4 rounded-full bg-[#fff] shadow-raised transition-transform duration-150 ease-out motion-reduce:transition-none',
			'forced-color-adjust-none',
			checked
				? 'translate-x-4 forced-colors:bg-[color:HighlightText]'
				: 'forced-colors:bg-[color:ButtonText]'
		]}></span>
</button>
