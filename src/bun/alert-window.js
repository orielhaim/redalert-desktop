import { BrowserView, BrowserWindow, Screen, Updater } from 'electrobun/bun';
import { getCountdownForCityName } from './cities-catalog.js';
import {
	filterCitiesByPreferences,
	readPreferences,
} from './notification-preferences.js';

/** @type {{ selectedCities: string[]; countdownEnabled: boolean }} */
let lastPrefs = {
	selectedCities: [],
	countdownEnabled: true,
};

async function loadPrefs() {
	lastPrefs = await readPreferences();
}

export async function refreshAlertPanelAfterPrefsChange() {
	await loadPrefs();
	if (alertWin && domReady) {
		syncToWebview();
		resizeToContent();
	}
}

const DEV_SERVER_PORT = 5173;
const DEV_SERVER_ORIGIN = `http://localhost:${DEV_SERVER_PORT}`;
const PANEL_WIDTH = 384;
const MARGIN = 16;
const PANEL_MAX_HEIGHT = 720;
const ENDING_MS = 30_000;

let alertWin = null;
let domReady = false;
/** @type {ReturnType<typeof createInitialState>} */
let state = createInitialState();
/** @type {ReturnType<typeof setInterval> | null} */
let tickHandle = null;

function createInitialState() {
	return {
		newsFlash: { title: '', instructions: '', cities: /** @type {string[]} */ ([]) },
		/** @type {Record<string, { title: string; instructions: string; cities: Record<string, { remainingSeconds: number; expired: boolean }> }>} */
		byType: {},
		ending: {
			title: '',
			instructions: '',
			cities: /** @type {Array<{ name: string; removeAt: number }>} */ ([]),
		},
	};
}

function resetState() {
	state = createInitialState();
}

export const alertPanelRpc = BrowserView.defineRPC({
	maxRequestTime: 5000,
	handlers: {
		requests: {
			dismissAlert: () => {
				resetState();
				stopTicker();
				if (alertWin) {
					alertWin.close();
				}
				return { ok: true };
			},
		},
		messages: {},
	},
});

function normalizeCities(raw) {
	if (!Array.isArray(raw)) return [];
	const out = [];
	const seen = new Set();
	for (const c of raw) {
		if (typeof c !== 'string') continue;
		const t = c.trim();
		if (!t || seen.has(t)) continue;
		seen.add(t);
		out.push(t);
	}
	return out;
}

function normalizeTypeKey(type) {
	if (typeof type !== 'string' || !type.trim()) return 'unknown';
	return type.trim().toLowerCase();
}

function isNewsFlashType(typeKey) {
	return typeKey === 'newsflash';
}

function removeCityFromNewsFlash(city) {
	state.newsFlash.cities = state.newsFlash.cities.filter((c) => c !== city);
}

function removeCityFromAllNonEndingBuckets(city) {
	removeCityFromNewsFlash(city);
	for (const key of Object.keys(state.byType)) {
		const bucket = state.byType[key];
		if (bucket.cities[city]) {
			delete bucket.cities[city];
		}
		if (Object.keys(bucket.cities).length === 0) {
			delete state.byType[key];
		}
	}
}

function mergeNewsFlash(alert, cities) {
	if (cities.length === 0) return;
	for (const c of cities) {
		if (!state.newsFlash.cities.includes(c)) {
			state.newsFlash.cities.push(c);
		}
	}
	if (typeof alert.title === 'string' && alert.title.trim()) {
		state.newsFlash.title = alert.title;
	}
	if (typeof alert.instructions === 'string') {
		state.newsFlash.instructions = alert.instructions;
	}
}

function ensureTypeBucket(typeKey, alert) {
	if (!state.byType[typeKey]) {
		state.byType[typeKey] = {
			title: '',
			instructions: '',
			cities: {},
		};
	}
	const b = state.byType[typeKey];
	if (typeof alert.title === 'string' && alert.title.trim()) {
		b.title = alert.title;
	}
	if (typeof alert.instructions === 'string') {
		b.instructions = alert.instructions;
	}
	return b;
}

