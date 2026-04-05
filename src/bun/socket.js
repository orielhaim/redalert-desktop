import { io } from 'socket.io-client';

let socket = null;
let alertHandler = null;

export function setAlertHandler(handler) {
  alertHandler = handler;
}

function dispatch(payload) {
  if (!alertHandler) return;
  Promise.resolve(alertHandler(payload)).catch((err) => {
    console.error('[socket] Handler error:', err);
  });
}

export function startSocket(apiKey) {
  if (socket?.connected) {
    console.log('[socket] Already connected.');
    return;
  }

  socket = io('https://redalert.orielhaim.com', {
    auth: { apiKey },
    reconnectionAttempts: Infinity,
    reconnectionDelay: 2_000,
  });

  socket.on('connect', () => console.log('[socket] Connected.'));
  socket.on('disconnect', (reason) => console.log(`[socket] Disconnected: ${reason}`));
  socket.on('connect_error', (err) => console.error('[socket] Error:', err.message));

  socket.on('alert', (alerts) => {
    if (!Array.isArray(alerts)) return;
    for (const a of alerts) {
      console.log(`[socket] Alert: ${a.type?.toUpperCase()} - ${a.cities?.join(', ')}`);
    }
    dispatch({ kind: 'batch', alerts });
  });

  socket.on('missiles', (alert) => {
    console.log(`[socket] Missiles - ${alert.cities?.join(', ')}`);
    dispatch({ kind: 'missiles', alert });
  });

  socket.on('endAlert', (alert) => {
    console.log(`[socket] End - ${alert.cities?.join(', ')}`);
    dispatch({ kind: 'end', alert });
  });
}

export function stopSocket() {
  socket?.disconnect();
  socket = null;
}

setTimeout(() => {
  dispatch({ kind: 'missiles', alert: { cities: ['אילת'], title: 'Test', instructions: 'Test' } });
}, 5000);