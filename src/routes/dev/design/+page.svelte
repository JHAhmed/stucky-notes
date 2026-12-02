<script lang="ts">
	import { applyTheme, type ThemeSetting } from '#lib/theme.ts';
	import NoteTextIcon from '~icons/mage/note-text';
	import ChecklistNoteIcon from '~icons/mage/checklist-note';
	import PinIcon from '~icons/mage/pin';
	import PinFillIcon from '~icons/mage/pin-fill';
	import EyeIcon from '~icons/mage/eye';
	import EyeOffIcon from '~icons/mage/eye-off';
	import TrashIcon from '~icons/mage/trash';
	import Trash2Icon from '~icons/mage/trash-2';
	import DotsHorizontalIcon from '~icons/mage/dots-horizontal';
	import ClockIcon from '~icons/mage/clock';
	import SettingsIcon from '~icons/mage/settings';
	import SearchIcon from '~icons/mage/search';
	import MultiplyIcon from '~icons/mage/multiply';
	import PlusIcon from '~icons/mage/plus';
	import Button from '#lib/ui/Button.svelte';
	import IconButton from '#lib/ui/IconButton.svelte';
	import ListMenu from '#lib/ui/ListMenu.svelte';
	import Dialog from '#lib/ui/Dialog.svelte';
	import Kbd from '#lib/ui/Kbd.svelte';
	import NoteHeaderButton from '#lib/ui/NoteHeaderButton.svelte';
	import NoteRow from '#lib/ui/NoteRow.svelte';
	import ResizeGrip from '#lib/ui/ResizeGrip.svelte';
	import Segmented from '#lib/ui/Segmented.svelte';
	import SettingsRow from '#lib/ui/SettingsRow.svelte';
	import Slider from '#lib/ui/Slider.svelte';
	import Swatches from '#lib/ui/Swatches.svelte';
	import Switch from '#lib/ui/Switch.svelte';
	import type { Sort } from '#lib/dashboard.ts';
	import { layerAction, type Note, type NoteColor, type NoteLayer } from '#lib/notes.ts';

	const themes: ThemeSetting[] = ['system', 'light', 'dark'];
	// The Notes list's sort and colour menu, on its own.
	let sort: Sort = $state('edited');
	let color: NoteColor | null = $state(null);
	let theme: ThemeSetting = $state('system');
	// The controls, live, so hover, focus and motion can be tried.
	let switchOn = $state(true);
	let opacity = $state(85);
	let size = $state('14');
	let paper: NoteColor = $state('yellow');
	let dialogOpen = $state(false);
	let selectedRow = $state('n1');

	const sample = (id: string, content: string, color: NoteColor, layer: NoteLayer): Note => ({
		id,
		kind: 'text',
		content,
		color,
		layer,
		visible: true,
		x: null,
		y: null,
		width: null,
		height: null,
		scale: null,
		homeX: null,
		homeY: null,
		homeMonitor: null,
		hideCompleted: false,
		title: '',
		wakeAt: null,
		position: 0,
		createdAt: 0,
		updatedAt: 0,
		editedAt: Date.now() - 5 * 60_000,
		deletedAt: null
	});
	const rows = [
		sample('n1', 'Pack a bag for the weekend', 'mint', 'top'),
		sample('n2', 'Call the dentist', 'peach', 'desktop')
	];
	const noop = () => {};
	// The heights DESIGN.md uses, side by side.
	const ruler = [
		{ px: 20, what: 'switch, kbd, note header' },
		{ px: 32, what: 'search, text-input, button' },
		{ px: 36, what: 'nav-item' },
		{ px: 52, what: 'note-row' },
		{ px: 56, what: 'settings-row' }
	];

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
		{ Icon: NoteTextIcon, name: 'note-text', use: 'Text note' },
		{ Icon: ChecklistNoteIcon, name: 'checklist-note', use: 'Checklist note' },
		{ Icon: PinIcon, name: 'pin', use: 'On the desktop (note)' },
		{ Icon: PinFillIcon, name: 'pin-fill', use: 'On top' },
		{ Icon: EyeIcon, name: 'eye', use: 'Showing' },
		{ Icon: EyeOffIcon, name: 'eye-off', use: 'Hidden' },
		{ Icon: TrashIcon, name: 'trash', use: 'Move to Trash' },
		{ Icon: Trash2Icon, name: 'trash-2', use: 'Delete forever' },
		{ Icon: SettingsIcon, name: 'settings', use: 'Settings' },
		{ Icon: SearchIcon, name: 'search', use: 'Search' },
		{ Icon: MultiplyIcon, name: 'multiply', use: 'Hide note, close, clear' }
	];
</script>

