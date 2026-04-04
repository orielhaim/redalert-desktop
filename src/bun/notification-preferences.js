import { join } from 'node:path';
import { Utils } from 'electrobun/bun';

const FILENAME = 'notification-preferences.json';

const defaults = {
	selectedCities: /** @type {string[]} */ ([]),
	countdownEnabled: true,
};

/**
 * @returns {{ selectedCities: string[]; countdownEnabled: boolean }}
 */
export async function readPreferences() {
	const path = join(Utils.paths.userData, FILENAME);
	const file = Bun.file(path);
	if (!(await file.exists())) {
		return { ...defaults, selectedCities: [] };
	}
	try {
		const raw = await file.json();
		const selectedCities = Array.isArray(raw.selectedCities)
			? [
					...new Set(
						raw.selectedCities
							.filter((x) => typeof x === 'string')
							.map((s) => s.trim())
							.filter(Boolean),
					),
				]
			: [];
		const countdownEnabled =
			typeof raw.countdownEnabled === 'boolean' ? raw.countdownEnabled : true;
		return { selectedCities, countdownEnabled };
	} catch {
		return { ...defaults, selectedCities: [] };
	}
}

/**
 * @param {{ selectedCities: string[]; countdownEnabled: boolean }} prefs
 */
export async function writePreferences(prefs) {
	const path = join(Utils.paths.userData, FILENAME);
	const payload = {
		selectedCities: [
			...new Set(
				(prefs.selectedCities ?? [])
					.map((s) => String(s).trim())
					.filter(Boolean),
			),
		],
		countdownEnabled: prefs.countdownEnabled !== false,
	};
	await Bun.write(path, `${JSON.stringify(payload, null, 2)}\n`);
}

/**
 * Empty selectedCities means: allow all cities.
 * @param {string[]} cities
 * @param {{ selectedCities: string[]; countdownEnabled?: boolean }} prefs
 */
export function filterCitiesByPreferences(cities, prefs) {
	if (!prefs || !Array.isArray(cities)) return [];
	const list = prefs.selectedCities;
	if (!list || list.length === 0) return cities;
	const allow = new Set(list.map((s) => s.trim()));
	return cities.filter((c) => allow.has(String(c).trim()));
}
