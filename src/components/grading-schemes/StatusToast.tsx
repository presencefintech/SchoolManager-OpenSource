'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

export type StatusTone = 'ok' | 'error'
export type Notify = (text: string, tone?: StatusTone) => void

/** Message bref en bas d'écran (succès ou erreur d'une action). */
export function useStatusToast() {
  const [toast, setToast] = useState<{ tone: StatusTone; text: string } | null>(null)
  const timer = useRef<number | null>(null)

  const notify = useCallback<Notify>((text, tone = 'ok') => {
    if (timer.current) window.clearTimeout(timer.current)
    setToast({ tone, text })
    // Un message long (ex. bilan d'une copie) reste plus longtemps.
    timer.current = window.setTimeout(() => setToast(null), Math.max(4000, text.length * 60))
  }, [])

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current)
  }, [])

  return { toast, notify }
}

export function StatusToast({ toast }: { toast: { tone: StatusTone; text: string } | null }) {
  if (!toast) return null
  return (
    <div
      role={toast.tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'fixed bottom-5 left-1/2 -translate-x-1/2 z-[110] max-w-xl px-4 py-2.5 rounded-xl shadow-lg text-sm font-medium',
        toast.tone === 'ok' ? 'bg-zinc-900 text-white' : 'bg-rose-600 text-white',
      )}
    >
      {toast.text}
    </div>
  )
}
