import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import he from '@/locales/he.json';
import en from '@/locales/en.json';

const SUPPORTED_LANGUAGES = ['en', 'he'];
const STORAGE_KEY = 'redalert-language';
const FALLBACK_LANGUAGE = 'en';

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      he: { translation: he },
      en: { translation: en },
    },
    supportedLngs: SUPPORTED_LANGUAGES,
    fallbackLng: FALLBACK_LANGUAGE,
    interpolation: {
      escapeValue: false,
    },

    detection: {
      order: ['localStorage', 'navigator', 'htmlTag'],

      caches: ['localStorage'],

      lookupLocalStorage: STORAGE_KEY,

      convertDetectedLanguage: (lng) => lng.split('-')[0],
    },
  });

function applyDocumentAttributes(lng) {
  const doc = document.documentElement;
  doc.lang = lng;
  doc.dir = lng === 'he' ? 'rtl' : 'ltr';
}

applyDocumentAttributes(i18n.language);
i18n.on('languageChanged', applyDocumentAttributes);

export { SUPPORTED_LANGUAGES, STORAGE_KEY };
export default i18n;
