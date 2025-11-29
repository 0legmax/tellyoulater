import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import CustomTimeSelector from './CustomTimeSelector'
import { encryptMessage, generatePayloadUrl } from '../utils/encryption'
import { addYears, addDays, addHours } from 'date-fns/fp'
import { setHours, setMinutes, setSeconds, setMilliseconds } from 'date-fns'

type Duration = '1h' | '1d' | '1w' | '1m' | '1y' | '5y' | '10y' | 'custom'

interface TimeOption {
  value: Duration
  label: string
  years?: number
  days?: number
  hours?: number
}

const timeOptions: TimeOption[] = [
  { value: '1h', label: 'createMessage.timeOptions.1h', hours: 1 },
  { value: '1d', label: 'createMessage.timeOptions.1d', days: 1 },
  { value: '1w', label: 'createMessage.timeOptions.1w', days: 7 },
  { value: '1m', label: 'createMessage.timeOptions.1m', days: 30 },
  { value: '1y', label: 'createMessage.timeOptions.1y', years: 1 },
  { value: '5y', label: 'createMessage.timeOptions.5y', years: 5 },
  { value: '10y', label: 'createMessage.timeOptions.10y', years: 10 },
  { value: 'custom', label: 'createMessage.custom' },
]

function calculateUnlockDate(option: TimeOption, baseDate: Date): Date {
  // Use date-fns/fp auto-currying to compose transformations
  let result = baseDate
  if (option.years) result = addYears(option.years)(result)
  if (option.days) result = addDays(option.days)(result)
  if (option.hours) result = addHours(option.hours)(result)

  // For durations >= 7 days, reset time to midday (12:00 PM)
  const totalDays = (option.years || 0) * 365 + (option.days || 0)
  if (totalDays >= 7) {
    result = setMilliseconds(setSeconds(setMinutes(setHours(result, 12), 0), 0), 0)
  }
  return result;
}

