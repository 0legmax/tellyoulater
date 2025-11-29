import { useTranslation } from 'react-i18next'
import { SUPPORTED_LANGUAGES } from '../i18n/config'

export default function LanguageSwitcher() {
  const { i18n } = useTranslation()
  
  const browserLanguage = navigator.language.split('-')[0]
  const detectedLanguage = SUPPORTED_LANGUAGES.includes(browserLanguage as any) ? browserLanguage : 'en'
  
  const currentLang = i18n.language
  const isEnglish = currentLang === 'en'
  const targetLang = isEnglish ? detectedLanguage : 'en'
  
  // Don't show switcher if browser language is English
  if (detectedLanguage === 'en') {
    return null
  }
  
  const handleToggle = () => {
    i18n.changeLanguage(targetLang)
  }
  
  const getLanguageLabel = (lang: string) => {
    const labels: { [key: string]: string } = {
      'en': 'English',
      'es': 'Español',
      'zh': '中文',
      'fr': 'Français',
      'de': 'Deutsch',
      'pt': 'Português',
      'ar': 'العربية',
      'hi': 'हिन्दी',
      'id': 'Bahasa Indonesia',
      'it': 'Italiano',
      'ja': '日本語',
      'ko': '한국어',
      'ru': 'Русский'
    }
    return labels[lang] || lang.toUpperCase()
  }
  
  return (
    <button
      onClick={handleToggle}
      className="absolute top-3 end-4 px-2 py-1 text-xs
                 bg-white/5 hover:bg-white/10 
                 backdrop-blur-sm
                 transition-all duration-200
                 text-white/40 hover:text-white/70
                 rounded
                 flex items-center gap-1.5"
      aria-label="Switch language"
      title={`Switch to ${getLanguageLabel(targetLang)}`}
    >
      <span className="text-sm leading-none opacity-70">🌐</span>
      <span className="leading-none">{getLanguageLabel(targetLang)}</span>
    </button>
  )
}
