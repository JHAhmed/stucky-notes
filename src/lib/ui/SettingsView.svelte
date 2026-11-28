<script lang="ts">
	import { onMount } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { invoke } from '@tauri-apps/api/core';
	import { disable, enable, isEnabled } from '@tauri-apps/plugin-autostart';
	import { revealItemInDir } from '@tauri-apps/plugin-opener';
	import { markdownFiles } from '../backup';
	import { db } from '../db';
	import {
		announceSettings,
		type EditableSetting,
		type NoteFontSize,
		type Settings,
		type ThemeSetting
	} from '../settings';
	import { listNotes, type NoteColor, type NoteLayer } from '../notes';
	import Button from './Button.svelte';
	import HotkeyInput from './HotkeyInput.svelte';
	import Segmented from './Segmented.svelte';
	import SettingsGroup from './SettingsGroup.svelte';
	import SettingsRow from './SettingsRow.svelte';
	import Slider from './Slider.svelte';
	import Swatches from './Swatches.svelte';
	import Switch from './Switch.svelte';
	import ClockIcon from '~icons/mage/clock';
	import ColorSwatchIcon from '~icons/mage/color-swatch';
	import EyeIcon from '~icons/mage/eye';
	import FileDownloadIcon from '~icons/mage/file-download';
	import KeyboardIcon from '~icons/mage/keyboard';
	import MoonIcon from '~icons/mage/moon';
	import NoteTextIcon from '~icons/mage/note-text';
	import StackIcon from '~icons/mage/stack';
	import SunIcon from '~icons/mage/sun';

	type Props = {
		settings: Settings;
		/** The page saves it and tells the other windows. */
		onchange: <K extends EditableSetting>(key: K, value: Settings[K]) => void;
	};

	let { settings, onchange }: Props = $props();

	const darkSystem = new MediaQuery('(prefers-color-scheme: dark)');
	const dark = $derived(
		settings.theme === 'dark' || (settings.theme === 'system' && darkSystem.current)
	);

	// Unknown until Windows answers, and the switch waits.
	let startWithWindows: boolean | null = $state(null);
	let hotkeyError: 'taken' | 'unsupported' | null = $state(null);

	async function changeHotkey(accelerator: string) {
		try {
			// Rust saves it only once Windows hands the keys over.
			await invoke('set_hotkey', { accelerator });
			hotkeyError = null;
			await announceSettings({ hotkey: accelerator });
		} catch (error) {
			hotkeyError = error === 'unsupported' ? 'unsupported' : 'taken';
		}
	}

	async function changeStartWithWindows(on: boolean) {
		startWithWindows = on;
		try {
			await (on ? enable() : disable());
		} finally {
			startWithWindows = await isEnabled();
		}
	}

	// What the last export did: shown under its row.
	type Outcome = { ok: true; text: string; folder: string } | { ok: false; text: string };
	let exported: Outcome | null = $state(null);
	let exporting = $state(false);

	// "2026-11-28 1432", in your local time.
	function stamp(date: Date): string {
		const two = (n: number) => String(n).padStart(2, '0');
		const day = `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
		return `${day} ${two(date.getHours())}${two(date.getMinutes())}`;
	}

	async function exportMarkdown() {
		exporting = true;
		try {
			const files = markdownFiles(await listNotes(db));
			// Rust shows the folder picker; null means you cancelled it.
			const folder = await invoke<string | null>('export_markdown', {
				files,
				stamp: stamp(new Date())
			});
			if (folder) {
				const count = files.length === 1 ? '1 note' : `${files.length} notes`;
				exported = { ok: true, text: `Exported ${count}`, folder };
			}
		} catch (error) {
			exported = { ok: false, text: `Couldn't export: ${String(error)}` };
		} finally {
			exporting = false;
		}
	}

	onMount(() => {
		void isEnabled().then((on) => (startWithWindows = on));
		void invoke<{ registered: boolean }>('hotkey_status').then((status) => {
			if (!status.registered) hotkeyError = 'taken';
		});
	});
