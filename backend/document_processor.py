"""PDF parsing and chunking.

Text is extracted page-by-page with PyMuPDF so that every chunk can be
attributed to an exact page number. Each page is then split into
overlapping, token-sized chunks with LangChain's text splitter.
"""
from typing import Dict, List

import fitz  # PyMuPDF
from langchain_text_splitters import RecursiveCharacterTextSplitter

CHUNK_SIZE_TOKENS = 500
CHUNK_OVERLAP_TOKENS = 50

# Token-aware splitter (uses tiktoken under the hood). Splitting per page keeps
# page attribution exact at the cost of not spanning page boundaries.
_splitter = RecursiveCharacterTextSplitter.from_tiktoken_encoder(
    chunk_size=CHUNK_SIZE_TOKENS,
    chunk_overlap=CHUNK_OVERLAP_TOKENS,
    separators=["\n\n", "\n", ". ", " ", ""],
)


def extract_pages(pdf_path: str) -> List[str]:
    """Return a list of page texts (index 0 == page 1)."""
    pages: List[str] = []
    with fitz.open(pdf_path) as doc:
        for page in doc:
            pages.append(page.get_text("text"))
    return pages


def chunk_document(pdf_path: str, document_id: str, filename: str) -> Dict:
    """Parse and chunk a PDF.

    Returns a dict with the parallel lists ChromaDB needs plus a page count:
    {ids, documents, metadatas, page_count}
    """
    pages = extract_pages(pdf_path)

    ids: List[str] = []
    documents: List[str] = []
    metadatas: List[Dict] = []

    chunk_index = 0
    for page_number, page_text in enumerate(pages, start=1):
        if not page_text or not page_text.strip():
            continue
        for piece in _splitter.split_text(page_text):
            piece = piece.strip()
            if not piece:
                continue
            ids.append(f"{document_id}-{chunk_index}")
            documents.append(piece)
            metadatas.append(
                {
                    "document_id": document_id,
                    "filename": filename,
                    "page": page_number,
                    "chunk_index": chunk_index,
                }
            )
            chunk_index += 1

    return {
        "ids": ids,
        "documents": documents,
        "metadatas": metadatas,
        "page_count": len(pages),
    }
