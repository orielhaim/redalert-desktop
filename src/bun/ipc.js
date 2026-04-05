import { BrowserView } from 'electrobun/bun';
import { verifyKey, setApiKey, getApiKey } from './api.js';
import { catalogFileExists, getAllCityNames, getCatalogStatus, syncCatalog } from './cities-catalog.js';
import { refreshAfterPrefsChange } from './alert-window.js';
import { readPreferences, updateSection } from './preferences.js';
import { startSocket } from './socket.js';
import {
  getAlertSounds,
  importCustomAlertSound,
  removeCustomAlertSound,
  updateAudioPrefs,
} from './audio-sounds.js';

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
          return { ok: false, error: 'Key verified but could not be saved to keychain.' };
        }
        startSocket(key.trim());
        return { ok: true };
      },

      hasApiKey: async () => !!(await getApiKey()),

      getCatalogStatus: () => getCatalogStatus(),

      catalogFileExists: async () => ({ exists: await catalogFileExists() }),

      syncCatalog: async () => {
        const key = await getApiKey();
        if (!key) return { ok: false, error: 'Not signed in.' };
        return syncCatalog(key);
      },

      getCityNames: async () => ({ names: getAllCityNames() }),

      getPreferences: () => readPreferences(),

      getAlertSounds: () => getAlertSounds(),

      importCustomAlertSound: async (data) => {
        if (!data || typeof data !== 'object') return { ok: false, error: 'Invalid data.' };
        return importCustomAlertSound({ filePath: data.filePath, name: data.name });
      },

      removeCustomAlertSound: async (data) => {
        if (!data || typeof data !== 'object') return { ok: false, error: 'Invalid data.' };
        return removeCustomAlertSound({ id: data.id });
      },

      updateAudioPrefs: async (data) => {
        if (!data || typeof data !== 'object') return { ok: false, error: 'Invalid data.' };
        const result = await updateAudioPrefs({ slots: data.slots });
        if (result.ok) await refreshAfterPrefsChange();
        return result;
      },

      updateNotificationPrefs: async (data) => {
        if (!data || typeof data !== 'object') {
          return { ok: false, error: 'Invalid data.' };
        }
        await updateSection('notifications', {
          selectedCities: Array.isArray(data.selectedCities) ? data.selectedCities : [],
          countdownEnabled: data.countdownEnabled !== false,
        });
        await refreshAfterPrefsChange();
        return { ok: true };
      },
    },
    messages: {},
  },
});
