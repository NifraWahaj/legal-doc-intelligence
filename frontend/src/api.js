// Thin API client. Requests go through the Vite dev proxy (/api -> :8000),
// or set VITE_API_BASE for a deployed backend.
const BASE = import.meta.env.VITE_API_BASE || ''

async function handle(res) {
  if (!res.ok) {
    let detail = `Request failed (${res.status})`
    try {
      const data = await res.json()
      if (data.detail) detail = data.detail
    } catch {
      /* ignore */
    }
    throw new Error(detail)
  }
  return res.json()
}

export function listDocuments() {
  return fetch(`${BASE}/api/documents`).then(handle)
}

export function uploadDocument(file, onProgress) {
  // XHR so we get upload progress events.
  return new Promise((resolve, reject) => {
    const form = new FormData()
    form.append('file', file)
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${BASE}/api/documents/upload`)
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100))
      }
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(JSON.parse(xhr.responseText))
      } else {
        let detail = `Upload failed (${xhr.status})`
        try {
          detail = JSON.parse(xhr.responseText).detail || detail
        } catch {
          /* ignore */
        }
        reject(new Error(detail))
      }
    }
    xhr.onerror = () => reject(new Error('Network error during upload'))
    xhr.send(form)
  })
}

export function deleteDocument(id) {
  return fetch(`${BASE}/api/documents/${id}`, { method: 'DELETE' }).then(handle)
}

export function runQuery({ question, document_ids }) {
  return fetch(`${BASE}/api/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, document_ids }),
  }).then(handle)
}

export function getHistory() {
  return fetch(`${BASE}/api/query/history`).then(handle)
}