function addCityToType(typeKey, alert, cityName) {
	const bucket = ensureTypeBucket(typeKey, alert);
	if (!lastPrefs.countdownEnabled) {
		bucket.cities[cityName] = {
			remainingSeconds: 0,
			expired: false,
		};
		return;
	}
	const raw = getCountdownForCityName(cityName);
	const initial = typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 0;
	bucket.cities[cityName] = {
		remainingSeconds: initial,
		expired: initial <= 0,
	};
}

function applyNonNewsFlashAlert(typeKey, alert, cities) {
	for (const c of cities) {
		removeCityFromNewsFlash(c);
		if (state.byType[typeKey]?.cities[c]) {
			delete state.byType[typeKey].cities[c];
		}
		addCityToType(typeKey, alert, c);
	}
}

/**
 * @param {Record<string, unknown>} alert
 */
function applyIncomingAlert(alert) {
	const typeKey = normalizeTypeKey(
		typeof alert.type === 'string' ? alert.type : '',
	);
	const cities = filterCitiesByPreferences(
		normalizeCities(alert.cities),
		lastPrefs,
	);

	if (isNewsFlashType(typeKey)) {
		mergeNewsFlash(alert, cities);
		return;
	}

	applyNonNewsFlashAlert(typeKey, alert, cities);
}

/**
 * @param {Record<string, unknown>} alert
 */
function applyEndAlert(alert) {
	const cities = filterCitiesByPreferences(
		normalizeCities(alert.cities),
		lastPrefs,
	);
	const removeAt = Date.now() + ENDING_MS;
	if (typeof alert.title === 'string') {
		state.ending.title = alert.title;
	}
	if (typeof alert.instructions === 'string') {
		state.ending.instructions = alert.instructions;
	}

	for (const c of cities) {
		removeCityFromAllNonEndingBuckets(c);
		state.ending.cities = state.ending.cities.filter((x) => x.name !== c);
		state.ending.cities.push({ name: c, removeAt });
	}
}

function hasActiveContent() {
	if (state.newsFlash.cities.length > 0) return true;
	for (const k of Object.keys(state.byType)) {
		if (Object.keys(state.byType[k].cities).length > 0) return true;
	}
	if (state.ending.cities.length > 0) return true;
	return false;
}

function tick() {
	const now = Date.now();
	if (lastPrefs.countdownEnabled) {
		for (const typeKey of Object.keys(state.byType)) {
			const bucket = state.byType[typeKey];
			for (const cityName of Object.keys(bucket.cities)) {
				const st = bucket.cities[cityName];
				if (!st.expired && st.remainingSeconds > 0) {
					st.remainingSeconds -= 1;
					if (st.remainingSeconds <= 0) {
						st.remainingSeconds = 0;
						st.expired = true;
					}
				}
			}
		}
	}
	state.ending.cities = state.ending.cities.filter((c) => now < c.removeAt);
}

function buildSnapshot() {
	const newsFlash =
		state.newsFlash.cities.length > 0
			? {
					title: state.newsFlash.title,
					instructions: state.newsFlash.instructions,
					cities: [...state.newsFlash.cities],
				}
			: null;

	const alerts = Object.entries(state.byType)
		.filter(([, v]) => Object.keys(v.cities).length > 0)
		.map(([typeKey, v]) => ({
			type: typeKey,
			title: v.title,
			instructions: v.instructions,
			cities: Object.entries(v.cities).map(([name, st]) => ({
				name,
				remainingSeconds: st.remainingSeconds,
				expired: st.expired,
			})),
		}));

	const ending =
		state.ending.cities.length > 0
			? {
					title: state.ending.title,
					instructions: state.ending.instructions,
					cities: state.ending.cities.map((c) => ({
						name: c.name,
						removeAt: c.removeAt,
					})),
				}
			: null;

	return {
		newsFlash,
		alerts,
		ending,
		countdownEnabled: lastPrefs.countdownEnabled,
	};
}

