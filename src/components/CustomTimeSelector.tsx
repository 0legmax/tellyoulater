import { useState, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import {
  getYear,
  getMonth,
  getDate,
  getMinutes,
  addYears as addYearsFn,
  addMonths as addMonthsFn,
  addDays as addDaysFn,
  addMinutes as addMinutesFn,
  setMonth as setMonthFn,
  setDate as setDateFn,
  setHours as setHoursFn,
  setMinutes as setMinutesFn,
  setSeconds as setSecondsFn
} from 'date-fns/fp'

interface CustomTimeSelectorProps {
  initialDate?: Date
  onDateChange?: (date: Date) => void
}

export default function CustomTimeSelector({
  initialDate = new Date(),
  onDateChange
}: CustomTimeSelectorProps) {
  const { t } = useTranslation()
  // Initialize with zero seconds and round minutes down to nearest 15
  const initializeDate = (date: Date) => {
    const currentMinutes = getMinutes(date)
    const roundedMinutes = Math.ceil(currentMinutes / 15) * 15
    let normalized = setSecondsFn(0)(date)
    normalized = setMinutesFn(roundedMinutes)(normalized)
    return normalized
  }
  
  const [currentDate, setCurrentDate] = useState(() => initializeDate(initialDate))
  const repeatTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const repeatIntervalRef = useRef<NodeJS.Timeout | null>(null)

  // Extract current values from date using date-fns
  const year = getYear(currentDate)
  const month = getMonth(currentDate) + 1 // date-fns months are 0-indexed
  const day = getDate(currentDate)

  const formatTime = (date: Date): string => {
    return date.toLocaleTimeString(undefined, { 
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    })
  }

  const getShortMonthName = (monthNumber: number) => {
    const date = new Date(2025, monthNumber - 1, 1)
    return date.toLocaleDateString(undefined, { month: 'short' })
  }

  // Notify parent when date changes
  useEffect(() => {
    if (onDateChange) {
      onDateChange(currentDate)
    }
  }, [currentDate, onDateChange])

  const checkNewDate = (date: Date) => {
    const newDate = date
    const newYear = getYear(newDate)
    const currentYear = new Date().getFullYear()
    if (newYear >= currentYear && newYear <= 2100) {
      return newDate
    }
  }

  const setCurrentDateChecked = (func: (date: Date) => Date) => {
    setCurrentDate(prevDate => {
      return checkNewDate(func(prevDate)) || prevDate
    })
  }

  const adjustYear = (delta: number) => {
    setCurrentDateChecked(addYearsFn(delta))
  }

  const adjustMonth = (delta: number) => {
    setCurrentDateChecked(addMonthsFn(delta))
  }

  const adjustDay = (delta: number) => {
    setCurrentDateChecked(addDaysFn(delta))
  }

  const adjustTime = (delta: number) => {
    setCurrentDateChecked(addMinutesFn(delta))
  }

  const setNewYearsEve = () => {
    setCurrentDate(
      setMonthFn(11)(
        setDateFn(31)(
          setHoursFn(23)(
            setMinutesFn(45)(currentDate)))))
  }

  const setMidnight = () => {
    setCurrentDate(setMinutesFn(0)(setHoursFn(0)(currentDate)))
  }

  const setNoon = () => {
    setCurrentDate(setMinutesFn(0)(setHoursFn(12)(currentDate)))
  }

  // Shared styles
  const controlButtonClass = "bg-[var(--color-vault-surface)] border border-[var(--color-vault-border)] text-[var(--color-vault-text-muted)] w-full h-[30px] rounded-md cursor-pointer transition-all hover:bg-[#2D3748] hover:text-white active:scale-95"

  const dialInputClass = "bg-transparent border-none text-[var(--color-vault-text-main)] font-mono text-2xl text-center py-2.5 w-full outline-none cursor-default"

  const numberInputClass = "bg-transparent border-none text-[var(--color-vault-text-main)] font-mono text-2xl text-center py-2.5 w-full outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"

  const quickButtonClass = "text-xs bg-white/5 border border-transparent text-[var(--color-vault-text-muted)] py-1.5 px-2.5 rounded-full cursor-pointer hover:border-[var(--color-vault-text-muted)] transition-colors"

  const columnClass = "flex flex-col items-center gap-2.5"

  const labelClass = "text-[0.7em] uppercase text-[var(--color-vault-text-muted)] tracking-wider"

  const startRepeat = (callback: () => void) => {
    callback() // Execute immediately
    const timeout = setTimeout(() => {
      const interval = setInterval(callback, 150) // Repeat every 150ms after initial delay
      repeatIntervalRef.current = interval
    }, 500) // Wait 500ms before starting to repeat
    repeatTimeoutRef.current = timeout
  }

  const stopRepeat = () => {
    if (repeatTimeoutRef.current) {
      clearTimeout(repeatTimeoutRef.current)
      repeatTimeoutRef.current = null
    }
    if (repeatIntervalRef.current) {
      clearInterval(repeatIntervalRef.current)
      repeatIntervalRef.current = null
    }
  }

  const handlePointerDown = (e: React.PointerEvent, callback: () => void) => {
    e.preventDefault()
    startRepeat(callback)
  }

  // Cleanup interval on unmount
  useEffect(() => {
    return () => {
      if (repeatTimeoutRef.current) {
        clearTimeout(repeatTimeoutRef.current)
      }
      if (repeatIntervalRef.current) {
        clearInterval(repeatIntervalRef.current)
      }
    }
  }, [])

  const renderTumblerColumn = (
    label: string,
    value: number | string,
    onUp: () => void,
    onDown: () => void,
    inputProps: React.InputHTMLAttributes<HTMLInputElement> = {}
  ) => (
    <div className={columnClass}>
      <span className={labelClass}>{label}</span>
      <div className="flex flex-col items-center w-full">
        <button 
          onPointerDown={(e) => handlePointerDown(e, onUp)}
          onPointerUp={stopRepeat}
          onPointerLeave={stopRepeat}
          onPointerCancel={stopRepeat}
          className={controlButtonClass}
        >
          <i className="fas fa-chevron-up"></i>
        </button>
        <input
          value={value}
          className={inputProps.type === 'number' ? numberInputClass : dialInputClass}
          {...inputProps}
        />
        <button 
          onPointerDown={(e) => handlePointerDown(e, onDown)}
          onPointerUp={stopRepeat}
          onPointerLeave={stopRepeat}
          onPointerCancel={stopRepeat}
          className={controlButtonClass}
        >
          <i className="fas fa-chevron-down"></i>
        </button>
      </div>
    </div>
  )

  return (
    <div className="w-full max-w-[500px]">

      {/* Tumbler Grid */}
      <div className="grid grid-cols-[1.5fr_1fr_1fr_1.5fr] gap-2.5" dir="ltr">

        {/* Year Column */}
        {renderTumblerColumn(
          t('customTimeSelector.year'),
          year,
          () => adjustYear(1),
          () => adjustYear(-1),
          { readOnly: true }
        )}

        {/* Month Column */}
        {renderTumblerColumn(
          t('customTimeSelector.month'),
          getShortMonthName(month),
          () => adjustMonth(1),
          () => adjustMonth(-1),
          { readOnly: true }
        )}

        {/* Day Column */}
        {renderTumblerColumn(
          t('customTimeSelector.day'),
          day,
          () => adjustDay(1),
          () => adjustDay(-1),
          { readOnly: true }
        )}

        {/* Time Column */}
        {renderTumblerColumn(
          t('customTimeSelector.time'),
          formatTime(currentDate),
          () => adjustTime(15),
          () => adjustTime(-15),
          { readOnly: true }
        )}

      </div>

      {/* Quick Add Buttons */}
      <div className="flex gap-2.5 mt-5 justify-center">
        <button onClick={setNewYearsEve} className={quickButtonClass}>
          {t('customTimeSelector.newYearsEve')}
        </button>
        <button onClick={setMidnight} className={quickButtonClass}>
          {t('customTimeSelector.midnight')}
        </button>
        <button onClick={setNoon} className={quickButtonClass}>
          {t('customTimeSelector.noon')}
        </button>
      </div>

    </div>
  )
}
