import { useCallback, useEffect, useState } from 'react'
import Sidebar from './components/Sidebar'
import ChatInterface from './components/ChatInterface'
import UploadModal from './components/UploadModal'
import {
  deleteDocument,
  getHistory,
  listDocuments,
  runQuery,
} from './api'

export default function App() {
  const [documents, setDocuments] = useState([])
  const [docsLoading, setDocsLoading] = useState(true)
  const [selectedIds, setSelectedIds] = useState([]) // empty = all
  const [showUpload, setShowUpload] = useState(false)

  const [messages, setMessages] = useState([])
  const [queryLoading, setQueryLoading] = useState(false)
  const [error, setError] = useState(null)
  const [history, setHistory] = useState([])

  const refreshDocuments = useCallback(async () => {
    try {
      const docs = await listDocuments()
      setDocuments(docs)
      // Drop any selected IDs that no longer exist.
      setSelectedIds((ids) => ids.filter((id) => docs.some((d) => d.id === id)))
    } catch (e) {
      setError(e.message)
    } finally {
      setDocsLoading(false)
    }
  }, [])

  const refreshHistory = useCallback(async () => {
    try {
      setHistory(await getHistory())
    } catch {
      /* non-critical */
    }
  }, [])

  useEffect(() => {
    refreshDocuments()
    refreshHistory()
  }, [refreshDocuments, refreshHistory])

  function toggleSelect(id) {
    setSelectedIds((ids) =>
      ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]
    )
  }

  async function handleDelete(doc) {
    if (!window.confirm(`Delete "${doc.filename}"? This cannot be undone.`)) {
      return
    }
    try {
      await deleteDocument(doc.id)
      await refreshDocuments()
    } catch (e) {
      setError(e.message)
    }
  }

  async function handleSend(question) {
    setError(null)
    setMessages((m) => [...m, { role: 'user', content: question }])
    setQueryLoading(true)
    try {
      const res = await runQuery({
        question,
        document_ids: selectedIds.length ? selectedIds : null,
      })
      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          content: res.answer,
          citations: res.citations,
          confidence: res.confidence,
        },
      ])
      refreshHistory()
    } catch (e) {
      setError(e.message)
    } finally {
      setQueryLoading(false)
    }
  }

  const hasDocuments = documents.length > 0

  return (
    <div className="flex h-screen w-screen overflow-hidden">
      <Sidebar
        documents={documents}
        loading={docsLoading}
        selectedIds={selectedIds}
        onToggleSelect={toggleSelect}
        onSelectAll={() => setSelectedIds([])}
        onDelete={handleDelete}
        onOpenUpload={() => setShowUpload(true)}
      />

      <ChatInterface
        messages={messages}
        loading={queryLoading}
        error={error}
        history={history}
        onSend={handleSend}
        onRerun={handleSend}
        hasDocuments={hasDocuments}
      />

      {showUpload && (
        <UploadModal
          onClose={() => setShowUpload(false)}
          onUploaded={refreshDocuments}
        />
      )}
    </div>
  )
}
