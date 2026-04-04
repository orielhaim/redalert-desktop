import ky from 'ky';

const SECRETS_SERVICE = 'com.redalert.desktop';
const SECRETS_KEY_NAME = 'api-key';

export const api = ky.create({
  prefixUrl: 'https://redalert.orielhaim.com/api',
  timeout: 12_000,
  retry: 0,
  hooks: {
    beforeRequest: [
      (request) => console.log(`[api] ${request.method} ${request.url}`),
    ],
    afterResponse: [
      (_req, _opts, res) => {
        console.log(`[api] ${res.status} ${res.url}`);
        return res;
      },
    ],
  },
});

export async function getApiKey() {
  try {
    return await Bun.secrets.get({
      service: SECRETS_SERVICE,
      name: SECRETS_KEY_NAME,
    });
  } catch {
    return null;
  }
}

export async function setApiKey(value) {
  await Bun.secrets.set({
    service: SECRETS_SERVICE,
    name: SECRETS_KEY_NAME,
    value,
  });
}

function handleApiError(err, label = 'request') {
  console.error(`[api] ${label} error:`, err.message);

  if (err && typeof err === 'object' && 'response' in err) {
    const { status } = err.response;
    if (status === 401 || status === 403) {
      return { ok: false, error: 'Invalid API key. Please double-check it.' };
    }
    return {
      ok: false,
      error: `Server returned an unexpected status: ${status}.`,
    };
  }

  return {
    ok: false,
    error: 'Could not reach the RedAlert server. Check your connection.',
  };
}

export async function verifyKey(key) {
  if (!key?.trim()) {
    return { ok: false, error: 'API key cannot be empty.' };
  }

  try {
    await api.get('active', {
      headers: { Authorization: `Bearer ${key.trim()}` },
    });
    return { ok: true };
  } catch (err) {
    return handleApiError(err, 'verifyKey');
  }
}
