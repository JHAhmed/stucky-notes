/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import Icons from 'unplugin-icons/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			// Tauri has no server, so the app is built as a single-page app:
			// every route falls back to index.html and runs in the browser.
			adapter: adapter({ fallback: 'index.html' })
		}),
		// MageIcons compiled into the bundle: import X from '~icons/mage/<name>'.
		Icons({ compiler: 'svelte', scale: 1 })
	],

	// Tauri's recommended dev settings:
	// - keep Rust's compiler output on screen instead of clearing it
	clearScreen: false,
	server: {
		// - a fixed port that tauri.conf.json's `devUrl` will point at.
		//   1420 is Tauri's convention and stays clear of your other Vite projects on 5173.
		port: 1420,
		// - fail loudly if the port is taken, instead of quietly moving to another one
		strictPort: true,
		// - the Rust side rebuilds itself; Vite shouldn't watch it
		watch: { ignored: ['**/src-tauri/**'] }
	},
	// Writes .vite/license.md, every bundled npm package's licence, which
	// scripts/licences.ts folds into static/licenses/third-party.txt.
	build: { license: true },
	test: {
		include: ['src/**/*.test.ts']
	}
});
