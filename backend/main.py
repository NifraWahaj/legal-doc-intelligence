"""FastAPI entrypoint for the Legal Document Intelligence Platform."""
import json
import os
import uuid
from datetime import datetime, timezone
from typing import Dict, List

from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from document_processor import chunk_document
from models import (
    DocumentMeta,
    QueryHistoryItem,
    QueryRequest,
    QueryResponse,
    UploadResponse,
)
from rag_pipeline import RagPipeline
from vector_store import VectorStore

load_dotenv()

UPLOAD_DIR = os.getenv("UPLOAD_DIR", "./uploads")
CHROMA_DIR = os.getenv("CHROMA_DIR", "./chroma_db")
MAX_UPLOAD_BYTES = 50 * 1024 * 1024  # 50 MB

os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(CHROMA_DIR, exist_ok=True)

# A small JSON manifest tracks document metadata alongside the vector store.
MANIFEST_PATH = os.path.join(UPLOAD_DIR, "documents.json")

app = FastAPI(title="Legal Document Intelligence Platform", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

vector_store = VectorStore(CHROMA_DIR)
pipeline = RagPipeline(vector_store)

# Session-scoped query history (in-memory).
query_history: List[Dict] = []


# --- manifest helpers ---------------------------------------------------
def _load_manifest() -> Dict[str, Dict]:
    if not os.path.exists(MANIFEST_PATH):
        return {}
    try:
        with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    except (json.JSONDecodeError, OSError):
        return {}


def _save_manifest(manifest: Dict[str, Dict]) -> None:
    with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/documents/upload", response_model=UploadResponse)
async def upload_document(file: UploadFile = File(...)):
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")

    document_id = str(uuid.uuid4())
    safe_name = os.path.basename(file.filename)
    stored_path = os.path.join(UPLOAD_DIR, f"{document_id}.pdf")

    # Stream to disk while enforcing the size cap.
    size = 0
    try:
        with open(stored_path, "wb") as out:
            while chunk := await file.read(1024 * 1024):
                size += len(chunk)
                if size > MAX_UPLOAD_BYTES:
                    out.close()
                    os.remove(stored_path)
                    raise HTTPException(
                        status_code=413,
                        detail="File exceeds the 50MB limit.",
                    )
                out.write(chunk)
    except HTTPException:
        raise
    except Exception as exc:
        if os.path.exists(stored_path):
            os.remove(stored_path)
        raise HTTPException(status_code=500, detail=f"Failed to save file: {exc}")

    # Parse, chunk, embed, store.
    try:
        chunked = chunk_document(stored_path, document_id, safe_name)
    except Exception as exc:
        if os.path.exists(stored_path):
            os.remove(stored_path)
        raise HTTPException(status_code=422, detail=f"Failed to parse PDF: {exc}")

    if not chunked["ids"]:
        os.remove(stored_path)
        raise HTTPException(
            status_code=422,
            detail="No extractable text found. Is this a scanned/image-only PDF?",
        )

    vector_store.add_chunks(
        ids=chunked["ids"],
        documents=chunked["documents"],
        metadatas=chunked["metadatas"],
    )

    meta = DocumentMeta(
        id=document_id,
        filename=safe_name,
        pages=chunked["page_count"],
        chunks=len(chunked["ids"]),
        size_bytes=size,
        uploaded_at=datetime.now(timezone.utc).isoformat(),
    )

    manifest = _load_manifest()
    manifest[document_id] = meta.model_dump()
    _save_manifest(manifest)

    return UploadResponse(document=meta, message="Document processed successfully.")


@app.get("/api/documents", response_model=List[DocumentMeta])
def list_documents():
    manifest = _load_manifest()
    docs = [DocumentMeta(**m) for m in manifest.values()]
    docs.sort(key=lambda d: d.uploaded_at, reverse=True)
    return docs


@app.delete("/api/documents/{document_id}")
def delete_document(document_id: str):
    manifest = _load_manifest()
    if document_id not in manifest:
        raise HTTPException(status_code=404, detail="Document not found.")

    vector_store.delete_document(document_id)

    stored_path = os.path.join(UPLOAD_DIR, f"{document_id}.pdf")
    if os.path.exists(stored_path):
        os.remove(stored_path)

    del manifest[document_id]
    _save_manifest(manifest)
    return {"message": "Document deleted.", "id": document_id}


@app.post("/api/query", response_model=QueryResponse)
def query(req: QueryRequest):
    if not req.question or not req.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    manifest = _load_manifest()
    if not manifest:
        raise HTTPException(
            status_code=400,
            detail="No documents uploaded yet. Upload a PDF first.",
        )

    try:
        result = pipeline.answer(
            question=req.question.strip(),
            document_ids=req.document_ids,
            top_k=req.top_k,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Query failed: {exc}")

    query_history.append(
        {
            "query_id": result["query_id"],
            "question": result["question"],
            "answer": result["answer"],
            "confidence": result["confidence"],
            "document_ids": req.document_ids,
            "created_at": result["created_at"],
        }
    )
    return QueryResponse(**result)


@app.get("/api/query/history", response_model=List[QueryHistoryItem])
def get_history():
    return [QueryHistoryItem(**h) for h in reversed(query_history)]


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
