import { io } from 'socket.io-client';

let socket = null;

let socketAlertHandler =
  null;

export function setSocketAlertHandler(
  handler,
) {
  socketAlertHandler = handler;
}

function emitAlertDispatch(dispatch) {
  const handler = socketAlertHandler;
  if (!handler) return;
  void Promise.resolve(handler(dispatch)).catch((err) => {
    console.error('[socket] alert handler error:', err);
  });
}

export function startSocket(apiKey) {
  if (socket?.connected) {
    console.log('[socket] Already connected, skipping.');
    return;
  }

  socket = io('https://redalert.orielhaim.com/test', {
    auth: { apiKey },
    reconnectionAttempts: Infinity,
    reconnectionDelay: 2_000,
  });

  socket.on('connect', () => {
    console.log('[socket] Connected to RedAlert.');
  });

  socket.on('disconnect', (reason) => {
    console.log(`[socket] Disconnected: ${reason}`);
  });

  socket.on('connect_error', (err) => {
    console.error('[socket] Connection error:', err.message);
  });

  socket.on('alert', (alerts) => {
    if (!Array.isArray(alerts)) return;
    for (const alert of alerts) {
      console.log(`[socket] 🚨 ${alert.type?.toUpperCase()} Alert!`);
      console.log(`  Title:        ${alert.title}`);
      console.log(`  Cities:       ${alert.cities?.join(', ')}`);
      console.log(`  Instructions: ${alert.instructions}`);
    }
    emitAlertDispatch({ kind: 'batch', alerts });
  });

  socket.on('missiles', (alert) => {
    console.log('[socket] 🚀 MISSILE Alert!');
    console.log(`  Title:        ${alert.title}`);
    console.log(`  Cities:       ${alert.cities?.join(', ')}`);
    console.log(`  Instructions: ${alert.instructions}`);
    emitAlertDispatch({ kind: 'missiles', alert });
  });

  socket.on('endAlert', (alert) => {
    console.log('[socket] ✅ END Alert');
    console.log(`  Title:        ${alert.title}`);
    console.log(`  Cities:       ${alert.cities?.join(', ')}`);
    console.log(`  Instructions: ${alert.instructions}`);
    emitAlertDispatch({ kind: 'end', alert });
  });
}

export function stopSocket() {
  socket?.disconnect();
  socket = null;
}
