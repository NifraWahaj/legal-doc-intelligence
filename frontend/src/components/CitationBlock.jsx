import { useState } from 'react'

// A collapsible list of source passages backing an answer.
export default function CitationBlock({ citations }) {
  const [open, setOpen] = useState(false)

  if (!citations || citations.length === 0) return null

  return (
    <div className="mt-3 border-t border-border pt-3">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-slate-200 transition"
      >
        <span
          className={`inline-block transition-transform ${open ? 'rotate-90' : ''}`}
        >
          ▶
        </span>
        {citations.length} source{citations.length > 1 ? 's' : ''}
      </button>

      {open && (
        <div className="mt-3 space-y-3">
          {citations.map((c, i) => (
            <div
              key={i}
              className="rounded-lg border border-border bg-panel2 p-3"
            >
              <div className="mb-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                <span className="rounded bg-accent/15 px-2 py-0.5 font-medium text-accent2">
                  {c.filename}
                </span>
                <span className="rounded bg-slate-700/40 px-2 py-0.5">
                  Page {c.page}
                </span>
                <span className="text-slate-500">
                  relevance {(c.score * 100).toFixed(0)}%
                </span>
              </div>
              <blockquote className="border-l-2 border-accent/50 pl-3 text-sm leading-relaxed text-slate-300">
                “{c.quote}”
              </blockquote>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
