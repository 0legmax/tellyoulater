import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import HttpBackend from 'i18next-http-backend'

const LANGUAGE_STORAGE_KEY = 'tellyoulater-language'
export const SUPPORTED_LANGUAGES = ['en', 'es', 'zh', 'fr', 'de', 'pt', 'ru', 'ja', 'ko', 'hi', 'id', 'ar', 'it'] as const

// RTL languages
const RTL_LANGUAGES = ['ar']

// Helper to check if language is RTL
export const isRTL = (language: string): boolean => {
  return RTL_LANGUAGES.includes(language)
}

// Detect browser language
const getBrowserLanguage = (): string => {
  const browserLang = navigator.language.split('-')[0] // Get 'es' from 'es-ES'
  return SUPPORTED_LANGUAGES.includes(browserLang as any) ? browserLang : 'en'
}

// Get initial language from localStorage or browser detection
const getInitialLanguage = (): string => {
  const savedLanguage = localStorage.getItem(LANGUAGE_STORAGE_KEY)
  if (savedLanguage && SUPPORTED_LANGUAGES.includes(savedLanguage as any)) {
    return savedLanguage
  }
  return getBrowserLanguage()
}

i18n
  .use(HttpBackend)
  .use(initReactI18next)
  .init({
    lng: getInitialLanguage(), // use saved or autodetect language
    fallbackLng: 'en',
    supportedLngs: SUPPORTED_LANGUAGES,
    backend: {
      loadPath: '/locales/{{lng}}.json',
    },
    interpolation: {
      escapeValue: false // React already escapes values
    }
  })

// Save language preference and update HTML attributes when it changes
i18n.on('languageChanged', (lng) => {
  localStorage.setItem(LANGUAGE_STORAGE_KEY, lng)
  document.documentElement.setAttribute('dir', isRTL(lng) ? 'rtl' : 'ltr')
  document.documentElement.setAttribute('lang', lng)
})

// Set initial dir and lang on load
const initialLang = i18n.language
document.documentElement.setAttribute('dir', isRTL(initialLang) ? 'rtl' : 'ltr')
document.documentElement.setAttribute('lang', initialLang)

export default i18n
