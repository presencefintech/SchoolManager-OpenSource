'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { getApiErrorMessage } from '@/lib/api/client'
import { isOverrideReasonValid } from '@/lib/grades/locked-override'
import type { SheetSaveResult } from '@/types/gradebook-sheet'
import { gradebookSheetApi, isRetryableError } from './api'
import { loadQueue, queueKey, saveQueue, type QueuePage } from './queue-store'
import { EMPTY_QUEUE, applySaveResult, buildPayload, type SheetQueue } from './sheet.utils'

export type SyncState = 'idle' | 'sending' | 'offline' | 'error'

/** Attente après la dernière frappe avant l'envoi : on recopie une colonne d'un trait. */
const SEND_DELAY_MS = 1500
/** Nouvel essai tant que le réseau manque. */
const RETRY_MS = 20000

/** Période verrouillée mais écriture permise (dérogation) : chaque envoi exige un motif. */
export type SheetOverride = { required: boolean; reason: string }

/**
 * File des notes d'une page du cahier : gardée dans le navigateur à chaque frappe, envoyée
 * automatiquement, renvoyée au retour du réseau. Un seul envoi à la fois. En dérogation, rien ne
 * part tant que le motif manque : les notes restent gardées sur cet ordinateur.
 */
export function useSheetSync(
  page: QueuePage | null,
  onSaved: (result: SheetSaveResult) => void,
  override: SheetOverride = { required: false, reason: '' },
) {
  const key = page ? queueKey(page) : null
  const [queue, setQueue] = useState<SheetQueue>(EMPTY_QUEUE)
  const [state, setState] = useState<SyncState>('idle')
  const [error, setError] = useState<string | null>(null)
  const [storageOk, setStorageOk] = useState(true)
  /** Clés des cases de l'envoi en cours (état « en attente de synchro »). */
  const [inFlight, setInFlight] = useState<ReadonlySet<string>>(new Set())
  const queueRef = useRef<SheetQueue>(EMPTY_QUEUE)
  const sendingRef = useRef(false)
  const pageRef = useRef(page)
  const onSavedRef = useRef(onSaved)
  const overrideRef = useRef(override)
  pageRef.current = page
  onSavedRef.current = onSaved
  overrideRef.current = override
  const waitingReason = override.required && !isOverrideReasonValid(override.reason)

  useEffect(() => {
    const q = pageRef.current ? loadQueue(pageRef.current) : EMPTY_QUEUE
    queueRef.current = q
    setQueue(q)
    setState('idle')
    setError(null)
  }, [key])

  const update = useCallback((fn: (q: SheetQueue) => SheetQueue) => {
    const next = fn(queueRef.current)
    queueRef.current = next
    setQueue(next)
    if (pageRef.current) setStorageOk(saveQueue(pageRef.current, next))
    setState((s) => (s === 'error' ? 'idle' : s))
  }, [])

  const flush = useCallback(async () => {
    const current = pageRef.current
    const q = queueRef.current
    if (!current || sendingRef.current) return
    if (q.columns.length === 0 && q.cells.length === 0) return
    const { required, reason } = overrideRef.current
    if (required && !isOverrideReasonValid(reason)) return
    sendingRef.current = true
    setState('sending')
    const body = buildPayload(q, current, required ? reason : null)
    setInFlight(new Set(body.cells.map((c) => c.key)))
    try {
      const result = await gradebookSheetApi.save(body)
      // La page a pu changer pendant l'envoi : la réponse ne s'applique qu'à sa propre file.
      if (pageRef.current && queueKey(pageRef.current) === queueKey(current)) {
        update((latest) => applySaveResult(latest, body, result))
      } else {
        saveQueue(current, applySaveResult(loadQueue(current), body, result))
      }
      setState('idle')
      setError(null)
      onSavedRef.current(result)
    } catch (err) {
      if (isRetryableError(err)) {
        setState('offline')
      } else {
        setState('error')
        setError(getApiErrorMessage(err))
      }
    } finally {
      sendingRef.current = false
      setInFlight(new Set())
    }
  }, [update])

  const hasWork = queue.columns.length > 0 || queue.cells.length > 0

  useEffect(() => {
    if (!hasWork || waitingReason || state === 'error' || state === 'sending') return
    const t = setTimeout(() => void flush(), state === 'offline' ? RETRY_MS : SEND_DELAY_MS)
    return () => clearTimeout(t)
  }, [queue, hasWork, waitingReason, state, flush])

  useEffect(() => {
    const online = () => void flush()
    window.addEventListener('online', online)
    return () => window.removeEventListener('online', online)
  }, [flush])

  return { queue, update, flush, state, error, storageOk, inFlight, waitingReason }
}
