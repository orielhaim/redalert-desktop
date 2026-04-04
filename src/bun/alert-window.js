import { BrowserView, BrowserWindow, Screen, Updater } from 'electrobun/bun';

const DEV_SERVER_PORT = 5173;
const DEV_SERVER_ORIGIN = `http://localhost:${DEV_SERVER_PORT}`;
const PANEL_WIDTH = 384;
const MARGIN = 16;
const PANEL_MAX_HEIGHT = 720;

let alertWin = null;
let queue = [];
let domReady = false;

export const alertPanelRpc = BrowserView.defineRPC({
	maxRequestTime: 5000,
	handlers: {
		requests: {
			dismissAlert: ({ id }) => {
				queue = queue.filter((a) => a.id !== id);
				syncToWebview();
				resizeToContent();
				if (queue.length === 0 && alertWin) {
					alertWin.close();
				}
				return { ok: true };
			},
		},
		messages: {},
	},
});

function mapAlert(alert, source) {
	return {
		id: crypto.randomUUID(),
		source,
		alertType: typeof alert.type === 'string' ? alert.type : undefined,
		title: alert.title ?? '',
		cities: Array.isArray(alert.cities) ? alert.cities : [],
		instructions: alert.instructions ?? '',
		receivedAt: Date.now(),
	};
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

function contentHeightEstimate() {
	if (queue.length === 0) return 200;
	return Math.min(720, 120 + queue.length * 168);
}

function resizeToContent() {
	if (!alertWin) return;
	const { x, y, width, height } = computeFrame(contentHeightEstimate());
	alertWin.setFrame(x, y, width, height);
}

function syncToWebview() {
	if (!alertWin || !domReady) return;
	try {
		alertWin.webview.rpc.send.syncAlerts({ alerts: queue });
	} catch (err) {
		console.error('[alert-window] syncAlerts failed:', err);
	}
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
			queue = [];
		}
	});

	win.setAlwaysOnTop(true);
	alertWin = win;
	return win;
}

export async function handleSocketAlertDispatch(payload) {
	if (payload.kind === 'batch') {
		for (const a of payload.alerts) {
			queue.push(mapAlert(a, 'alert'));
		}
	} else if (payload.kind === 'missiles') {
		queue.push(mapAlert(payload.alert, 'missiles'));
	} else if (payload.kind === 'end') {
		queue.push(mapAlert(payload.alert, 'end'));
	}

	const win = await ensureWindow();
	resizeToContent();
	win.show();
	syncToWebview();
}
