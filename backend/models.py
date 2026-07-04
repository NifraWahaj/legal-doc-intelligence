"""Pydantic models for API requests and responses."""
from typing import List, Optional
from pydantic import BaseModel


class DocumentMeta(BaseModel):
    """Metadata describing an uploaded document."""
    id: str
    filename: str
    pages: int
    chunks: int
    size_bytes: int
    uploaded_at: str


class UploadResponse(BaseModel):
    document: DocumentMeta
    message: str


class Citation(BaseModel):
    """A single source passage backing an answer."""
    document_id: str
    filename: str
    page: int
    chunk_index: int
    quote: str
    score: float


class QueryRequest(BaseModel):
    question: str
    # Optional list of document IDs to restrict the search to.
    document_ids: Optional[List[str]] = None
    top_k: int = 5


class QueryResponse(BaseModel):
    answer: str
    citations: List[Citation]
    confidence: str  # high | medium | low
    question: str
    query_id: str
    created_at: str


class QueryHistoryItem(BaseModel):
    query_id: str
    question: str
    answer: str
    confidence: str
    document_ids: Optional[List[str]] = None
    created_at: str
