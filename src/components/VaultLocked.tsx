import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

interface VaultLockedProps {
  unlockDate: Date
  onRetryDecrypt?: () => void
}

interface TimeRemaining {
  years: number
  days: number
  hours: number
  minutes: number
  seconds: number
}

const VaultLocked = ({ unlockDate, onRetryDecrypt }: VaultLockedProps) => {
  const { t } = useTranslation()
  const [timeRemaining, setTimeRemaining] = useState<TimeRemaining>({
    years: 0,
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0
  })

  const canRetryDecrypt = timeRemaining.years === 0 && timeRemaining.days === 0
    && timeRemaining.hours === 0 && timeRemaining.minutes <= 15

  useEffect(() => {
    const calculateTimeRemaining = () => {
      const target = unlockDate.getTime()
      const now = new Date().getTime()
      const difference = target - now

      if (difference <= 0) {
        return {
          years: 0,
          days: 0,
          hours: 0,
          minutes: 0,
          seconds: 0
        }
      }

      const seconds = Math.floor(difference / 1000)
      const minutes = Math.floor(seconds / 60)
      const hours = Math.floor(minutes / 60)
      const days = Math.floor(hours / 24)
      const years = Math.floor(days / 365)

      return {
        years,
        days: days % 365,
        hours: hours % 24,
        minutes: minutes % 60,
        seconds: seconds % 60
      }
    }

    const updateCountdown = () => {
      setTimeRemaining(calculateTimeRemaining())
    }

    updateCountdown()
    const interval = setInterval(updateCountdown, 1000)

    return () => clearInterval(interval)
  }, [unlockDate])

  const formatDate = (date: Date) => {
    return date.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const handleAddToCalendar = () => {
    const title = t('vaultLocked.calendarTitle')
    const details = `${t('vaultLocked.calendarDetails')} ${window.location.href}`
    const googleCalendarUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&details=${encodeURIComponent(details)}&dates=${unlockDate.toISOString().replace(/[-:]/g, '').split('.')[0]}Z/${unlockDate.toISOString().replace(/[-:]/g, '').split('.')[0]}Z`

    window.open(googleCalendarUrl, '_blank')
  }

  return (
    <>
      <div className="inline-block text-amber-500 font-mono font-bold text-lg mb-8 bg-black/20 px-3 py-1.5 rounded-md">
        {t('vaultLocked.unlocks')} {formatDate(unlockDate)}
      </div>

      {/* Countdown Grid */}
      <div className="grid grid-cols-4 gap-3 mb-8">
        {timeRemaining.years > 0 && (
          <div className="bg-[#0B1120] border border-[var(--color-vault-border)] rounded-xl p-4 flex flex-col items-center justify-center">
            <span className="font-mono text-2xl font-bold leading-none">{timeRemaining.years}</span>
            <span className="text-[0.7rem] uppercase text-[var(--color-vault-text-muted)] mt-1.5 tracking-wider">{t('vaultLocked.years')}</span>
          </div>
        )}
        <div className="bg-[#0B1120] border border-[var(--color-vault-border)] rounded-xl p-4 flex flex-col items-center justify-center">
          <span className="font-mono text-2xl font-bold leading-none">{timeRemaining.days}</span>
          <span className="text-[0.7rem] uppercase text-[var(--color-vault-text-muted)] mt-1.5 tracking-wider">{t('vaultLocked.days')}</span>
        </div>
        <div className="bg-[#0B1120] border border-[var(--color-vault-border)] rounded-xl p-4 flex flex-col items-center justify-center">
          <span className="font-mono text-2xl font-bold leading-none">{timeRemaining.hours}</span>
          <span className="text-[0.7rem] uppercase text-[var(--color-vault-text-muted)] mt-1.5 tracking-wider">{t('vaultLocked.hours')}</span>
        </div>
        <div className="bg-[#0B1120] border border-[var(--color-vault-border)] rounded-xl p-4 flex flex-col items-center justify-center">
          <span className="font-mono text-2xl font-bold leading-none">{timeRemaining.minutes}</span>
          <span className="text-[0.7rem] uppercase text-[var(--color-vault-text-muted)] mt-1.5 tracking-wider">{t('vaultLocked.minutes')}</span>
        </div>
        {timeRemaining.years === 0 && (
          <div className="bg-[#0B1120] border border-[var(--color-vault-border)] rounded-xl p-4 flex flex-col items-center justify-center">
            <span className="font-mono text-2xl font-bold leading-none">{timeRemaining.seconds}</span>
            <span className="text-[0.7rem] uppercase text-[var(--color-vault-text-muted)] mt-1.5 tracking-wider">{t('vaultLocked.seconds')}</span>
          </div>
        )}
      </div>

      {/* Info text */}
      <div className="text-sm text-[var(--color-vault-text-muted)] leading-relaxed mb-8 px-2.5">
        {t('vaultLocked.lockedMessage')}
      </div>

      {/* Action button */}
      {canRetryDecrypt ? (
        <button
          onClick={onRetryDecrypt}
          className="w-full bg-amber-500/10 text-amber-500 border border-amber-500/30 py-3.5 px-6 rounded-xl text-[0.95rem] cursor-pointer flex items-center justify-center gap-2 transition-all duration-200 hover:border-amber-500/50 hover:bg-amber-500/20"
        >
          <i className="fas fa-unlock-alt"></i>
          {t('vaultLocked.tryUnlock')}
        </button>
      ) : (
        <button
          onClick={handleAddToCalendar}
          className="w-full bg-transparent text-[var(--color-vault-text-main)] border border-[var(--color-vault-border)] py-3.5 px-6 rounded-xl text-[0.95rem] cursor-pointer flex items-center justify-center gap-2 transition-all duration-200 hover:border-[var(--color-vault-text-muted)] hover:bg-white/5"
        >
          <i className="far fa-calendar-plus text-amber-500"></i>
          {t('vaultLocked.addToCalendar')}
        </button>
      )}
    </>
  )
}

export default VaultLocked
