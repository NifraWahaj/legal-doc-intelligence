import { useEffect, useRef, useState } from 'react'
import ResponseCard, { ResponseSkeleton } from './ResponseCard'

const SUGGESTIONS = [
  'What are the termination clauses?',
  'Summarize the confidentiality obligations.',
  'Which document has stricter termination terms?',
  'What is the governing law?',
]

// Main chat panel: message list, error banner, history, and input.
export default function ChatInterface({
  messages,
  loading,
  error,
  history,
  onSend,
  onRerun,
  hasDocuments,
}) {
  const [input, setInput] = useState('')
  const [showHistory, setShowHistory] = useState(false)
  const scrollRef = useRef(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    })
  }, [messages, loading])

  function submit(text) {
    const q = (text ?? input).trim()
    if (!q || loading) return
    onSend(q)
    setInput('')
  }

  return (
    <main className="flex h-full flex-1 flex-col bg-base">
      <div className="flex items-center justify-between border-b border-border px-5 py-3">
        <h2 className="text-sm font-semibold text-slate-200">Chat</h2>
        <button
          onClick={() => setShowHistory((s) => !s)}
          className="text-xs text-slate-500 hover:text-slate-300"
        >
          {showHistory ? 'Hide history' : `History (${history.length})`}
        </button>
      </div>

      {showHistory && history.length > 0 && (
        <div className="max-h-40 overflow-y-auto border-b border-border bg-panel2 px-5 py-2">
          {history.map((h) => (
            <button
              key={h.query_id}
              onClick={() => onRerun(h.question)}
              className="block w-full truncate py-1 text-left text-xs text-slate-400 hover:text-accent2"
              title={h.question}
            >
              ↻ {h.question}
            </button>
          ))}
        </div>
      )}

      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-5">
        {messages.length === 0 && !loading && (
          <div className="mx-auto mt-10 max-w-md text-center">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="mx-auto mb-3 h-9 w-9 text-accent2"
              stroke="currentColor"
              strokeWidth="1.4"
            >
              <path
                d="M12 3v18M12 3 6 6.5M12 3l6 3.5M4 7l3 6.5a3.2 3.2 0 0 0 6 0L10 7M14 7l3 6.5a3.2 3.2 0 0 0 6 0L20 7M4 21h16"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <h3 className="text-base font-medium text-slate-200">
              Ask your legal documents
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Every answer is grounded in exact passages with page numbers.
            </p>
            <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => submit(s)}
                  disabled={!hasDocuments}
                  className="rounded-lg border border-border bg-panel px-3 py-2 text-left text-xs text-slate-300 transition hover:border-accent/60 disabled:opacity-40"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <ResponseCard key={i} message={m} />
        ))}

        {loading && <ResponseSkeleton />}
      </div>

      {error && (
        <div className="mx-5 mb-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
          {error}
        </div>
      )}

      <div className="border-t border-border p-4">
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                submit()
              }
            }}
            rows={1}
            placeholder={
              hasDocuments
                ? 'Ask a question about your documents…'
                : 'Upload a document to start asking questions'
            }
            disabled={!hasDocuments || loading}
            className="max-h-40 flex-1 resize-none rounded-xl border border-border bg-panel px-4 py-3 text-sm text-slate-100 placeholder:text-slate-600 focus:border-accent focus:outline-none disabled:opacity-50"
          />
          <button
            onClick={() => submit()}
            disabled={!hasDocuments || loading || !input.trim()}
            className="rounded-xl bg-accent px-4 py-3 text-sm font-medium text-white transition hover:bg-accent2 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Send
          </button>
        </div>
        <p className="mt-1.5 text-[11px] text-slate-600">
          Enter to send · Shift+Enter for a new line
        </p>
      </div>
    </main>
  )
}
