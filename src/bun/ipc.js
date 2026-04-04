import { BrowserView } from 'electrobun/bun';
import { verifyKey, setApiKey, getApiKey } from './api';
import {
  catalogFileExists,
  getAllCityNames,
  getCitiesCatalogStatus,
  syncCitiesCatalog,
} from './cities-catalog.js';
import { refreshAlertPanelAfterPrefsChange } from './alert-window.js';
import {
  readPreferences,
  writePreferences,
} from './notification-preferences.js';
import { startSocket } from './socket';

export const rpc = BrowserView.defineRPC({
  maxRequestTime: 300_000,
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

      getCitiesCatalogStatus: async () => {
        return getCitiesCatalogStatus();
      },

      catalogFileExists: async () => {
        return { exists: await catalogFileExists() };
      },

      syncCitiesCatalog: async () => {
        const key = await getApiKey();
        if (!key) {
          return { ok: false, error: 'Not signed in.' };
        }
        return syncCitiesCatalog(key);
      },

      getCityPickerNames: async () => {
        return { names: getAllCityNames() };
      },

      getNotificationPreferences: async () => {
        return readPreferences();
      },

      setNotificationPreferences: async (prefs) => {
        if (!prefs || typeof prefs !== 'object') {
          return { ok: false, error: 'Invalid preferences.' };
        }
        await writePreferences({
          selectedCities: Array.isArray(prefs.selectedCities)
            ? prefs.selectedCities
            : [],
          countdownEnabled: prefs.countdownEnabled !== false,
        });
        await refreshAlertPanelAfterPrefsChange();
        return { ok: true };
      },
    },
    messages: {},
  },
});
