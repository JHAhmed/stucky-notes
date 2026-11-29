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
	import type { NoteColor, NoteLayer } from '../notes';
	import BackupSettings from './BackupSettings.svelte';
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
	import KeyboardIcon from '~icons/mage/keyboard';
	import LaptopIcon from '~icons/mage/laptop';
	import MoonIcon from '~icons/mage/moon';
	import NoteTextIcon from '~icons/mage/note-text';
	import StackIcon from '~icons/mage/stack';
	import SunIcon from '~icons/mage/sun';

	type Props = {
		settings: Settings;
		/** The page saves it and tells the other windows. */
		onchange: <K extends EditableSetting>(key: K, value: Settings[K]) => void;
		/** A restore wrote notes: the page reloads its lists. */
		onrestored: () => void;
	};

	let { settings, onchange, onrestored }: Props = $props();

	const darkSystem = new MediaQuery('(prefers-color-scheme: dark)');
	const dark = $derived(
		settings.theme === 'dark' || (settings.theme === 'system' && darkSystem.current)
	);

	// Unknown until Windows answers, and the switch waits.
	let startWithWindows: boolean | null = $state(null);
	let hotkeyError: 'taken' | 'unsupported' | null = $state(null);
	// While recording: why the keys held won't make a hotkey.
	let hotkeyHint: string | null = $state(null);

	// True once Windows hands the keys over; Rust saves them only then.
	async function changeHotkey(accelerator: string): Promise<boolean> {
		try {
			await invoke('set_hotkey', { accelerator });
		} catch (error) {
			hotkeyError = error === 'unsupported' ? 'unsupported' : 'taken';
			return false;
		}
		hotkeyError = null;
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
					{#if hotkeyHint}
						<span class="type-caption text-ink-muted">{hotkeyHint}</span>
					{:else if hotkeyError}
						<span class="type-caption text-danger">
							{hotkeyError === 'taken'
								? 'Another app is using those keys. Try another.'
								: "Those keys can't be used."}
						</span>
					{/if}
				{/snippet}
				<HotkeyInput accelerator={settings.hotkey} bind:hint={hotkeyHint} onchange={changeHotkey} />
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
	</div>
</div>