function formatUnlockDate(date: Date): string {
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

interface CreateMessageProps {
  onEncrypt: (payload: string, unlockDate: string) => void
}

function CreateMessage({ onEncrypt }: CreateMessageProps) {
  const { t } = useTranslation()
  const [message, setMessage] = useState('')
  const [selectedDuration, setSelectedDuration] = useState<Duration>('1y')
  const [activeStep, setActiveStep] = useState<1 | 2 | 3>(1)
  // Stable base date set once on component mount
  const [baseDate] = useState<Date>(() => new Date())
  const [customDate, setCustomDate] = useState<Date>(() => new Date())
  const [isEncrypting, setIsEncrypting] = useState(false)
  const [encryptionError, setEncryptionError] = useState<string | null>(null)

  const selectedOption = timeOptions.find(opt => opt.value === selectedDuration)!
  const unlockDate = selectedDuration === 'custom'
    ? customDate
    : calculateUnlockDate(selectedOption, baseDate)
  const formattedDate = formatUnlockDate(unlockDate)

  // Add beforeunload event listener to warn user about unsaved message
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (message.trim() && !isEncrypting) {
        e.preventDefault()
        e.returnValue = '' // Required for Chrome
      }
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [message, isEncrypting])

  const handleEncrypt = async () => {
    if (message.trim()) {
      setActiveStep(2)
      setIsEncrypting(true)
      setEncryptionError(null)

      try {
        // Calculate the unlock date
        const unlockDateTime = selectedDuration === 'custom'
          ? customDate
          : new Date(unlockDate)

        // Encrypt the message using tlock-js
        const ciphertext = await encryptMessage(message, unlockDateTime)

        // Generate the payload URL
        const payloadUrl = generatePayloadUrl(ciphertext)

        // Transition to payload page
        setTimeout(() => {
          onEncrypt(payloadUrl, formattedDate)
        }, 300)
      } catch (error) {
        console.error('Encryption failed:', error)
        setEncryptionError(error instanceof Error ? error.message : 'Encryption failed')
        setActiveStep(1)
      } finally {
        setIsEncrypting(false)
      }
    }
  }

  return (
    <>
      {/* Process Flow */}
      <div className="flex justify-between items-center px-2.5 relative">
        {/* Connecting line */}
        <div className="absolute top-[25px] left-10 right-10 h-0.5 bg-[var(--color-vault-border)] z-0" />

        {[1, 2, 3].map((step) => {
          const icons = ['fa-pen', 'fa-lock', 'fa-key']
          const labels = [t('createMessage.steps.write'), t('createMessage.steps.lock'), t('createMessage.steps.saveKey')]
          const isActive = activeStep >= step

          return (
            <div key={step} className="relative z-10 flex flex-col items-center gap-2.5 text-center w-[30%]">
              <div className={`
                w-[50px] h-[50px] rounded-full flex items-center justify-center text-xl
                transition-all duration-300
                ${isActive
                  ? 'border-2 border-[var(--color-vault-primary)] bg-[var(--color-vault-bg)] text-[var(--color-vault-primary)] shadow-[0_0_15px_rgba(99,102,241,0.3)]'
                  : 'border-2 border-[var(--color-vault-border)] bg-[var(--color-vault-surface)]'}
              `}>
                <i className={`fas ${icons[step - 1]}`}></i>
              </div>
              <div className="text-xs text-[var(--color-vault-text-muted)] font-semibold">
                {labels[step - 1]}
              </div>
            </div>
          )
        })}
      </div>

      {/* Main Card */}
      <div className="bg-[var(--color-vault-surface)] rounded-3xl border border-[var(--color-vault-border)] overflow-hidden shadow-[0_20px_40px_rgba(0,0,0,0.3)]">

        {/* Message Input Area */}
        <div className="p-4 sm:p-6">
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t('createMessage.placeholder')}
            className={`
              w-full h-[150px] bg-transparent border-none outline-none resize-none
              text-[var(--color-vault-text-main)] text-base sm:text-lg font-mono
              placeholder:text-slate-600
            `}
          />
        </div>

        {/* Time Selection Section */}
        <div className="bg-black/20 p-4 sm:p-6 border-t border-[var(--color-vault-border)]">
          <div className="flex items-center justify-between mb-4">
            <span className="block text-xs uppercase tracking-wider text-[var(--color-vault-text-muted)]">
              {t('createMessage.lockDuration')}
            </span>

            {/* Pill Selector */}
            <div className="flex bg-[var(--color-vault-bg)] rounded-full p-1 border border-[var(--color-vault-border)]">
              <button
                onClick={() => setSelectedDuration('1y')}
                className={`
                  px-4 py-1.5 rounded-full text-xs font-semibold transition-all duration-200
                  ${selectedDuration !== 'custom'
                    ? 'bg-[var(--color-vault-primary)] text-white shadow-[0_2px_8px_rgba(99,102,241,0.4)]'
                    : 'text-[var(--color-vault-text-muted)] hover:text-[var(--color-vault-text-main)]'
                  }
                `}
              >
                {t('createMessage.presets')}
              </button>
              <button
                onClick={() => setSelectedDuration('custom')}
                className={`
                  px-4 py-1.5 rounded-full text-xs font-semibold transition-all duration-200
                  ${selectedDuration === 'custom'
                    ? 'bg-[var(--color-vault-primary)] text-white shadow-[0_2px_8px_rgba(99,102,241,0.4)]'
                    : 'text-[var(--color-vault-text-muted)] hover:text-[var(--color-vault-text-main)]'
                  }
                `}
              >
                {t('createMessage.custom')}
              </button>
            </div>
          </div>

          {selectedDuration === 'custom' ? (
            /* Custom Time Selector */
            <div className="flex justify-center">
              <CustomTimeSelector
                initialDate={baseDate}
                onDateChange={(date) => setCustomDate(date)}
              />
            </div>
          ) : (
            <>
              {/* Duration Grid */}
              <div className="grid grid-cols-4 gap-2.5 mb-4">
                {timeOptions.map((option) => (
                  <button
                    key={option.value}
                    onClick={() => setSelectedDuration(option.value)}
                    className={`
                      py-2.5 px-0 rounded-lg text-sm text-center transition-all duration-200
                      ${option.value === 'custom' ? 'border-dashed' : ''}
                      ${selectedDuration === option.value
                        ? 'bg-[var(--color-vault-primary)] border-[var(--color-vault-primary)] text-white font-bold shadow-[0_4px_12px_rgba(99,102,241,0.4)]'
                        : 'bg-[var(--color-vault-bg)] border border-[var(--color-vault-border)] text-[var(--color-vault-text-muted)] hover:border-[var(--color-vault-text-muted)] hover:text-[var(--color-vault-text-main)]'
                      }
                    `}
                  >
                    {t(option.label)}
                  </button>
                ))}
              </div>

              {/* Lock Summary */}
              <div className="flex items-center gap-4 mt-5 bg-[var(--color-vault-primary)]/5 p-4 rounded-lg border border-[var(--color-vault-primary)]/20">
                <i className="fas fa-lock text-[var(--color-vault-primary)] text-xl"></i>
                <div className="flex flex-col">
                  <span className="text-xs text-[var(--color-vault-text-muted)]">{t('createMessage.unlockableOn')}</span>
                  <span className="font-mono font-bold text-[#E0E7FF]">{formattedDate}</span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Action Button */}
        <button
          onClick={handleEncrypt}
          disabled={!message.trim() || isEncrypting}
          className="w-full p-5 bg-[var(--color-vault-text-main)] text-[var(--color-vault-bg)] border-none font-bold text-lg cursor-pointer transition-all hover:bg-white active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isEncrypting ? (
            <>
              <i className="fas fa-spinner fa-spin me-2"></i>
              {t('createMessage.encrypting')}
            </>
          ) : (
            <>
              {t('createMessage.encryptButton')} <i className="fas fa-arrow-right ms-2"></i>
            </>
          )}
        </button>

        {/* Error Message */}
        {encryptionError && (
          <div className="px-6 py-4 bg-red-900/20 border-t border-red-900/50 text-red-400 text-sm">
            <i className="fas fa-exclamation-triangle me-2"></i>
            {encryptionError}
          </div>
        )}
      </div>

      {/* Footer Link */}
      <div className="text-center text-[var(--color-vault-text-muted)] text-sm text-slate-600">
        <a href="https://github.com/0legmax/tellyoulater" target="_blank" rel="noopener noreferrer">Open Source</a> &bull; Zero Knowledge &bull; No Tracking
      </div>
    </>
  )
}

export default CreateMessage
