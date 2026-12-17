'use client'

import { useEffect, useRef, useState } from 'react'
import { Camera, ExternalLink, FileText, ImageIcon, Loader2, Paperclip, Trash2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/lib/api/client'
import { disbursementsApi } from '@/lib/finance/disbursements/api'
import { DOC_TYPE_LABELS } from '@/lib/finance/disbursements/disbursement.utils'
import type { AttachmentDTO, DocType } from '@/lib/finance/disbursements/types'
import { useRemoveDisbursementAttachment, useUploadDisbursementAttachment } from '@/lib/hooks/use-disbursements'
import { DD_INPUT, DD_LABEL } from './ui'

const MAX_BYTES = 10 * 1024 * 1024
const ACCEPTED = ['image/jpeg', 'image/png', 'application/pdf']

const sizeLabel = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} Mo` : `${Math.max(1, Math.round(b / 1024))} Ko`)

/** Pièce chargée à la demande (route authentifiée → blob local), jamais de lien public. */
function useAttachmentUrl(requestId: number, a: AttachmentDTO, enabled: boolean) {
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!enabled) return
    let revoked: string | null = null
    let alive = true
    disbursementsApi
      .attachmentBlob(requestId, a.id)
      .then((blob) => {
        if (!alive) return
        revoked = URL.createObjectURL(blob)
        setUrl(revoked)
      })
      .catch((e) => alive && setError(getApiErrorMessage(e)))
    return () => {
      alive = false
      if (revoked) URL.revokeObjectURL(revoked)
    }
  }, [requestId, a.id, enabled])
  return { url, error }
}

/** Aperçu : image affichée en ligne ; PDF ouvert dans un nouvel onglet. */
export function AttachmentPreview({ requestId, attachment, onRemove, removing }: { requestId: number; attachment: AttachmentDTO; onRemove?: () => void; removing?: boolean }) {
  const isImage = attachment.contentType.startsWith('image/')
  const { url, error } = useAttachmentUrl(requestId, attachment, true)
  const [zoom, setZoom] = useState(false)

  return (
    <li className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
      {isImage ? (
        <button
          type="button"
          onClick={() => url && setZoom(true)}
          className="relative block aspect-[4/3] w-full bg-zinc-50"
          aria-label={`Agrandir ${attachment.originalName}`}
        >
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt={attachment.originalName} className="h-full w-full object-contain" />
          ) : (
            <span className="absolute inset-0 flex items-center justify-center text-zinc-300">
              {error ? <span className="px-3 text-xs text-rose-600">{error}</span> : <Loader2 className="h-5 w-5 animate-spin" />}
            </span>
          )}
        </button>
      ) : (
        <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 bg-gradient-to-b from-zinc-50 to-white">
          <FileText className="h-9 w-9 text-rose-400" aria-hidden />
          <a
            href={url ?? undefined}
            target="_blank"
            rel="noreferrer"
            aria-disabled={!url}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold',
              url ? 'bg-zinc-900 text-white hover:bg-zinc-800' : 'pointer-events-none bg-zinc-100 text-zinc-400',
            )}
          >
            <ExternalLink className="h-3.5 w-3.5" /> Ouvrir le PDF
          </a>
        </div>
      )}
      <div className="flex items-center justify-between gap-2 border-t border-zinc-100 px-3 py-2">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-zinc-800">{DOC_TYPE_LABELS[attachment.docType]}</p>
          <p className="truncate text-[11px] text-zinc-400">
            {attachment.originalName} · {sizeLabel(attachment.sizeBytes)}
          </p>
        </div>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            disabled={removing}
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
            aria-label="Retirer la pièce"
          >
            {removing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
          </button>
        )}
      </div>

      {zoom && url && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4" role="dialog" aria-modal="true" onClick={() => setZoom(false)}>
          <button type="button" className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20" aria-label="Fermer">
            <X className="h-5 w-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={attachment.originalName} className="max-h-full max-w-full rounded-lg object-contain" />
        </div>
      )}
    </li>
  )
}

/** Liste des pièces + ajout (photo prise au téléphone ou fichier), si modifiable. */
export function AttachmentsPanel({
  requestId,
  attachments,
  canAdd,
  canRemove,
}: {
  requestId: number
  attachments: AttachmentDTO[]
  canAdd: boolean
  canRemove: boolean
}) {
  const upload = useUploadDisbursementAttachment()
  const remove = useRemoveDisbursementAttachment()
  const [docType, setDocType] = useState<DocType>('INVOICE')
  const [error, setError] = useState<string | null>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  async function send(file: File | undefined) {
    setError(null)
    if (!file) return
    if (!ACCEPTED.includes(file.type)) return setError('Format refusé : photo JPEG ou PNG, ou fichier PDF.')
    if (file.size > MAX_BYTES) return setError('Fichier trop lourd : 10 Mo au maximum.')
    try {
      await upload.mutateAsync({ id: requestId, file, docType })
    } catch (e) {
      setError(getApiErrorMessage(e))
    }
  }

  return (
    <div className="space-y-4">
      {canAdd && (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50/60 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="sm:w-56">
              <label className={DD_LABEL} htmlFor="dd-doctype">
                Type de pièce
              </label>
              <select id="dd-doctype" className={DD_INPUT} value={docType} onChange={(e) => setDocType(e.target.value as DocType)}>
                {(Object.keys(DOC_TYPE_LABELS) as DocType[]).map((t) => (
                  <option key={t} value={t}>
                    {DOC_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-1 flex-wrap gap-2">
              <button
                type="button"
                onClick={() => cameraRef.current?.click()}
                disabled={upload.isPending}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50 sm:flex-none"
              >
                <Camera className="h-4 w-4" /> Prendre une photo
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={upload.isPending}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-50 sm:flex-none"
              >
                <Paperclip className="h-4 w-4" /> Choisir un fichier
              </button>
            </div>
          </div>
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              void send(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,application/pdf"
            className="hidden"
            onChange={(e) => {
              void send(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <p className="mt-2 text-xs text-zinc-500">Photo JPEG / PNG ou PDF, 10 Mo au maximum. La pièce reste privée à l’école.</p>
          {upload.isPending && (
            <p className="mt-2 inline-flex items-center gap-2 text-xs font-medium text-emerald-700">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Envoi en cours…
            </p>
          )}
          {error && <p className="mt-2 text-xs font-medium text-rose-600">{error}</p>}
        </div>
      )}

      {attachments.length === 0 ? (
        <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-3 text-sm text-amber-800">
          <ImageIcon className="h-4 w-4 shrink-0" aria-hidden />
          Aucune pièce justificative pour l’instant.
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {attachments.map((a) => (
            <AttachmentPreview
              key={a.id}
              requestId={requestId}
              attachment={a}
              removing={remove.isPending && remove.variables?.attachmentId === a.id}
              onRemove={
                canRemove
                  ? () =>
                      remove.mutate(
                        { id: requestId, attachmentId: a.id },
                        { onError: (e) => setError(getApiErrorMessage(e)) },
                      )
                  : undefined
              }
            />
          ))}
        </ul>
      )}
    </div>
  )
}
