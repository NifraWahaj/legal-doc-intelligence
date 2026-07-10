# Legal Document Intelligence Platform

A RAG-powered platform to upload legal documents (contracts, NDAs, policies) and
interrogate them in plain English. Every answer cites **exact source passages
with page numbers**, so you can verify each response. Multi-document upload and
cross-document comparison queries are supported.

- **Frontend:** React + Vite + Tailwind CSS (dark theme)
- **Backend:** FastAPI (Python)
- **Vector store:** ChromaDB (local, in-process — no external service)
- **Embeddings:** `sentence-transformers` (`all-MiniLM-L6-v2`, runs locally, no API key)
- **Re-ranking:** cross-encoder (`ms-marco-MiniLM-L-6-v2`), with graceful fallback
- **LLM:** Groq API (`llama-3.3-70b-versatile`)
- **PDF parsing:** PyMuPDF (`fitz`)
- **RAG orchestration:** LangChain

---
## Demo

<video src="https://github.com/user-attachments/assets/98466bb0-a607-431f-955e-96464ee3b1d1
" controls autoplay loop muted width="100%">
</video>

Screen recording (no audio): Querying across multiple files, extracting cited source passages with page numbers, and viewing confidence metrics.


## Screenshots

**Ask questions across your whole document library:**

![Landing view — document library and chat](screenshots/legal-doc-intelligence-1.png)

**Every answer is grounded in exact source passages, with page numbers and a confidence badge:**

![Cited answer with expandable source passages](screenshots/legal-doc-intelligence-2.png)

---

## Architecture

```
                          ┌──────────────────────────────────────────┐
                          │            React + Vite (5173)            │
                          │  Sidebar · Chat · ResponseCard · Modal    │
                          └───────────────────┬──────────────────────┘
                                              │ HTTP (/api, CORS)
                                              ▼
                          ┌──────────────────────────────────────────┐
                          │              FastAPI (8000)               │
                          │  /documents/upload  /documents  /query    │
                          └───────┬───────────────────────┬──────────┘
                                  │                        │
            upload path           ▼                        ▼      query path
        ┌───────────────────────────────┐      ┌───────────────────────────────┐
        │  document_processor.py         │      │  rag_pipeline.py               │
        │  PyMuPDF → per-page text       │      │  1. retrieve top-15 (Chroma)   │
        │  → 500-tok chunks / 50 overlap │      │  2. cross-encoder re-rank → 5  │
        └──────────────┬────────────────┘      │  3. strict prompt → Groq LLM   │
                       │                         └──────────────┬────────────────┘
                       ▼  embed (MiniLM)                        │ embed query
        ┌───────────────────────────────────────────────────────▼──────────────┐
        │                       ChromaDB (local, persisted)                      │
        │        chunk text + metadata {filename, page, chunk_index, doc_id}     │
        └───────────────────────────────────────────────────────────────────────┘

     Local disk: ./uploads (PDFs)   ./chroma_db (vectors)
     External network: ONLY ranked text chunks + your question → Groq at answer time
```

**Pipeline:** PDFs are parsed page-by-page (so page numbers stay exact), split
into 500-token chunks with 50-token overlap, embedded locally, and stored in
ChromaDB with metadata. On a query, the top 15 chunks are retrieved, re-ranked
by a cross-encoder, and the best 5 are sent — with your question — to Groq under
a strict prompt that forbids answering outside the provided context.

---

## Project structure

```
legal-doc-intelligence/
├── backend/
│   ├── main.py                # FastAPI app + routes
│   ├── rag_pipeline.py        # retrieve → re-rank → Groq
│   ├── document_processor.py  # PyMuPDF parsing + chunking
│   ├── vector_store.py        # ChromaDB + local embeddings
│   ├── models.py              # Pydantic schemas
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/{Sidebar,ChatInterface,ResponseCard,CitationBlock,UploadModal}.jsx
│   │   ├── App.jsx
│   │   ├── api.js
│   │   ├── main.jsx
│   │   └── index.css
│   ├── package.json
│   └── vite.config.js
├── uploads/                   # uploaded PDFs (git-ignored)
├── chroma_db/                 # persisted vector store (git-ignored)
├── docker-compose.yml
└── README.md
```

---

## Setup — local dev (no Docker)

### Prerequisites
- Python 3.10+
- Node.js 18+
- A Groq API key → https://console.groq.com/keys

### 1. Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env               # then edit .env and set GROQ_API_KEY
uvicorn main:app --reload --port 8000
```

The first request downloads the embedding + re-ranking models (~100–150MB total,
cached afterward). Backend runs at **http://localhost:8000**
(docs at `/docs`).

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**. The Vite dev server proxies `/api` to the
backend on port 8000, so no extra config is needed.

---

## Setup — with Docker (backend only)

The backend (including in-process ChromaDB) runs in a container; the frontend
still runs with `npm run dev`.

```bash
# From the repo root, with GROQ_API_KEY exported or in a root .env file:
export GROQ_API_KEY=your_key_here
docker compose up --build
```

`./uploads` and `./chroma_db` are volume-mounted, so your documents and vector
index **persist across restarts**. Then start the frontend separately:

```bash
cd frontend && npm install && npm run dev
```

---

## Example questions

After uploading a contract or NDA, try:

- "What are the termination clauses and their notice periods?"
- "Summarize the confidentiality obligations."
- "What is the governing law and jurisdiction?"
- "Are there any auto-renewal or evergreen terms?"
- "What are the payment terms and late-payment penalties?"
- "What indemnification obligations does each party have?"

**Cross-document** (upload two or more, leave the filter on *Query all*):

- "Which document has stricter termination terms?"
- "Compare the confidentiality clauses across both agreements."
- "Which contract offers better liability protection?"

If the answer isn't in your documents, the assistant replies:
*"I could not find this information in the uploaded documents"* — it will not
make things up.

---

## API reference

| Method | Endpoint                     | Description                                   |
|--------|------------------------------|-----------------------------------------------|
| POST   | `/api/documents/upload`      | Upload a PDF (≤50MB); returns document metadata |
| GET    | `/api/documents`             | List all uploaded documents                   |
| DELETE | `/api/documents/{id}`        | Remove a document from library + vector store |
| POST   | `/api/query`                 | Ask a question; returns answer + citations + confidence |
| GET    | `/api/query/history`         | Session query history                         |
| GET    | `/api/health`                | Health check                                  |

**Confidence** is derived from the top re-ranked relevance score:
`high ≥ 0.60`, `medium ≥ 0.35`, else `low`.

---

## 🔒 Privacy

Your documents stay **on your machine**. PDFs are stored in local `./uploads`,
and all embedding, indexing, and retrieval happen locally via ChromaDB and
`sentence-transformers`. The **only** data that ever leaves your machine is the
handful of retrieved text chunks plus your question, sent to Groq at answer time
to generate the response. No documents, files, or full contents are uploaded to
any external server.
