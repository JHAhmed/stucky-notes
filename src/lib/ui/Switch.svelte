<script lang="ts">
	type Props = {
		checked: boolean;
		label: string;
		disabled?: boolean;
		onchange: (checked: boolean) => void;
	};

	let { checked, label, disabled = false, onchange }: Props = $props();
</script>

<!-- DESIGN.md switch: 36 × 20. Off is a sunken hairline-strong track, on is
     the marigold gradient. The thumb is white in both themes, with a small shadow. -->
<button
	type="button"
	role="switch"
	aria-checked={checked}
	aria-label={label}
	{disabled}
	class={[
		'relative h-5 w-9 shrink-0 rounded-full border transition duration-120 ease-out disabled:opacity-50',
		checked
			? 'border-accent-edge bg-linear-to-b from-accent to-accent-bottom'
			: 'border-hairline-strong bg-hairline-strong shadow-sunken'
	]}
	onclick={() => onchange(!checked)}>
	<span
		class={[
			'absolute top-px left-px size-4 rounded-full bg-[#fff] shadow-raised transition-transform duration-120 ease-out',
			checked && 'translate-x-4'
		]}></span>
</button>
