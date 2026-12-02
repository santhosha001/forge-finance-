import { useRef, useState, type ReactNode } from 'react'
import { FileText, Image as ImageIcon, Paperclip, Trash2 } from 'lucide-react'
import { useApp } from '../context/AppDataContext'
import type { Receipt } from '../types'
import { Button, IconButton } from './ui'

function fileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`
  return `${bytes} B`
}

const ACCEPT = 'image/png,image/jpeg,image/webp,application/pdf'

/** Turn a stored data URL into something a browser tab can open. */
function toOpenableUrl(url: string): string {
  if (!url.startsWith('data:')) return url
  const [header, payload] = url.split(',')
  const mime = header.slice(5).split(';')[0] || 'application/octet-stream'
  const binary = atob(payload)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return URL.createObjectURL(new Blob([bytes], { type: mime }))
}

function Shell({ children, busy, onPick }: { children: ReactNode; busy: boolean; onPick: () => void }) {
  return (
    <div className="sm:col-span-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-slate-800">Receipts</p>
          <p className="text-xs text-slate-500">Images or PDFs, up to 10 MB each. Only you can open them.</p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onPick} disabled={busy}>
          <Paperclip size={14} /> {busy ? 'Uploading…' : 'Attach file'}
        </Button>
      </div>
      {children}
    </div>
  )
}

/** Attach and manage receipts for one saved transaction. */
export function ReceiptsField({ transactionId }: { transactionId: string }) {
  const { data, addReceipt, removeReceipt, receiptLink } = useApp()
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const receipts = data.receipts.filter((receipt) => receipt.transactionId === transactionId)

  const upload = async (files: FileList | null) => {
    if (!files?.length) return
    setError('')
    setBusy(true)
    try {
      for (const file of Array.from(files)) await addReceipt(transactionId, file)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not attach that receipt')
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const open = async (receipt: Receipt) => {
    // Open the tab now so the click keeps its popup permission while the link loads.
    // `noopener` in the feature string would make window.open return null, so it is cleared instead.
    const tab = window.open('', '_blank')
    if (tab) tab.opener = null
    const url = await receiptLink(receipt)
    if (!url) {
      tab?.close()
      return
    }
    const target = toOpenableUrl(url)
    if (tab) tab.location.replace(target)
    else window.open(target, '_blank', 'noopener,noreferrer')
  }

  return (
    <Shell busy={busy} onPick={() => inputRef.current?.click()}>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPT}
        className="sr-only"
        onChange={(event) => void upload(event.target.files)}
      />
      {error ? <p className="mt-2 text-xs text-rose-600">{error}</p> : null}
      {receipts.length ? (
        <ul className="mt-3 divide-y divide-slate-200/70">
          {receipts.map((receipt) => (
            <li key={receipt.id} className="flex items-center gap-3 py-2">
              <span className="text-slate-400">
                {receipt.mimeType === 'application/pdf' ? <FileText size={16} /> : <ImageIcon size={16} />}
              </span>
              <button
                type="button"
                onClick={() => void open(receipt)}
                className="min-w-0 flex-1 truncate text-left text-sm text-slate-700 underline-offset-2 hover:text-blue-700 hover:underline"
              >
                {receipt.fileName}
              </button>
              <span className="shrink-0 text-xs text-slate-400">{fileSize(receipt.sizeBytes)}</span>
              <IconButton label={`Remove ${receipt.fileName}`} onClick={() => removeReceipt(receipt.id)}>
                <Trash2 size={14} />
              </IconButton>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-xs text-slate-400">No receipts attached yet.</p>
      )}
    </Shell>
  )
}

/** Stage files while the transaction itself has not been saved yet. */
export function PendingReceipts({ files, onChange }: { files: File[]; onChange: (files: File[]) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <Shell busy={false} onPick={() => inputRef.current?.click()}>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPT}
        className="sr-only"
        onChange={(event) => {
          const picked = Array.from(event.target.files ?? [])
          if (picked.length) onChange([...files, ...picked])
          event.target.value = ''
        }}
      />
      {files.length ? (
        <ul className="mt-3 divide-y divide-slate-200/70">
          {files.map((file, index) => (
            <li key={`${file.name}-${index}`} className="flex items-center gap-3 py-2">
              <span className="text-slate-400">
                {file.type === 'application/pdf' ? <FileText size={16} /> : <ImageIcon size={16} />}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm text-slate-700">{file.name}</span>
              <span className="shrink-0 text-xs text-slate-400">{fileSize(file.size)}</span>
              <IconButton
                label={`Remove ${file.name}`}
                onClick={() => onChange(files.filter((_, position) => position !== index))}
              >
                <Trash2 size={14} />
              </IconButton>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-xs text-slate-400">Attached when you save this transaction.</p>
      )}
    </Shell>
  )
}
