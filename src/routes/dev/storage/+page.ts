import { dev } from '$app/env';
import { error } from '@sveltejs/kit';

// A storage playground for development only.
export function load() {
	if (!dev) error(404, 'Not found');
}