</script>

<!-- DESIGN.md settings: one column on the canvas, at most 560px, groups 24px apart. -->
<div class="min-h-0 flex-1 overflow-auto">
	<div class="mx-auto flex max-w-140 flex-col gap-6 px-2 pt-3 pb-6">
		<h1 class="px-1 type-title">Settings</h1>

		<SettingsGroup label="Appearance">
			<SettingsRow icon={dark ? MoonIcon : SunIcon} name="Theme">
				<Segmented
					label="Theme"
					bind:value={() => settings.theme, (theme: ThemeSetting) => onchange('theme', theme)}
					options={[
						{ value: 'system', label: 'System' },
						{ value: 'light', label: 'Light' },
						{ value: 'dark', label: 'Dark' }
					]} />
			</SettingsRow>
			<SettingsRow icon={NoteTextIcon} name="Note text size">
				<Segmented
					label="Note text size"
					bind:value={
						() => String(settings.noteFontSize),
						(size: string) => onchange('noteFontSize', Number(size) as NoteFontSize)
					}
					options={[
						{ value: '12', label: 'Small' },
						{ value: '14', label: 'Medium' },
						{ value: '16', label: 'Large' }
					]} />
			</SettingsRow>
			<SettingsRow
				icon={EyeIcon}
				name="Note opacity"
				description="Notes turn solid while you use them">
				<Slider
					label="Note opacity"
					value={settings.noteOpacity}
					min={30}
					max={100}
					step={5}
					onchange={(opacity: number) => onchange('noteOpacity', opacity)} />
			</SettingsRow>
		</SettingsGroup>

		<SettingsGroup label="New notes">
			<SettingsRow icon={KeyboardIcon} name="Hotkey">
				{#snippet message()}
					{#if hotkeyError}
						<span class="type-caption text-danger">
							{hotkeyError === 'taken'
								? 'Another app is using those keys. Try another.'
								: "Those keys can't be used."}
						</span>
					{/if}
				{/snippet}
				<HotkeyInput
					accelerator={settings.hotkey}
					onchange={(keys: string) => void changeHotkey(keys)} />
			</SettingsRow>
			<SettingsRow icon={ColorSwatchIcon} name="Colour">
				<Swatches
					value={settings.defaultColor}
					onpick={(color: NoteColor) => onchange('defaultColor', color)} />
			</SettingsRow>
			<SettingsRow icon={StackIcon} name="Layer">
				<Segmented
					label="Layer"
					bind:value={
						() => settings.defaultLayer, (layer: NoteLayer) => onchange('defaultLayer', layer)
					}
					options={[
						{ value: 'desktop', label: 'On desktop' },
						{ value: 'top', label: 'On top' }
					]} />
			</SettingsRow>
		</SettingsGroup>

		<SettingsGroup label="General">
			<SettingsRow icon={ClockIcon} name="Start with Windows">
				<Switch
					label="Start with Windows"
					checked={startWithWindows ?? false}
					disabled={startWithWindows === null}
					onchange={(on: boolean) => void changeStartWithWindows(on)} />
			</SettingsRow>
		</SettingsGroup>

		<SettingsGroup label="Backup">
			<SettingsRow
				icon={FileDownloadIcon}
				name="Export as Markdown"
				description="Every note as a .md file, in a folder you pick">
				{#snippet message()}
					{#if exported?.ok}
						<span class="flex gap-2 type-caption text-ink-muted">
							{exported.text}
							<button
								type="button"
								class="text-accent-ink underline underline-offset-2"
								onclick={() => exported?.ok && void revealItemInDir(exported.folder)}>
								Show folder
							</button>
						</span>
					{:else if exported}
						<span class="type-caption text-danger">{exported.text}</span>
					{/if}
				{/snippet}
				<Button disabled={exporting} onclick={() => void exportMarkdown()}>Export…</Button>
			</SettingsRow>
		</SettingsGroup>
	</div>
</div>
