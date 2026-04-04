import { join } from 'node:path';
import { Utils } from 'electrobun/bun';

const FILENAME = 'preferences.json';

const DEFAULTS = {
  notifications: {
    selectedCities: [],
    countdownEnabled: true,
  },
  // Future sections go here:
  // appearance: { theme: 'system' },
  // audio: { soundEnabled: true, volume: 0.8 },
};

function deepMergeDefaults(defaults, partial) {
  if (!partial || typeof partial !== 'object') return { ...defaults };
  const result = {};
  for (const key of Object.keys(defaults)) {
    const def = defaults[key];
    const val = partial[key];
    if (def && typeof def === 'object' && !Array.isArray(def)) {
      result[key] = deepMergeDefaults(def, val);
    } else if (Array.isArray(def)) {
      result[key] = Array.isArray(val)
        ? [...new Set(val.filter((x) => typeof x === 'string').map((s) => s.trim()).filter(Boolean))]
        : [...def];
    } else if (typeof def === 'boolean') {
      result[key] = typeof val === 'boolean' ? val : def;
    } else if (typeof def === 'number') {
      result[key] = typeof val === 'number' && Number.isFinite(val) ? val : def;
    } else if (typeof def === 'string') {
      result[key] = typeof val === 'string' ? val : def;
    } else {
      result[key] = val ?? def;
    }
  }
  return result;
}

function getPath() {
  return join(Utils.paths.userData, FILENAME);
}

export async function readPreferences() {
  const file = Bun.file(getPath());
  if (!(await file.exists())) return deepMergeDefaults(DEFAULTS, {});
  try {
    const raw = await file.json();
    return deepMergeDefaults(DEFAULTS, raw);
  } catch {
    return deepMergeDefaults(DEFAULTS, {});
  }
}

export async function writePreferences(prefs) {
  const merged = deepMergeDefaults(DEFAULTS, prefs);
  await Bun.write(getPath(), JSON.stringify(merged, null, 2) + '\n');
  return merged;
}

export async function updateSection(section, data) {
  const current = await readPreferences();
  current[section] = { ...current[section], ...data };
  return writePreferences(current);
}

/**
 * Filter cities by notification preferences.
 * Empty selectedCities = allow all.
 */
export function filterCities(cities, notificationPrefs) {
  if (!Array.isArray(cities) || !notificationPrefs) return [];
  const allowed = notificationPrefs.selectedCities;
  if (!allowed || allowed.length === 0) return cities;
  const set = new Set(allowed.map((s) => s.trim()));
  return cities.filter((c) => set.has(String(c).trim()));
}
