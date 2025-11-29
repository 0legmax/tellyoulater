import { useState, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import Header from './Header'

interface PayloadGeneratedProps {
  encryptedPayload: string
  unlockDate: string
  onBack?: () => void
}

export default function PayloadGenerated({ 
  encryptedPayload, 
  unlockDate,
  onBack 
}: PayloadGeneratedProps) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const [hasBeenCopied, setHasBeenCopied] = useState(false)
  const [shared, setShared] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const canShare = typeof navigator !== 'undefined' && navigator.share

  const handleCopy = async () => {
    if (textareaRef.current) {
      try {
        await navigator.clipboard.writeText(textareaRef.current.value)
        setCopied(true)
        setHasBeenCopied(true)
        setTimeout(() => setCopied(false), 2000)
      } catch (err) {
        console.error('Failed to copy:', err)
      }
    }
  }

  const handleShare = async () => {
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
      await navigator.share({
        title: t('payloadGenerated.title'),
        text: `${t('payloadGenerated.shareText')} ${unlockDate} (${timezone})`,
        url: encryptedPayload
      })
      setShared(true)
      setHasBeenCopied(true)
      setTimeout(() => setShared(false), 2000)
    } catch (err) {
      // User cancelled or share failed
      console.error('Share failed:', err)
    }
  }

  return (
    <div className="min-h-screen bg-[var(--color-vault-bg)] text-[var(--color-vault-text-main)] flex justify-center items-center p-5">
      <div className="w-full max-w-[600px] flex flex-col gap-8">
        
        {/* Header */}
        <Header />

        {/* The Payload Card */}
        <div className="bg-[var(--color-vault-surface)] border border-[var(--color-vault-border)] rounded-3xl p-4 sm:p-8 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] relative overflow-hidden">
          
          {/* Success Glow */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.5)]" />

          {/* Success Message */}
          <div className="flex items-center gap-3 mb-6 pb-5 border-b border-[var(--color-vault-border)]">
            <i className="fas fa-check-circle text-emerald-400 text-xl"></i>
            <h2 className="text-xl font-semibold text-emerald-400">{t('payloadGenerated.title')}</h2>
          </div>

          {/* Date Display */}
          <div className="flex justify-between mb-6 pb-5 border-b border-[var(--color-vault-border)]">
            <div>
              <div className="text-xs uppercase tracking-wider text-[var(--color-vault-text-muted)] mb-1.5">
                {t('payloadGenerated.unlockDate')}
              </div>
              <div className="font-mono text-lg text-[var(--color-vault-primary)] font-bold">
                {unlockDate}
              </div>
            </div>
            <div className="text-end">
              <div className="text-xs uppercase tracking-wider text-[var(--color-vault-text-muted)] mb-1.5">
                {t('payloadGenerated.encryption')}
              </div>
              <div className="font-mono text-sm text-[var(--color-vault-primary)] font-bold">
                ChaCha20-Poly1305 (Time-Locked)
              </div>
            </div>
          </div>

          {/* The URL Display Area */}
          <div className="bg-[var(--color-vault-bg)] border border-slate-600 rounded-xl p-4 flex flex-col gap-2.5">
            <div className="text-xs text-[var(--color-vault-text-muted)] flex justify-between items-center">
              <span>{t('payloadGenerated.sealedLink')}</span>
              <span className="text-[0.65rem] opacity-70">{t('payloadGenerated.containsEncrypted')}</span>
            </div>
            
            {/* The Actual Textarea for the URL */}
            <textarea
              ref={textareaRef}
              readOnly
              value={encryptedPayload}
              className="bg-transparent border-none text-slate-200 font-mono text-sm w-full h-20 resize-none outline-none break-all"
            />
            
            {/* Action Buttons */}
            <div className="flex gap-2">
              {canShare && (
                <button
                  onClick={handleShare}
                  className="flex-1 bg-[var(--color-vault-primary)] text-white md:bg-[var(--color-vault-primary)]/10 md:text-[var(--color-vault-primary)] border border-[var(--color-vault-primary)] px-4 py-2 rounded-md text-xs font-semibold transition-all hover:bg-[var(--color-vault-primary)] hover:text-white"
                >
                  <i className={`${shared ? 'fas fa-check' : 'fas fa-share-nodes'} me-1.5`}></i>
                  {shared ? t('payloadGenerated.shared') : t('payloadGenerated.shareLink')}
                </button>
              )}
              <button
                onClick={handleCopy}
                className={`${canShare ? 'flex-1' : 'w-full'} bg-[var(--color-vault-primary)]/10 text-[var(--color-vault-primary)] md:bg-[var(--color-vault-primary)] md:text-white border border-[var(--color-vault-primary)] px-4 py-2 rounded-md text-xs font-semibold transition-all hover:bg-[var(--color-vault-primary)] hover:text-white`}
              >
                <i className={`${copied ? 'fas fa-check' : 'far fa-copy'} me-1.5`}></i>
                {copied ? t('payloadGenerated.copied') : t('payloadGenerated.copyLink')}
              </button>
            </div>
          </div>
        </div>

        {/* Critical Warning */}
        <div className={`${hasBeenCopied ? 'bg-blue-500/10 border-blue-500/20' : 'bg-amber-500/10 border-amber-500/20'} p-4 rounded-xl text-sm flex gap-4 items-start transition-all`}>
          <div className={`${hasBeenCopied ? 'text-blue-400' : 'text-amber-500'} mt-0.5`}>
            <i className={`fas ${hasBeenCopied ? 'fa-info-circle' : 'fa-exclamation-triangle'}`}></i>
          </div>
          <div className="text-slate-200 leading-relaxed">
            <div className={`transition-all duration-500 overflow-hidden ${hasBeenCopied ? 'max-h-0 opacity-0' : 'max-h-10 opacity-100'}`}>
              <strong className="text-amber-500">{t('payloadGenerated.warningDoNotClose')}</strong><br />
            </div>
            {t('payloadGenerated.warningMessage')}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col gap-3">
          {onBack && (
            <button
              onClick={onBack}
              className="w-full bg-transparent text-[var(--color-vault-text-muted)] border border-[var(--color-vault-border)] py-3 rounded-full text-sm font-semibold cursor-pointer transition-all hover:border-[var(--color-vault-text-main)] hover:text-[var(--color-vault-text-main)]"
            >
              <i className="fas fa-arrow-left me-2"></i>
              {t('payloadGenerated.createNew')}
            </button>
          )}
        </div>

      </div>
    </div>
  )
}