function contentHeightEstimate() {
	const snap = buildSnapshot();
	let rows = 0;
	if (snap.newsFlash) rows += 2 + snap.newsFlash.cities.length;
	for (const a of snap.alerts) {
		rows += 2 + a.cities.length;
	}
	if (snap.ending) rows += 2 + snap.ending.cities.length;
	if (rows === 0) return 160;
	return Math.min(720, 140 + rows * 36);
}

async function getAlertPanelUrl() {
	const channel = await Updater.localInfo.channel();
	if (channel === 'dev') {
		try {
			await fetch(`${DEV_SERVER_ORIGIN}/alertpanel.html`, { method: 'HEAD' });
			return `${DEV_SERVER_ORIGIN}/alertpanel.html`;
		} catch {
			// fall through to bundled view
		}
	}
	return 'views://mainview/alertpanel.html';
}

function computeFrame(height) {
	const primary = Screen.getPrimaryDisplay();
	const { workArea } = primary;
	const maxH = Math.min(
		PANEL_MAX_HEIGHT,
		Math.max(180, workArea.height - MARGIN * 2),
	);
	const h = Math.min(Math.max(height, 160), maxH);
	const x = workArea.x + workArea.width - PANEL_WIDTH - MARGIN;
	const y = workArea.y + MARGIN;
	return { x, y, width: PANEL_WIDTH, height: h };
}

function resizeToContent() {
	if (!alertWin) return;
	const { x, y, width, height } = computeFrame(contentHeightEstimate());
	alertWin.setFrame(x, y, width, height);
}

function syncToWebview() {
	if (!alertWin || !domReady) return;
	try {
		alertWin.webview.rpc.send.syncAlertState({ state: buildSnapshot() });
	} catch (err) {
		console.error('[alert-window] syncAlertState failed:', err);
	}
}

function stopTicker() {
	if (tickHandle) {
		clearInterval(tickHandle);
		tickHandle = null;
	}
}

function ensureTicker() {
	if (tickHandle) return;
	tickHandle = setInterval(() => {
		tick();
		if (!hasActiveContent()) {
			stopTicker();
			if (alertWin) {
				alertWin.close();
			}
			return;
		}
		syncToWebview();
		resizeToContent();
	}, 1000);
}

async function ensureWindow() {
	if (alertWin) {
		return alertWin;
	}

	const url = await getAlertPanelUrl();
	const frame = computeFrame(contentHeightEstimate());

	const win = new BrowserWindow({
		title: 'RedAlert',
		url,
		frame,
		titleBarStyle: 'hidden',
		transparent: true,
		rpc: alertPanelRpc,
	});

	domReady = false;

	win.webview.on('dom-ready', () => {
		domReady = true;
		syncToWebview();
	});

	win.on('close', (e) => {
		if (e.data.id === win.id) {
			alertWin = null;
			domReady = false;
			stopTicker();
			resetState();
		}
	});

	win.setAlwaysOnTop(true);
	alertWin = win;
	return win;
}

async function presentOrClose() {
	if (!hasActiveContent()) {
		stopTicker();
		if (alertWin) {
			alertWin.close();
		}
		return;
	}

	ensureTicker();
	const win = await ensureWindow();
	resizeToContent();
	win.show();
	syncToWebview();
}

/**
 * @param {{ kind: 'batch'; alerts: unknown[] } | { kind: 'missiles'; alert: object } | { kind: 'end'; alert: object }} payload
 */
export async function handleSocketAlertDispatch(payload) {
	await loadPrefs();
	if (payload.kind === 'batch') {
		for (const a of payload.alerts) {
			if (a && typeof a === 'object') {
				applyIncomingAlert(/** @type {Record<string, unknown>} */ (a));
			}
		}
	} else if (payload.kind === 'missiles') {
		const alert = /** @type {Record<string, unknown>} */ ({
			...payload.alert,
			type: 'missiles',
		});
		applyIncomingAlert(alert);
	} else if (payload.kind === 'end') {
		if (payload.alert && typeof payload.alert === 'object') {
			applyEndAlert(/** @type {Record<string, unknown>} */ (payload.alert));
		}
	}

	await presentOrClose();
}
