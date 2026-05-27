import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { decryptMessage, CONTENT_TYPE_IMAGE } from '../utils/encryption'
import { TooEarlyError } from '../utils/timelockDecrypt'
import VaultLocked from './VaultLocked'
import { Buffer } from 'buffer'

interface DecryptingProps {
  unlockDate?: string
}

const Decrypting = ({ unlockDate }: DecryptingProps) => {
  const { t } = useTranslation()
  const [decryptedMessage, setDecryptedMessage] = useState<string | null>(null)
  const [decryptedImageUrl, setDecryptedImageUrl] = useState<string | null>(null)
  const [encryptedHex, setEncryptedHex] = useState<string>('')
  const [error, setError] = useState<string | null>(null)
  const [tooEarly, setTooEarly] = useState<Date | null>(null)
  const [isTransitioning, setIsTransitioning] = useState(false)
  const [showUnlocked, setShowUnlocked] = useState(false)
  const [isRevealed, setIsRevealed] = useState(false)
  const [copySuccess, setCopySuccess] = useState(false)
  const [progressSteps, setProgressSteps] = useState<Array<{ text: string; completed: boolean }>>([
    { text: t('decrypting.initializing'), completed: false }
  ])

  const attemptDecryption = async (isMounted: () => boolean) => {
    try {
      // Extract encrypted payload from URL hash
      const hash = window.location.hash
      if (!hash.startsWith('#e:')) {
        throw new Error(t('decrypting.invalidUrl'))
      }

      const encryptedPayload = decodeURIComponent(hash.substring('#e:'.length))

      // Convert encrypted payload to hex for display
      try {
        const hexData = Buffer.from(encryptedPayload, 'base64').toString('hex').toUpperCase()
        setEncryptedHex(hexData)
      } catch {
        setEncryptedHex('ENCRYPTED DATA')
      }

      const decryptedBuffer = await decryptMessage(encryptedPayload, (step) => {
        if (!isMounted()) return

        setProgressSteps(prev => {
          // Mark the current (last) step as completed
          const updated = prev.map((s, i) =>
            i === prev.length - 1 ? { ...s, completed: true } : s
          )
          // Add new step
          return [...updated, { text: step, completed: false }]
        })
      })

      if (!isMounted()) return

      // First byte is content type prefix
      const contentType = decryptedBuffer[0]
      const payload = decryptedBuffer.slice(1)

      if (contentType === CONTENT_TYPE_IMAGE) {
        // Image: create a blob URL from the JPEG bytes
        const blob = new Blob([payload], { type: 'image/jpeg' })
        const url = URL.createObjectURL(blob)
        setDecryptedImageUrl(url)
        setDecryptedMessage('[image]')
      } else {
        // Text (default, including legacy messages without prefix)
        setDecryptedMessage(Buffer.from(payload).toString('utf-8'))
      }

      // Trigger transition state
      setIsTransitioning(true)

      // Wait for transition animation before showing unlocked view
      setTimeout(() => {
        if (!isMounted()) return
        setShowUnlocked(true)
      }, 700)
    } catch (err) {
      if (!isMounted()) return

      if (err instanceof TooEarlyError) {
        setTooEarly(err.unlockDate)
      } else {
        console.error('Decryption failed:', err)
        setError(err instanceof Error ? err.message : 'Decryption failed')
      }
    }
  }

  useEffect(() => {
    let mounted = true

    attemptDecryption(() => mounted)

    return () => {
      mounted = false
    }
  }, [])

  const handleReveal = () => {
    setIsRevealed(true)
  }

  const handleCopy = async () => {
    if (decryptedImageUrl) {
      // For images, copy the image to clipboard if supported
      try {
        const response = await fetch(decryptedImageUrl)
        const blob = await response.blob()
        await navigator.clipboard.write([
          new ClipboardItem({ [blob.type]: blob })
        ])
        setCopySuccess(true)
        setTimeout(() => setCopySuccess(false), 2000)
      } catch {
        // Fallback: download the image
        const a = document.createElement('a')
        a.href = decryptedImageUrl
        a.download = 'decrypted-image.jpg'
        a.click()
        setCopySuccess(true)
        setTimeout(() => setCopySuccess(false), 2000)
      }
      return
    }
    if (!decryptedMessage) return
    try {
      await navigator.clipboard.writeText(decryptedMessage)
      setCopySuccess(true)
      setTimeout(() => setCopySuccess(false), 2000)
    } catch (err) {
      console.error('Failed to copy:', err)
    }
  }

  const handleRetryDecrypt = async () => {
    // Reset state and retry decryption
    setTooEarly(null)
    setError(null)
    setDecryptedMessage(null)
    setDecryptedImageUrl(null)
    setIsTransitioning(false)
    setShowUnlocked(false)
    setIsRevealed(false)
    setProgressSteps([{ text: 'Initializing...', completed: false }])
    
    await attemptDecryption(() => true)
  }

  // If there's an error, show error state (could be enhanced)
  if (error) {
    return (
      <div className="min-h-screen bg-[var(--color-vault-bg)] text-[var(--color-vault-text-main)] flex justify-center items-center p-5">
        <div className="relative w-full max-w-[480px] bg-[var(--color-vault-surface)] rounded-3xl p-10 text-center border border-[var(--color-vault-border)] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)]">
          <div className="w-20 h-20 rounded-full bg-red-500/15 text-red-500 flex items-center justify-center text-3xl mx-auto mb-6 border border-red-500/30">
            <i className="fas fa-exclamation-triangle"></i>
          </div>
          <h1 className="text-3xl font-semibold mb-4 tracking-tight">{t('decrypting.decryptionFailed')}</h1>
          <p className="text-sm text-[var(--color-vault-text-muted)]">{error}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[var(--color-vault-bg)] text-[var(--color-vault-text-main)] flex flex-col justify-start items-center pt-6 px-5">
      <div className={`relative w-full max-w-[480px] bg-[var(--color-vault-surface)] rounded-3xl p-4 sm:p-8 pt-8 text-center border border-[var(--color-vault-border)] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] overflow-hidden transition-all duration-700 mt-5`}>
        {/* Animated top border - amber for locked, blue for decrypting, emerald for unlocked */}
        <div className={`absolute top-0 left-0 right-0 h-1.5 transition-all duration-700 ${tooEarly
            ? 'bg-amber-500 shadow-[0_0_15px_rgb(245,158,11)]'
            : isTransitioning
              ? 'bg-emerald-500 shadow-[0_0_20px_rgb(16,185,129)]'
              : 'bg-blue-500 shadow-[0_0_15px_rgb(59,130,246)] animate-pulse'
          }`}></div>

        {/* Animated lock icon - amber lock for sealed, fingerprint with scanning for decrypting, lock-open for unlocked */}
        <div className={`rounded-full flex items-center justify-center mx-auto transition-all duration-700 relative overflow-hidden ${tooEarly
            ? 'w-[70px] h-[70px] mb-5 bg-amber-500/15 text-amber-500 border border-amber-500/30 animate-vault-pulse text-3xl'
            : isTransitioning
              ? 'w-[70px] h-[70px] mb-5 bg-[rgba(16,185,129,0.15)] text-emerald-500 border border-[rgba(16,185,129,0.3)] shadow-[0_0_15px_rgba(16,185,129,0.15)] text-3xl'
              : 'w-[70px] h-[70px] mb-5 bg-blue-500/15 text-blue-500 border border-blue-500/30 text-4xl'
          }`}>
          <i className={tooEarly ? "fas fa-lock" : isTransitioning ? "fas fa-lock-open" : "fas fa-fingerprint"}></i>
          {/* Scanning line effect for fingerprint */}
          {!tooEarly && !isTransitioning && (
            <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-transparent via-blue-400 to-transparent shadow-[0_0_8px_rgba(59,130,246,0.8)] animate-scan-down" style={{ filter: 'blur(1px)' }}></div>
          )}
        </div>

        <h1 className={`text-3xl font-semibold tracking-tight transition-all duration-700 m-0 ${tooEarly ? 'mb-2.5' : 'mb-1'}`}>
          {tooEarly ? t('decrypting.vaultSealed') : isTransitioning ? t('decrypting.accessGranted') : t('decrypting.decrypting')}
        </h1>

        {/* VaultLocked content - only shown when too early */}
        {tooEarly && (
          <VaultLocked unlockDate={tooEarly} onRetryDecrypt={handleRetryDecrypt} />
        )}

        {/* Progress/Success message - only shown when NOT too early */}
        {!tooEarly && (
          <>
            <div className="mb-2 flex flex-col items-center gap-3 pt-2">
              {isTransitioning ? (
                <>
                  {/* Success message */}
                  <div className="text-sm text-emerald-500 animate-fade-in flex items-center gap-2">
                    <i className="fas fa-check-circle"></i>
                    <span>{t('decrypting.decryptionSuccessful')}</span>
                  </div>
                  {/* Empty space for progress bar to maintain height */}
                  <div className="w-full max-w-[300px] h-2"></div>
                </>
              ) : (
                <>
                  {/* Progress bar */}
                  <div className="w-full max-w-[300px] h-2 bg-[var(--color-vault-surface)] rounded-full overflow-hidden border border-[var(--color-vault-border)]">
                    <div 
                      className="h-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all duration-500 ease-out shadow-[0_0_10px_rgba(59,130,246,0.5)]"
                      style={{ width: `${(progressSteps.length / 6) * 100}%` }}
                    ></div>
                  </div>
                  {/* Step text */}
                  <div className="text-sm text-blue-400 animate-fade-in">
                    {progressSteps.length > 0 ? progressSteps[progressSteps.length - 1].text : t('decrypting.initializing')}
                  </div>
                </>
              )}
            </div>

            {/* Encrypted/Decrypted content box - only shown when NOT too early */}
            <div className="relative text-start">
              {/* The Content Box Container with Copy Button */}
              <div className="bg-[#0B1120] border border-[var(--color-vault-border)] rounded-xl p-4 transition-all duration-700 flex flex-col gap-2.5">
                {/* The Content Area */}
                {showUnlocked && decryptedImageUrl ? (
                  // Image content
                  <div
                    className={`
                      h-[200px] overflow-hidden flex items-center justify-center
                      transition-all duration-700
                      ${isRevealed ? 'blur-none' : 'blur-[20px]'}
                    `}
                  >
                    <img
                      src={decryptedImageUrl}
                      alt="Decrypted"
                      className="max-h-full max-w-full rounded-lg object-contain"
                      draggable={isRevealed}
                    />
                  </div>
                ) : (
                  // Text content (or encrypted hex)
                  <div
                    className={`
                    text-slate-200 font-mono text-base leading-relaxed 
                    h-[200px] overflow-y-auto whitespace-pre-wrap break-all
                    transition-all duration-700
                    scrollbar-custom
                    ${showUnlocked && decryptedMessage
                        ? (isRevealed ? 'blur-none select-text' : 'blur-[5px] select-none')
                        : 'blur-[5px] select-none text-xs text-slate-500'
                      }
                  `}
                  >
                    {showUnlocked && decryptedMessage ? decryptedMessage : encryptedHex}
                  </div>
                )}

                {/* Copy/Download Button inside the box - always reserve space */}
                <div className="min-h-[34px] flex justify-end">
                  {showUnlocked && decryptedMessage && isRevealed && (
                    <button
                      onClick={handleCopy}
                      className="bg-[var(--color-vault-primary)]/10 text-[var(--color-vault-primary)] border border-[var(--color-vault-primary)] px-4 py-2 rounded-md text-xs font-semibold transition-all hover:bg-[var(--color-vault-primary)] hover:text-white animate-fade-in"
                    >
                      <i className={`${copySuccess ? 'fas fa-check' : decryptedImageUrl ? 'fas fa-download' : 'far fa-copy'} me-1.5`}></i>
                      {copySuccess ? t('decrypting.copied') : decryptedImageUrl ? t('decrypting.saveImage') : t('decrypting.copyText')}
                    </button>
                  )}
                </div>
              </div>

              {/* Reveal Button Overlay - only shown after decryption */}
              {showUnlocked && decryptedMessage && !isRevealed && (
                <button
                  onClick={handleReveal}
                  className="liquid-glass-button liquid-glass-button-animated absolute top-[50%] left-[50%] px-6 sm:px-6 py-3.5 font-bold rounded-2xl cursor-pointer z-10 flex items-center gap-2.5 text-sm whitespace-nowrap"
                >
                  <i className="far fa-eye"></i> {decryptedImageUrl ? t('decrypting.revealImage') : t('decrypting.revealMessage')}
                </button>
              )}
            </div>

            {unlockDate && !showUnlocked && (
              <div className="mt-8 pt-6 border-t border-white/5 text-xs text-slate-600">
                {t('decrypting.target')}: {new Date(unlockDate).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                })}
              </div>
            )}
          </>
        )}

      </div>

      {/* Unobtrusive link to main page - only show after decryption completes or if locked */}
      {(showUnlocked || tooEarly) && (
        <div className="mt-6 mb-3 text-center animate-fade-in">
          <a
            href="/"
            className="text-xs text-slate-600 hover:text-slate-400 transition-colors duration-200 inline-flex items-center gap-1.5"
          >
            <i className="fas fa-pen text-[0.7rem]"></i>
            <span>{t('decrypting.createYourOwn')}</span>
          </a>
        </div>
      )}

      <style>{`
        .liquid-glass-button {
          background: rgba(255, 255, 255, 0.1);
          backdrop-filter: blur(20px) saturate(180%);
          -webkit-backdrop-filter: blur(20px) saturate(180%);
          border: 1px solid rgba(255, 255, 255, 0.2);
          box-shadow: 
            0 8px 32px 0 rgba(31, 38, 135, 0.37),
            inset 0 1px 1px 0 rgba(255, 255, 255, 0.3),
            0 0 0 1px rgba(255, 255, 255, 0.05);
          color: rgba(255, 255, 255, 0.95);
          overflow: hidden;
          transition: all 0.3s ease;
          transform: translate(-50%, -50%);
        }
        
        .liquid-glass-button::before {
          content: '';
          position: absolute;
          top: 0;
          left: -100%;
          width: 100%;
          height: 100%;
          background: linear-gradient(
            90deg,
            transparent,
            rgba(255, 255, 255, 0.2),
            transparent
          );
          transition: left 0.5s;
        }
        
        .liquid-glass-button-animated::before {
          animation: running-light-once 0.8s ease-out;
        }
        
        @keyframes running-light-once {
          0% {
            left: -100%;
          }
          100% {
            left: 100%;
          }
        }
        
        .liquid-glass-button:hover {
          background: rgba(255, 255, 255, 0.15);
          border-color: rgba(255, 255, 255, 0.3);
          transform: translate(-50%, calc(-50% - 8px)) scale(1.05);
          box-shadow: 
            0 12px 40px 0 rgba(31, 38, 135, 0.5),
            inset 0 1px 2px 0 rgba(255, 255, 255, 0.4),
            0 0 0 1px rgba(255, 255, 255, 0.1);
        }
        
        .liquid-glass-button:hover::before {
          left: 100%;
        }
        
        .liquid-glass-button:active {
          transform: translate(-50%, calc(-50% - 4px)) scale(0.98);
          box-shadow: 
            0 6px 20px 0 rgba(31, 38, 135, 0.3),
            inset 0 1px 1px 0 rgba(255, 255, 255, 0.2);
        }
        
        .scrollbar-custom {
          scrollbar-width: thin;
          scrollbar-color: rgba(148, 163, 184, 0.3) transparent;
        }
        
        .scrollbar-custom::-webkit-scrollbar {
          width: 8px;
        }
        
        .scrollbar-custom::-webkit-scrollbar-track {
          background: transparent;
          margin: 8px 0;
        }
        
        .scrollbar-custom::-webkit-scrollbar-thumb {
          background-color: rgba(148, 163, 184, 0.3);
          border-radius: 4px;
          border: 2px solid transparent;
          background-clip: padding-box;
        }
        
        .scrollbar-custom::-webkit-scrollbar-thumb:hover {
          background-color: rgba(148, 163, 184, 0.5);
        }
        
        @keyframes scan-down {
          0% {
            top: 0;
            opacity: 0;
          }
          10% {
            opacity: 1;
          }
          90% {
            opacity: 1;
          }
          100% {
            top: 100%;
            opacity: 0;
          }
        }
        
        .animate-scan-down {
          animation: scan-down 2s ease-in-out infinite;
        }
        
        @keyframes bounce-delayed {
          0%, 80%, 100% { 
            transform: translateY(0);
            opacity: 0.5;
          }
          40% { 
            transform: translateY(-10px);
            opacity: 1;
          }
        }
        
        .animate-bounce-delay-0 {
          animation: bounce-delayed 1.4s infinite;
          animation-delay: 0s;
        }
        
        .animate-bounce-delay-1 {
          animation: bounce-delayed 1.4s infinite;
          animation-delay: 0.2s;
        }
        
        .animate-bounce-delay-2 {
          animation: bounce-delayed 1.4s infinite;
          animation-delay: 0.4s;
        }
        
        @keyframes slide-up {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        .animate-slide-up {
          animation: slide-up 0.4s ease-out;
        }
        
        @keyframes fade-in {
          from {
            opacity: 0;
            transform: translateY(-5px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        .animate-fade-in {
          animation: fade-in 0.5s ease-out;
        }
        
        @keyframes fade-in-up {
          from {
            opacity: 0;
            transform: translateY(15px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        .animate-fade-in-up {
          animation: fade-in-up 0.6s ease-out 0.2s both;
        }
        
        @keyframes vault-pulse {
          0%, 100% {
            box-shadow: 0 0 0 0 rgba(245, 158, 11, 0.4);
          }
          50% {
            box-shadow: 0 0 0 10px rgba(245, 158, 11, 0);
          }
        }
        
        .animate-vault-pulse {
          animation: vault-pulse 2s ease-in-out infinite;
        }
      `}</style>
    </div>
  )
}

export default Decrypting