<main class="min-h-screen space-y-6 bg-canvas p-6 text-ink">
	<header class="flex items-center justify-between">
		<span class="type-wordmark-md">Stucky</span>
		<div class="flex gap-1 rounded-md border border-hairline bg-surface-sunken p-0.5 shadow-sunken">
			{#each themes as option (option)}
				<button
					class={[
						'rounded-sm border px-2.5 py-1 type-button capitalize transition duration-120 ease-out',
						theme === option
							? 'border-hairline-strong bg-linear-to-b from-raised-top to-raised-bottom text-ink shadow-raised'
							: 'border-transparent text-ink-muted hover:text-ink'
					]}
					onclick={() => {
						theme = option;
						applyTheme(option);
					}}>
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
						<div class="h-10 rounded-md border border-hairline" style:background="var(--{name})">
						</div>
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
				class="rounded-md border border-hairline bg-surface-sunken p-4 type-caption shadow-sunken">
				sunken
			</div>
			<div
				class="rounded-md border border-hairline-strong bg-linear-to-b from-raised-top to-raised-bottom p-4 type-caption shadow-raised">
				raised
			</div>
			<div class="rounded-lg bg-surface p-4 type-caption shadow-card">card</div>
			<div class="rounded-lg bg-surface p-4 type-caption shadow-floating">floating</div>
		</div>
	</section>

	<section class="space-y-3 rounded-lg bg-surface p-5 shadow-card">
		<h2 class="type-title">Buttons</h2>
		<p class="type-caption text-ink-subtle">Hover and hold each one. The second row is disabled.</p>
		{#each [false, true] as disabled (disabled)}
			<div class="flex flex-wrap items-center gap-3">
				<Button variant="primary" {disabled}><PlusIcon class="size-4" /> New note</Button>
				<Button {disabled}>Export</Button>
				<Button variant="danger" {disabled}>Empty Trash</Button>
				<IconButton label="Hide" {disabled}><EyeOffIcon class="size-4" /></IconButton>
				<IconButton label="Settings" {disabled}><SettingsIcon class="size-4" /></IconButton>
				<IconButton label="Delete forever" tone="danger" {disabled}>
					<Trash2Icon class="size-4" />
				</IconButton>
			</div>
		{/each}
	</section>

	<section class="space-y-3 rounded-lg bg-surface p-5 shadow-card">
		<h2 class="type-title">Sort and filter</h2>
		<!-- Right-aligned, as in the Notes header: the menu opens leftwards. -->
		<div class="flex items-center justify-end gap-3">
			<span id="list-state" class="type-caption text-ink-subtle">{sort}, {color ?? 'all'}</span>
			<ListMenu
				{sort}
				{color}
				onsort={(next: Sort) => (sort = next)}
				oncolor={(next: NoteColor | null) => (color = next)} />
		</div>
	</section>

	<section class="space-y-3 rounded-lg bg-surface p-5 shadow-card">
		<h2 class="type-title">Controls</h2>
		<div class="flex flex-wrap items-center gap-6">
			<div class="flex items-center gap-3">
				<Switch label="Switch" checked={switchOn} onchange={(on: boolean) => (switchOn = on)} />
				<Switch label="Off" checked={false} onchange={noop} />
				<Switch label="Disabled" checked={true} disabled onchange={noop} />
				<span class="type-caption text-ink-subtle">switch 36 by 20, 150ms</span>
			</div>
			<div class="flex items-center gap-3">
				<Slider
					label="Slider"
					value={opacity}
					min={30}
					max={100}
					step={5}
					onchange={(value: number) => (opacity = value)} />
				<span class="type-caption text-ink-subtle">slider, {opacity}%</span>
			</div>
			<div class="flex items-center gap-3">
				<Segmented
					label="Segmented"
					bind:value={size}
					options={[
						{ value: '12', label: 'Small' },
						{ value: '14', label: 'Medium' },
						{ value: '16', label: 'Large' }
					]} />
				<span class="type-caption text-ink-subtle">segmented</span>
			</div>
		</div>
		<div class="flex flex-wrap items-center gap-6">
			<div class="flex items-center gap-3">
				<Kbd keys={['Ctrl', 'Alt', 'N']} />
				<Kbd keys={['Up', 'Down']} />
				<span class="type-caption text-ink-subtle">kbd 20 tall, 4px radius, 4px sides</span>
			</div>
			<div class="flex items-center gap-3">
				<Swatches value={paper} onpick={(picked: NoteColor) => (paper = picked)} />
				<span class="type-caption text-ink-subtle">swatches 20, 6 apart</span>
			</div>
			<div class="flex items-center gap-3">
				<Button onclick={() => (dialogOpen = true)}>Open dialog</Button>
				<span class="type-caption text-ink-subtle">dialog 384 wide, 24 padding</span>
			</div>
		</div>
		<Dialog
			open={dialogOpen}
			title="Empty the Trash?"
			body="The 3 notes in it will be deleted for good."
			confirm="Empty Trash"
			onconfirm={() => (dialogOpen = false)}
			oncancel={() => (dialogOpen = false)} />
	</section>

	<section class="space-y-3 rounded-lg bg-surface p-5 shadow-card">
		<h2 class="type-title">Rows</h2>
		<p class="type-caption text-ink-subtle">settings-row, at least 56 tall</p>
		<div class="max-w-140 rounded-lg border border-hairline">
			<SettingsRow icon={ClockIcon} name="Start with Windows" description="A one-line description">
				<Switch
					label="Start with Windows"
					checked={switchOn}
					onchange={(on: boolean) => (switchOn = on)} />
			</SettingsRow>
		</div>
		<p class="type-caption text-ink-subtle">note-row, 52 tall; the first is selected</p>
		<ul class="max-w-140 rounded-lg border border-hairline">
			{#each rows as note (note.id)}
				<NoteRow
					{note}
					selected={selectedRow === note.id}
					inTrash={false}
					compact={false}
					now={Date.now()}
					onselect={() => (selectedRow = note.id)}
					onshow={noop}
					onvisible={noop}
					onlayer={noop}
					ontrash={noop}
					onrestore={noop}
					ondelete={noop} />
			{/each}
		</ul>
	</section>

	<section class="space-y-3 rounded-lg bg-surface p-5 shadow-card">
		<h2 class="type-title">Note header</h2>
		<p class="type-caption text-ink-subtle">
			260 wide paper, 20 tall header, 20px buttons 4 apart. On the desktop, then on top.
		</p>
		<div class="flex flex-wrap gap-4">
			{#each ['desktop', 'top'] as const as layer (layer)}
				<div
					class="relative h-32 w-65 overflow-hidden rounded-md bg-(--paper) text-note-ink shadow-note"
					style:--paper="var(--paper-{paper})">
					<div class="flex h-5 items-center justify-between bg-note-header px-0.5">
						<NoteHeaderButton label="Switch to checklist">
							<NoteTextIcon class="size-3.5" />
						</NoteHeaderButton>
						<div class="flex gap-1">
							<NoteHeaderButton label={layerAction(layer)}>
								{#if layer === 'top'}<PinFillIcon class="size-3.5" />{:else}<PinIcon
										class="size-3.5" />{/if}
							</NoteHeaderButton>
							<NoteHeaderButton label="More actions">
								<DotsHorizontalIcon class="size-3.5" />
							</NoteHeaderButton>
							<NoteHeaderButton label="Hide note">
								<MultiplyIcon class="size-3.5" />
							</NoteHeaderButton>
						</div>
					</div>
					<p class="px-3.5 pt-2 type-note-body">{layerAction(layer)}</p>
					<ResizeGrip class="absolute right-0 bottom-0" onresize={noop} />
				</div>
			{/each}
		</div>
	</section>

	<section class="space-y-3 rounded-lg bg-surface p-5 shadow-card">
		<h2 class="type-title">Sizes</h2>
		<div class="flex flex-wrap items-end gap-4">
			{#each ruler as { px, what } (px)}
				<div class="flex flex-col items-start gap-1">
					<div class="w-16 rounded-xs bg-fill" style:height="{px}px"></div>
					<span class="type-label">{px}px</span>
					<span class="w-28 type-caption text-ink-subtle">{what}</span>
				</div>
			{/each}
		</div>
	</section>

	<section class="space-y-3 rounded-lg bg-surface p-5 shadow-card">
		<h2 class="type-title">Icons</h2>
		<div class="grid grid-cols-[repeat(auto-fill,minmax(176px,1fr))] gap-3">
			{#each icons as { Icon, name, use } (name)}
				<div class="flex items-center gap-2.5">
					<Icon class="size-4 shrink-0 text-ink-subtle" />
					<span class="flex flex-col">
						<span class="type-body-strong">{name}</span>
						<span class="type-caption text-ink-subtle">{use}</span>
					</span>
				</div>
			{/each}
		</div>
	</section>

	<section class="space-y-3">
		<h2 class="type-title">Note paper</h2>
		<div class="flex flex-wrap gap-4">
			{#each papers as paper (paper)}
				<div
					class="w-44 rounded-md p-3.5 type-note-body text-note-ink shadow-note"
					style:background="var(--paper-{paper})">
					<p class="capitalize">{paper}</p>
					<p class="opacity-72">Secondary text at 72%</p>
				</div>
			{/each}
		</div>
	</section>
</main>
