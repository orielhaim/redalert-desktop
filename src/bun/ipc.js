import { BrowserView } from 'electrobun/bun';
import { verifyKey, setApiKey, getApiKey } from './api';
import { startSocket } from './socket';

export const rpc = BrowserView.defineRPC({
  maxRequestTime: 15_000,
  handlers: {
    requests: {
      verifyAndSaveApiKey: async ({ key }) => {
        const result = await verifyKey(key);
        if (!result.ok) return result;

        try {
          await setApiKey(key.trim());
        } catch {
          return {
            ok: false,
            error:
              'Key verified but could not be saved to the system keychain.',
          };
        }

        startSocket(key.trim());
        return { ok: true };
      },

      hasApiKey: async () => {
        return !!(await getApiKey());
      },
    },
    messages: {},
  },
});
