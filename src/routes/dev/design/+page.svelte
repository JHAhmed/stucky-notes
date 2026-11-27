<script lang="ts">
	import { applyTheme, type ThemeSetting } from '#lib/theme.ts';
	import NoteTextIcon from '~icons/mage/note-text';
	import ChecklistNoteIcon from '~icons/mage/checklist-note';
	import PinIcon from '~icons/mage/pin';
	import PinFillIcon from '~icons/mage/pin-fill';
	import EyeIcon from '~icons/mage/eye';
	import EyeOffIcon from '~icons/mage/eye-off';
	import TrashIcon from '~icons/mage/trash';
	import SettingsIcon from '~icons/mage/settings';
	import SearchIcon from '~icons/mage/search';
	import MultiplyIcon from '~icons/mage/multiply';

	const themes: ThemeSetting[] = ['system', 'light', 'dark'];
	let theme: ThemeSetting = $state('system');

	const surfaces = ['canvas', 'surface', 'surface-sunken', 'fill', 'backdrop'];
	const inks = ['ink', 'ink-muted', 'ink-subtle', 'ink-disabled'];
	const signals = ['accent', 'accent-ink', 'focus-ring', 'danger', 'success'];
	const papers = ['yellow', 'mint', 'sky', 'pink', 'lilac', 'peach'];
	const types = [
		'type-display-md',
		'type-headline',
		'type-title',
		'type-body-lg',
		'type-body',
		'type-body-strong',
		'type-caption',
		'type-label',
		'type-button',
		'type-kbd',
		'type-note-body'
	];
	const icons = [
		NoteTextIcon,
		ChecklistNoteIcon,
		PinIcon,
		PinFillIcon,
		EyeIcon,
		EyeOffIcon,
		TrashIcon,
		SettingsIcon,
		SearchIcon,
		MultiplyIcon
	];
</script>

<main class="min-h-screen space-y-6 bg-canvas p-6 text-ink">
	<header class="flex items-center justify-between">
		<span class="type-wordmark-md">Stucky</span>
		<div class="flex gap-1 rounded-md border border-hairline bg-surface-sunken p-0.5 shadow-sunken">
			{#each themes as option (option)}
				<button
					class={[
						'rounded-sm px-2.5 py-1 type-button capitalize',
						theme === option
							? 'border border-hairline-strong bg-linear-to-b from-raised-top to-raised-bottom text-ink shadow-raised'
							: 'text-ink-muted'
					]}
					onclick={() => {
						theme = option;
						applyTheme(option);
					}}
				>
					{option}
				</button>
			{/each}
		</div>
	</header>

	<section class="space-y-3 rounded-lg bg-surface p-5 shadow-card">
		<h2 class="type-title">Colours</h2>
		{#each [surfaces, inks, signals] as group, i (i)}
			<div class="flex flex-wrap gap-3">
				{#each group as name (name)}
					<div class="w-28 space-y-1">
						<div
							class="h-10 rounded-md border border-hairline"
							style:background="var(--{name})"
						></div>
						<p class="type-caption text-ink-subtle">{name}</p>
					</div>
				{/each}
			</div>
		{/each}
	</section>

	<section class="space-y-3 rounded-lg bg-surface p-5 shadow-card">
		<h2 class="type-title">Type</h2>
		{#each types as name (name)}
			<p class={name}>{name}: Pack a bag for the weekend</p>
		{/each}
		<p class="type-wordmark-sm">Stucky</p>
	</section>

	<section class="space-y-3 rounded-lg bg-surface p-5 shadow-card">
		<h2 class="type-title">Elevation</h2>
		<div class="flex flex-wrap gap-4">
			<div
				class="rounded-md border border-hairline bg-surface-sunken p-4 type-caption shadow-sunken"
			>
				sunken
			</div>
			<div
				class="rounded-md border border-hairline-strong bg-linear-to-b from-raised-top to-raised-bottom p-4 type-caption shadow-raised"
			>
				raised
			</div>
			<div class="rounded-lg bg-surface p-4 type-caption shadow-card">card</div>
			<div class="rounded-lg bg-surface p-4 type-caption shadow-floating">floating</div>
			<button
				class="h-8 rounded-md border border-accent-edge bg-linear-to-b from-accent to-accent-bottom px-3 type-button text-on-accent shadow-primary"
			>
				New note
			</button>
		</div>
	</section>

	<section class="space-y-3 rounded-lg bg-surface p-5 shadow-card">
		<h2 class="type-title">Icons</h2>
		<div class="flex gap-3 text-ink-subtle">
			{#each icons as Icon, i (i)}
				<Icon class="size-4" />
			{/each}
		</div>
	</section>

	<section class="space-y-3">
		<h2 class="type-title">Note paper</h2>
		<div class="flex flex-wrap gap-4">
			{#each papers as paper (paper)}
				<div
					class="w-44 rounded-md p-3.5 type-note-body text-note-ink shadow-note"
					style:background="var(--paper-{paper})"
				>
					<p class="capitalize">{paper}</p>
					<p class="opacity-60">Secondary text at 60%</p>
				</div>
			{/each}
		</div>
	</section>
</main>
