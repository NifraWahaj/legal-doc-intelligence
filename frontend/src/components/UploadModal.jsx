import { useRef, useState } from 'react'
import { uploadDocument } from '../api'

// Modal for uploading one or multiple PDFs, with per-file progress.
export default function UploadModal({ onClose, onUploaded }) {
  const inputRef = useRef(null)
  const [queue, setQueue] = useState([]) // {file, status, progress, error}
  const [dragOver, setDragOver] = useState(false)
  const [busy, setBusy] = useState(false)

  const MAX_BYTES = 50 * 1024 * 1024

  function addFiles(fileList) {
    const files = Array.from(fileList).filter((f) =>
      f.name.toLowerCase().endsWith('.pdf')
    )
    setQueue((q) => [
      ...q,
      ...files.map((file) => ({
        file,
        status: file.size > MAX_BYTES ? 'error' : 'pending',
        progress: 0,
        error: file.size > MAX_BYTES ? 'Exceeds 50MB limit' : null,
      })),
    ])
  }

  async function startUpload() {
    setBusy(true)
    // Snapshot indices of items still to upload.
    for (let i = 0; i < queue.length; i++) {
      const item = queue[i]
      if (item.status !== 'pending') continue
      setQueue((q) =>
        q.map((it, idx) => (idx === i ? { ...it, status: 'uploading' } : it))
      )
      try {
        await uploadDocument(item.file, (pct) => {
          setQueue((q) =>
            q.map((it, idx) => (idx === i ? { ...it, progress: pct } : it))
          )
        })
        setQueue((q) =>
          q.map((it, idx) =>
            idx === i ? { ...it, status: 'done', progress: 100 } : it
          )
        )
        onUploaded?.()
      } catch (err) {
        setQueue((q) =>
          q.map((it, idx) =>
            idx === i ? { ...it, status: 'error', error: err.message } : it
          )
        )
      }
    }
    setBusy(false)
  }

  const hasPending = queue.some((it) => it.status === 'pending')

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-border bg-panel p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-100">
            Upload documents
          </h2>
          <button
            onClick={onClose}
            className="text-slate-500 hover:text-slate-200"
          >
            <svg
              viewBox="0 0 20 20"
              fill="none"
              className="h-4 w-4"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path
                d="M5 5l10 10M15 5 5 15"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragOver(false)
            addFiles(e.dataTransfer.files)
          }}
          onClick={() => inputRef.current?.click()}
          className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition ${
            dragOver
              ? 'border-accent bg-accent/10'
              : 'border-border hover:border-accent/60'
          }`}
        >
          <p className="text-sm text-slate-300">
            Drag &amp; drop PDFs here, or click to browse
          </p>
          <p className="mt-1 text-xs text-slate-500">
            PDF only · up to 50MB each
          </p>
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf"
            multiple
            className="hidden"
            onChange={(e) => addFiles(e.target.files)}
          />
        </div>

        {queue.length > 0 && (
          <div className="mt-4 max-h-56 space-y-2 overflow-y-auto">
            {queue.map((it, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-border bg-panel2 p-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate text-slate-200">
                    {it.file.name}
                  </span>
                  <span
                    className={
                      it.status === 'done'
                        ? 'text-emerald-400'
                        : it.status === 'error'
                          ? 'text-rose-400'
                          : 'text-slate-400'
                    }
                  >
                    {it.status === 'done'
                      ? 'Done'
                      : it.status === 'error'
                        ? it.error
                        : it.status === 'uploading'
                          ? `${it.progress}%`
                          : 'Ready'}
                  </span>
                </div>
                {(it.status === 'uploading' || it.status === 'done') && (
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-700/50">
                    <div
                      className="h-full rounded-full bg-accent transition-all"
                      style={{ width: `${it.progress}%` }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded-lg border border-border px-3 py-1.5 text-sm text-slate-300 hover:bg-panel2"
          >
            Close
          </button>
          <button
            onClick={startUpload}
            disabled={!hasPending || busy}
            className="rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-white transition hover:bg-accent2 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? 'Uploading…' : 'Upload'}
          </button>
        </div>
      </div>
    </div>
  )
}
