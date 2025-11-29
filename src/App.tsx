import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import './App.css'
import Header from './components/Header'
import PayloadGenerated from './components/PayloadGenerated'
import CreateMessage from './components/CreateMessage'
import Decrypting from './components/Decrypting'
import LanguageSwitcher from './components/LanguageSwitcher'

function App() {
  const { t } = useTranslation()
  const [encryptedPayload, setEncryptedPayload] = useState<string>('')
  const [unlockDate, setUnlockDate] = useState<string>('')
  const [showPayloadPage, setShowPayloadPage] = useState(false)
  const [showDecryptingView, setShowDecryptingView] = useState(false)

  useEffect(() => {
    // Redirect to root if path is not "/"
    if (window.location.pathname !== '/') {
      window.location.href = '/' + window.location.hash
      return
    }

    const handleHashChange = () => {
      const isDecrypting = window.location.hash.startsWith('#e:')
      setShowDecryptingView(isDecrypting)
      
      // Update page title based on view
      document.title = isDecrypting 
        ? t('app.titleUnlock')
        : t('app.titleCreate')
    }

    // Check initial hash
    handleHashChange()

    // Listen for hash changes
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [t])

  const handleEncrypt = (payload: string, date: string) => {
    setEncryptedPayload(payload)
    setUnlockDate(date)
    setShowPayloadPage(true)
  }

  const handleBackToCreate = () => {
    setShowPayloadPage(false)
    setEncryptedPayload('')
    setUnlockDate('')
  }

  // Show decrypting view when hash is #e:
  if (showDecryptingView) {
    return (
      <>
        <LanguageSwitcher />
        <Decrypting />
      </>
    )
  }

  // Show payload page if encryption is complete
  if (showPayloadPage) {
    return (
      <>
        <LanguageSwitcher />
        <PayloadGenerated 
          encryptedPayload={encryptedPayload}
          unlockDate={unlockDate}
          onBack={handleBackToCreate}
        />
      </>
    )
  }

  return (
    <div className="min-h-screen bg-[var(--color-vault-bg)] text-[var(--color-vault-text-main)] flex justify-center items-center p-5">
      <LanguageSwitcher />
      <div className="w-full max-w-[600px] flex flex-col gap-8">
        
        {/* Header */}
        <Header />
        
        <CreateMessage onEncrypt={handleEncrypt} />

      </div>
    </div>
  )
}

export default App
