function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

// Document library: upload button, filter, and the document list.
export default function Sidebar({
  documents,
  loading,
  selectedIds,
  onToggleSelect,
  onSelectAll,
  onDelete,
  onOpenUpload,
}) {
  const allSelected = selectedIds.length === 0

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-r border-border bg-panel2">
      <div className="border-b border-border p-4">
        <h1 className="text-sm font-semibold text-slate-100">
          Legal Document Intelligence
        </h1>
        <p className="mt-0.5 text-xs text-slate-500">
          Cited answers from your PDFs
        </p>
      </div>

      <div className="p-3">
        <button
          onClick={onOpenUpload}
          className="w-full rounded-lg bg-accent px-3 py-2 text-sm font-medium text-white transition hover:bg-accent2"
        >
          + Upload document
        </button>
      </div>

      <div className="px-3 pb-2">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Library ({documents.length})
          </span>
          <button
            onClick={onSelectAll}
            className={`text-xs transition ${
              allSelected ? 'text-accent2' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            Query all
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto px-3 pb-4">
        {loading && (
          <>
            <div className="skeleton h-14 rounded-lg" />
            <div className="skeleton h-14 rounded-lg" />
          </>
        )}

        {!loading && documents.length === 0 && (
          <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-slate-500">
            No documents yet. Upload a PDF to get started.
          </div>
        )}

        {!loading &&
          documents.map((doc) => {
            const active = selectedIds.includes(doc.id)
            return (
              <div
                key={doc.id}
                onClick={() => onToggleSelect(doc.id)}
                className={`group cursor-pointer rounded-lg border p-3 transition ${
                  active
                    ? 'border-accent bg-accent/10'
                    : 'border-border bg-panel hover:border-accent/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-100">
                      {doc.filename}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {doc.pages} pages · {doc.chunks} chunks ·{' '}
                      {formatSize(doc.size_bytes)}
                    </p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      onDelete(doc)
                    }}
                    title="Delete document"
                    className="shrink-0 rounded p-1 text-slate-600 opacity-0 transition hover:bg-rose-500/15 hover:text-rose-400 group-hover:opacity-100"
                  >
                    <svg
                      viewBox="0 0 20 20"
                      fill="none"
                      className="h-4 w-4"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    >
                      <path
                        d="M4 6h12M8 6V4.5A1.5 1.5 0 0 1 9.5 3h1A1.5 1.5 0 0 1 12 4.5V6m-6.5 0 .6 9.4A1.5 1.5 0 0 0 7.6 17h4.8a1.5 1.5 0 0 0 1.5-1.6L14.5 6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                </div>
              </div>
            )
          })}
      </div>

      <div className="border-t border-border p-3 text-[11px] leading-relaxed text-slate-600">
        {selectedIds.length === 0
          ? 'Querying across all documents'
          : `Querying ${selectedIds.length} selected document${
              selectedIds.length > 1 ? 's' : ''
            }`}
      </div>
    </aside>
  )
}
