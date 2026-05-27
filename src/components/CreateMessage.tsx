import { useState, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import CustomTimeSelector from './CustomTimeSelector'
import { encryptMessage, generatePayloadUrl, CONTENT_TYPE_TEXT, CONTENT_TYPE_IMAGE } from '../utils/encryption'
import { compressImage } from '../utils/compressImage'
import { addYears, addDays, addHours } from 'date-fns/fp'
import { setHours, setMinutes, setSeconds, setMilliseconds } from 'date-fns'

type InputMode = 'text' | 'image'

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
  const [inputMode, setInputMode] = useState<InputMode>('text')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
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
      if ((message.trim() || imageFile) && !isEncrypting) {
        e.preventDefault()
        e.returnValue = '' // Required for Chrome
      }
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [message, imageFile, isEncrypting])

  const handleImageSelect = (file: File) => {
    setImageFile(file)
    const url = URL.createObjectURL(file)
    setImagePreview(url)
  }

  const handleRemoveImage = () => {
    setImageFile(null)
    if (imagePreview) URL.revokeObjectURL(imagePreview)
    setImagePreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleModeSwitch = (mode: InputMode) => {
    setInputMode(mode)
    setEncryptionError(null)
  }

  const canEncrypt = inputMode === 'text' ? message.trim().length > 0 : imageFile !== null

  const handleEncrypt = async () => {
    if (!canEncrypt) return

    setActiveStep(2)
    setIsEncrypting(true)
    setEncryptionError(null)

    try {
      // Calculate the unlock date
      const unlockDateTime = selectedDuration === 'custom'
        ? customDate
        : new Date(unlockDate)

      let ciphertext: string

      if (inputMode === 'image' && imageFile) {
        // Compress and encrypt image
        const compressedBuffer = await compressImage(imageFile)
        ciphertext = await encryptMessage(compressedBuffer, unlockDateTime, CONTENT_TYPE_IMAGE)
      } else {
        // Encrypt text
        ciphertext = await encryptMessage(message, unlockDateTime, CONTENT_TYPE_TEXT)
      }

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

        {/* Mode Toggle */}
        <div className="flex justify-center p-3 pb-0">
          <div className="flex bg-[var(--color-vault-bg)] rounded-full p-1 border border-[var(--color-vault-border)]">
            <button
              onClick={() => handleModeSwitch('text')}
              className={`
                px-5 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 flex items-center gap-1.5
                ${inputMode === 'text'
                  ? 'bg-[var(--color-vault-primary)] text-white shadow-[0_2px_8px_rgba(99,102,241,0.4)]'
                  : 'text-[var(--color-vault-text-muted)] hover:text-[var(--color-vault-text-main)]'
                }
              `}
            >
              <i className="fas fa-pen text-[0.65rem]"></i>
              {t('createMessage.modeText')}
            </button>
            <button
              onClick={() => handleModeSwitch('image')}
              className={`
                px-5 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 flex items-center gap-1.5
                ${inputMode === 'image'
                  ? 'bg-[var(--color-vault-primary)] text-white shadow-[0_2px_8px_rgba(99,102,241,0.4)]'
                  : 'text-[var(--color-vault-text-muted)] hover:text-[var(--color-vault-text-main)]'
                }
              `}
            >
              <i className="fas fa-image text-[0.65rem]"></i>
              {t('createMessage.modeImage')}
            </button>
          </div>
        </div>

        {/* Message Input Area */}
        <div className="p-4 sm:p-6">
          {inputMode === 'text' ? (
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
          ) : (
            <div className="h-[150px] flex items-center justify-center">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) handleImageSelect(file)
                }}
              />
              {imagePreview ? (
                <div className="relative w-full h-full flex items-center justify-center">
                  <img
                    src={imagePreview}
                    alt="Preview"
                    className="max-h-full max-w-full rounded-lg object-contain"
                  />
                  <button
                    onClick={handleRemoveImage}
                    className="absolute top-1 right-1 w-7 h-7 rounded-full bg-red-500/80 text-white flex items-center justify-center text-xs hover:bg-red-500 transition-colors"
                  >
                    <i className="fas fa-times"></i>
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex flex-col items-center gap-3 text-[var(--color-vault-text-muted)] hover:text-[var(--color-vault-primary)] transition-colors cursor-pointer"
                >
                  <div className="w-16 h-16 rounded-2xl border-2 border-dashed border-current flex items-center justify-center text-2xl">
                    <i className="fas fa-camera"></i>
                  </div>
                  <span className="text-sm">{t('createMessage.uploadImage')}</span>
                </button>
              )}
            </div>
          )}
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
          disabled={!canEncrypt || isEncrypting}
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
