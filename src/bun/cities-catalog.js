import { join } from 'node:path';
import { Utils } from 'electrobun/bun';
import { api } from './api.js';

const CATALOG_FILENAME = 'cities-catalog.json';
const PAGE_LIMIT = 500;
const META_KEY = '__meta';

/** @type {Record<string, unknown> | null} */
let catalogByCityName = null;

export function getCatalogPath() {
	return join(Utils.paths.userData, CATALOG_FILENAME);
}

export async function catalogFileExists() {
	return await Bun.file(getCatalogPath()).exists();
}

export function getCountdownForCityName(name) {
	if (!catalogByCityName || typeof name !== 'string') return null;
	const row = catalogByCityName[name.trim()];
	if (!row || typeof row !== 'object') return null;
	const c = /** @type {{ countdown?: unknown }} */ (row).countdown;
	return typeof c === 'number' && Number.isFinite(c) ? c : null;
}

/**
 * @returns {string[]} sorted Hebrew city names from the loaded catalog
 */
export function getAllCityNames() {
	if (!catalogByCityName) return [];
	return Object.keys(catalogByCityName).sort((a, b) =>
		a.localeCompare(b, 'he', { sensitivity: 'base' }),
	);
}

/**
 * @returns {Promise<number>} number of city entries loaded
 */
export async function loadCatalogIntoMemory() {
	const path = getCatalogPath();
	const file = Bun.file(path);
	if (!(await file.exists())) {
		catalogByCityName = null;
		return 0;
	}
	try {
		const raw = await file.json();
		if (!raw || typeof raw !== 'object') {
			catalogByCityName = null;
			return 0;
		}
		/** @type {Record<string, unknown>} */
		const next = {};
		for (const [key, value] of Object.entries(raw)) {
			if (key === META_KEY) continue;
			next[key] = value;
		}
		catalogByCityName = next;
		return Object.keys(next).length;
	} catch (err) {
		console.error('[cities-catalog] Failed to read catalog:', err);
		catalogByCityName = null;
		return 0;
	}
}

/**
 * @returns {Promise<{ synced: boolean; cityCount: number; lastSyncedAt: number | null; totalFromApi: number | null }>}
 */
export async function getCitiesCatalogStatus() {
	const path = getCatalogPath();
	const file = Bun.file(path);
	const exists = await file.exists();
	if (!exists) {
		return {
			synced: false,
			cityCount: 0,
			lastSyncedAt: null,
			totalFromApi: null,
		};
	}

	if (!catalogByCityName) {
		await loadCatalogIntoMemory();
	}

	const cityCount = catalogByCityName ? Object.keys(catalogByCityName).length : 0;

	/** @type {number | null} */
	let lastSyncedAt = null;
	/** @type {number | null} */
	let totalFromApi = null;
	try {
		const raw = /** @type {Record<string, unknown>} */ (await file.json());
		const meta = raw[META_KEY];
		if (meta && typeof meta === 'object') {
			const m = /** @type {{ lastSyncedAt?: unknown; totalFromApi?: unknown }} */ (
				meta
			);
			if (typeof m.lastSyncedAt === 'number') lastSyncedAt = m.lastSyncedAt;
			if (typeof m.totalFromApi === 'number') totalFromApi = m.totalFromApi;
		}
	} catch {
		// ignore
	}

	const synced = lastSyncedAt != null || cityCount > 0;

	return {
		synced,
		cityCount,
		lastSyncedAt,
		totalFromApi,
	};
}

/**
 * @param {string} apiKey
 * @returns {Promise<{ ok: true; cityCount: number; pagesFetched: number; totalFromApi: number } | { ok: false; error: string }>}
 */
export async function syncCitiesCatalog(apiKey) {
	if (!apiKey?.trim()) {
		return { ok: false, error: 'Missing API key.' };
	}

	const headers = { Authorization: `Bearer ${apiKey.trim()}` };
	const include = 'translations,countdown';

	/** @type {unknown[]} */
	const rows = [];
	let offset = 0;
	let pagesFetched = 0;
	/** @type {number | null} */
	let totalFromApi = null;

	for (;;) {
		const searchParams = {
			limit: PAGE_LIMIT,
			offset,
			include,
		};

		let json;
		try {
			const res = await api.get('data/cities', {
				headers,
				searchParams,
			});
			json = await res.json();
		} catch (err) {
			if (
				err &&
				typeof err === 'object' &&
				'response' in err &&
				err.response &&
				typeof err.response === 'object' &&
				'status' in err.response
			) {
				const status = /** @type {{ status: number }} */ (err.response).status;
				if (status === 401 || status === 403) {
					return { ok: false, error: 'Invalid or expired API key.' };
				}
				return { ok: false, error: `Server returned HTTP ${status}.` };
			}
			const message =
				err && typeof err === 'object' && 'message' in err
					? String(/** @type {{ message: unknown }} */ (err).message)
					: 'Request failed.';
			return { ok: false, error: message };
		}

		const data = json && typeof json === 'object' && 'data' in json ? json.data : null;
		const page = Array.isArray(data) ? data : [];
		rows.push(...page);
		pagesFetched += 1;

		const pagination =
			json && typeof json === 'object' && 'pagination' in json
				? json.pagination
				: null;
		if (
			pagination &&
			typeof pagination === 'object' &&
			'total' in pagination &&
			typeof /** @type {{ total?: unknown }} */ (pagination).total === 'number'
		) {
			totalFromApi = /** @type {{ total: number }} */ (pagination).total;
		}

		const hasMore =
			pagination &&
			typeof pagination === 'object' &&
			'hasMore' in pagination &&
			/** @type {{ hasMore?: unknown }} */ (pagination).hasMore === true;

		if (!hasMore) break;
		offset += PAGE_LIMIT;

		if (pagesFetched > 200) {
			return { ok: false, error: 'Catalog sync aborted: too many pages.' };
		}
	}

	/** @type {Record<string, unknown>} */
	const keyed = {};
	for (const row of rows) {
		if (!row || typeof row !== 'object') continue;
		const name = /** @type {{ name?: unknown }} */ (row).name;
		if (typeof name !== 'string' || !name.trim()) continue;
		keyed[name] = row;
	}

	const now = Date.now();
	const payload = {
		[META_KEY]: {
			lastSyncedAt: now,
			totalFromApi: totalFromApi ?? rows.length,
			pagesFetched,
		},
		...keyed,
	};

	const outPath = getCatalogPath();
	try {
		await Bun.write(outPath, `${JSON.stringify(payload, null, 2)}\n`);
	} catch (err) {
		const message =
			err && typeof err === 'object' && 'message' in err
				? String(/** @type {{ message: unknown }} */ (err).message)
				: 'Could not write catalog file.';
		return { ok: false, error: message };
	}

	await loadCatalogIntoMemory();
	const cityCount = catalogByCityName ? Object.keys(catalogByCityName).length : 0;

	return {
		ok: true,
		cityCount,
		pagesFetched,
		totalFromApi: totalFromApi ?? cityCount,
	};
}
