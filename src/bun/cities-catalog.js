import { join } from 'node:path';
import { Utils } from 'electrobun/bun';
import { api } from './api.js';

const CATALOG_FILE = 'cities-catalog.json';
const PAGE_LIMIT = 500;
const MAX_PAGES = 200;
const META_KEY = '__meta';

let catalog = null; // Record<string, object> keyed by city name

function catalogPath() {
  return join(Utils.paths.userData, CATALOG_FILE);
}

export async function catalogFileExists() {
  return Bun.file(catalogPath()).exists();
}

export function getCountdown(cityName) {
  if (!catalog || typeof cityName !== 'string') return null;
  const row = catalog[cityName.trim()];
  if (!row || typeof row !== 'object') return null;
  const c = row.countdown;
  return typeof c === 'number' && Number.isFinite(c) ? c : null;
}

export function getAllCityNames() {
  if (!catalog) return [];
  return Object.keys(catalog).sort((a, b) => a.localeCompare(b, 'he', { sensitivity: 'base' }));
}

export async function loadCatalog() {
  const file = Bun.file(catalogPath());
  if (!(await file.exists())) {
    catalog = null;
    return 0;
  }
  try {
    const raw = await file.json();
    if (!raw || typeof raw !== 'object') {
      catalog = null;
      return 0;
    }
    const entries = {};
    for (const [key, val] of Object.entries(raw)) {
      if (key !== META_KEY) entries[key] = val;
    }
    catalog = entries;
    return Object.keys(entries).length;
  } catch (err) {
    console.error('[catalog] Load failed:', err);
    catalog = null;
    return 0;
  }
}

export async function getCatalogStatus() {
  const file = Bun.file(catalogPath());
  if (!(await file.exists())) {
    return { synced: false, cityCount: 0, lastSyncedAt: null, totalFromApi: null };
  }
  if (!catalog) await loadCatalog();
  const cityCount = catalog ? Object.keys(catalog).length : 0;

  let lastSyncedAt = null;
  let totalFromApi = null;
  try {
    const raw = await file.json();
    const meta = raw?.[META_KEY];
    if (meta && typeof meta === 'object') {
      if (typeof meta.lastSyncedAt === 'number') lastSyncedAt = meta.lastSyncedAt;
      if (typeof meta.totalFromApi === 'number') totalFromApi = meta.totalFromApi;
    }
  } catch { /* ignore */ }

  return { synced: lastSyncedAt != null || cityCount > 0, cityCount, lastSyncedAt, totalFromApi };
}

export async function syncCatalog(apiKey) {
  if (!apiKey?.trim()) return { ok: false, error: 'Missing API key.' };

  const headers = { Authorization: `Bearer ${apiKey.trim()}` };
  const rows = [];
  let offset = 0;
  let pagesFetched = 0;
  let totalFromApi = null;

  while (true) {
    let json;
    try {
      const res = await api.get('data/cities', {
        headers,
        searchParams: { limit: PAGE_LIMIT, offset, include: 'translations,countdown' },
      });
      json = await res.json();
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401 || status === 403) return { ok: false, error: 'Invalid or expired API key.' };
      if (status) return { ok: false, error: `Server returned HTTP ${status}.` };
      return { ok: false, error: err?.message || 'Request failed.' };
    }

    const page = Array.isArray(json?.data) ? json.data : [];
    rows.push(...page);
    pagesFetched++;

    if (typeof json?.pagination?.total === 'number') {
      totalFromApi = json.pagination.total;
    }
    if (!json?.pagination?.hasMore) break;

    offset += PAGE_LIMIT;
    if (pagesFetched > MAX_PAGES) return { ok: false, error: 'Sync aborted: too many pages.' };
  }

  const keyed = {};
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const name = row.name;
    if (typeof name === 'string' && name.trim()) keyed[name] = row;
  }

  const payload = {
    [META_KEY]: { lastSyncedAt: Date.now(), totalFromApi: totalFromApi ?? rows.length, pagesFetched },
    ...keyed,
  };

  try {
    await Bun.write(catalogPath(), JSON.stringify(payload, null, 2) + '\n');
  } catch (err) {
    return { ok: false, error: err?.message || 'Could not write catalog file.' };
  }

  await loadCatalog();
  const cityCount = catalog ? Object.keys(catalog).length : 0;
  return { ok: true, cityCount, pagesFetched, totalFromApi: totalFromApi ?? cityCount };
}
