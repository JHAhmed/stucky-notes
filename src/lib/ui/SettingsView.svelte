<script lang="ts">
	import { onMount } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { invoke } from '@tauri-apps/api/core';
	import { disable, enable, isEnabled } from '@tauri-apps/plugin-autostart';
	import {
		announceSettings,
		type EditableSetting,
		type NoteFontSize,
		type Settings,
		type ThemeSetting
	} from '../settings';
	import type { NoteColor } from '../notes';
	import type { UpdateStatus } from '../updates';
	import AboutSettings from './AboutSettings.svelte';
	import BackupSettings from './BackupSettings.svelte';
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
	import FilePlusIcon from '~icons/mage/file-plus';
	import KeyboardIcon from '~icons/mage/keyboard';
	import LaptopIcon from '~icons/mage/laptop';
	import MoonIcon from '~icons/mage/moon';
	import NoteTextIcon from '~icons/mage/note-text';
	import PinIcon from '~icons/mage/pin';
	import SunIcon from '~icons/mage/sun';

	type Props = {
		settings: Settings;
		/** The page saves it and tells the other windows. */
		onchange: <K extends EditableSetting>(key: K, value: Settings[K]) => void;
		/** A restore wrote notes: the page reloads its lists. */
		onrestored: () => void;
		update: UpdateStatus;
		/** Restart to install the waiting update. */
		onupdate: () => void;
		/** A check you asked for finished. */
		oncheck: (status: UpdateStatus) => void;
		/** All shortcuts: the page opens the dialog (Ctrl+/ opens it too). */
		onshortcuts: () => void;
	};

	let { settings, onchange, onrestored, update, onupdate, oncheck, onshortcuts }: Props = $props();

	const darkSystem = new MediaQuery('(prefers-color-scheme: dark)');
	const dark = $derived(
		settings.theme === 'dark' || (settings.theme === 'system' && darkSystem.current)
	);

	// Unknown until Windows answers, and the switch waits.
	let startWithWindows: boolean | null = $state(null);
	let hotkeyError: 'taken' | 'unsupported' | null = $state(null);
	let keyboard: HTMLElement | undefined = $state();
	// While recording: why the keys held won't make a hotkey.
	let hotkeyHint: string | null = $state(null);
	// What the hotkey also types with AltGr on one of your keyboards (ñ).
	let hotkeyTypes: string | null = $state(null);

	type HotkeyStatus = { registered: boolean; types: string | null };

	// True once Windows hands the keys over; Rust saves them only then.
	async function changeHotkey(accelerator: string): Promise<boolean> {
		let status: HotkeyStatus;
		try {
			status = await invoke<HotkeyStatus>('set_hotkey', { accelerator });
		} catch (error) {
			hotkeyError = error === 'unsupported' ? 'unsupported' : 'taken';
			return false;
		}
		hotkeyError = null;
		hotkeyTypes = status.types;
		await announceSettings({ hotkey: accelerator });
		return true;
	}

	async function changeStartWithWindows(on: boolean) {
		startWithWindows = on;
		try {
			await (on ? enable() : disable());
		} finally {
			startWithWindows = await isEnabled();
		}
	}

	onMount(() => {
		void isEnabled().then((on) => (startWithWindows = on));
		void invoke<HotkeyStatus>('hotkey_status').then((status) => {
			hotkeyTypes = status.types;
			if (status.registered) return;
			hotkeyError = 'taken';
			// Rust opens Settings for this at launch: show the row that says why.
			keyboard?.scrollIntoView({ block: 'center' });
		});
	});
</script>

<!-- DESIGN.md settings: one column on the canvas, at most 560px, groups 24px
     apart. Left-aligned, and the title in a 64px box 20px in, like the Notes
     card's header, so it sits where the Notes title does (D-31). px-2 leaves
     the cards' shadow room inside the scroll box. -->
<div class="scrollbar-app min-h-0 flex-1 overflow-auto">
	<div class="flex max-w-140 flex-col gap-6 px-2 pb-6">
		<h1 class="-mb-2 flex h-16 shrink-0 items-center px-3 type-title">Settings</h1>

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
			<SettingsRow icon={ColorSwatchIcon} name="Colour">
				<Swatches
					value={settings.defaultColor}
					onpick={(color: NoteColor) => onchange('defaultColor', color)} />
			</SettingsRow>
			<!-- A two-way choice is a switch (D-32). Off: new notes sit on the desktop. -->
			<SettingsRow
				icon={PinIcon}
				name="Keep new notes on top"
				description="New notes open in front of your apps">
				<Switch
					label="Keep new notes on top"
					checked={settings.defaultLayer === 'top'}
					onchange={(on: boolean) => onchange('defaultLayer', on ? 'top' : 'desktop')} />
			</SettingsRow>
		</SettingsGroup>

		<SettingsGroup label="Keyboard" bind:element={keyboard}>
			<SettingsRow
				icon={FilePlusIcon}
				name="New note shortcut"
				description="Makes a note under the mouse, from any app">
				{#snippet message()}
					{#if hotkeyHint}
						<span class="type-caption text-ink-muted">{hotkeyHint}</span>
					{:else if hotkeyError}
						<span class="type-caption text-danger">
							{hotkeyError === 'taken'
								? 'Another app is using those keys. Try another.'
								: "Those keys can't be used."}
						</span>
					{:else if hotkeyTypes}
						<span class="type-caption text-danger">
							On your keyboard these keys also type {hotkeyTypes}, which you can't type while
							they're the shortcut.
						</span>
					{/if}
				{/snippet}
				<HotkeyInput accelerator={settings.hotkey} bind:hint={hotkeyHint} onchange={changeHotkey} />
			</SettingsRow>
			<SettingsRow
				icon={KeyboardIcon}
				name="All shortcuts"
				description="Keys for notes, checklists and the Dashboard">
				<Button onclick={onshortcuts}>View</Button>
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
			<SettingsRow
				icon={LaptopIcon}
				name="Keep notes on screen with Win+D"
				description="Show desktop hides your apps, not your notes">
				<Switch
					label="Keep notes on screen with Win+D"
					checked={settings.surviveShowDesktop}
					onchange={(on: boolean) => onchange('surviveShowDesktop', on)} />
			</SettingsRow>
		</SettingsGroup>

		<BackupSettings {onrestored} />

		<AboutSettings {update} {onupdate} {oncheck} />
	</div>
</div>
