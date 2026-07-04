import CitationBlock from './CitationBlock'

const CONFIDENCE_STYLES = {
  high: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  medium: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  low: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
}

function ConfidenceBadge({ confidence }) {
  const style = CONFIDENCE_STYLES[confidence] || CONFIDENCE_STYLES.low
  return (
    <span
      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${style}`}
    >
      {confidence} confidence
    </span>
  )
}

// Renders one message: the user question and the assistant answer + citations.
export default function ResponseCard({ message }) {
  const isUser = message.role === 'user'

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-accent px-4 py-2.5 text-sm text-white shadow">
          {message.content}
        </div>
      </div>
    )
  }

  return (
    <div className="flex justify-start">
      <div className="w-full max-w-[90%] rounded-2xl rounded-bl-sm border border-border bg-panel px-4 py-3 shadow">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Analyst
          </span>
          {message.confidence && (
            <ConfidenceBadge confidence={message.confidence} />
          )}
        </div>
        <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-100">
          {message.content}
        </div>
        <CitationBlock citations={message.citations} />
      </div>
    </div>
  )
}

// Loading skeleton shown while a query is in flight.
export function ResponseSkeleton() {
  return (
    <div className="flex justify-start">
      <div className="w-full max-w-[90%] rounded-2xl rounded-bl-sm border border-border bg-panel px-4 py-3">
        <div className="skeleton mb-3 h-3 w-24 rounded" />
        <div className="skeleton mb-2 h-3 w-full rounded" />
        <div className="skeleton mb-2 h-3 w-[85%] rounded" />
        <div className="skeleton h-3 w-[60%] rounded" />
      </div>
    </div>
  )
}
