"""ChromaDB-backed vector store using local sentence-transformers embeddings.

Embeddings run entirely on-device (all-MiniLM-L6-v2); no data leaves the
machine at this stage. Chunk text is only sent to Groq later, at answer time.
"""
import os
import threading
from typing import Dict, List, Optional

import chromadb
from sentence_transformers import SentenceTransformer

EMBED_MODEL_NAME = "all-MiniLM-L6-v2"
COLLECTION_NAME = "legal_documents"


class VectorStore:
    def __init__(self, chroma_dir: str):
        os.makedirs(chroma_dir, exist_ok=True)
        self._client = chromadb.PersistentClient(path=chroma_dir)
        # Cosine space so distances map cleanly to a 0..1 similarity.
        self._collection = self._client.get_or_create_collection(
            name=COLLECTION_NAME,
            metadata={"hnsw:space": "cosine"},
        )
        self._lock = threading.Lock()
        # Loaded lazily on first use to keep startup fast.
        self._model: Optional[SentenceTransformer] = None

    @property
    def model(self) -> SentenceTransformer:
        if self._model is None:
            self._model = SentenceTransformer(EMBED_MODEL_NAME)
        return self._model

    def embed(self, texts: List[str]) -> List[List[float]]:
        vectors = self.model.encode(
            texts, normalize_embeddings=True, show_progress_bar=False
        )
        return vectors.tolist()

    def add_chunks(
        self,
        ids: List[str],
        documents: List[str],
        metadatas: List[Dict],
    ) -> None:
        if not ids:
            return
        embeddings = self.embed(documents)
        with self._lock:
            self._collection.add(
                ids=ids,
                documents=documents,
                metadatas=metadatas,
                embeddings=embeddings,
            )

    def query(
        self,
        question: str,
        top_k: int = 15,
        document_ids: Optional[List[str]] = None,
    ) -> List[Dict]:
        """Return candidate chunks ordered by embedding similarity.

        A `similarity` field (1 - cosine distance) is attached to each result.
        """
        query_embedding = self.embed([question])[0]

        where: Optional[Dict] = None
        if document_ids:
            where = {"document_id": {"$in": document_ids}}

        with self._lock:
            count = self._collection.count()
            if count == 0:
                return []
            result = self._collection.query(
                query_embeddings=[query_embedding],
                n_results=min(top_k, count),
                where=where,
                include=["documents", "metadatas", "distances"],
            )

        hits: List[Dict] = []
        docs = result.get("documents", [[]])[0]
        metas = result.get("metadatas", [[]])[0]
        dists = result.get("distances", [[]])[0]
        for doc, meta, dist in zip(docs, metas, dists):
            hits.append(
                {
                    "text": doc,
                    "metadata": meta,
                    "similarity": max(0.0, 1.0 - float(dist)),
                }
            )
        return hits

    def delete_document(self, document_id: str) -> None:
        with self._lock:
            self._collection.delete(where={"document_id": document_id})

    def document_ids(self) -> List[str]:
        with self._lock:
            data = self._collection.get(include=["metadatas"])
        seen = set()
        for meta in data.get("metadatas", []) or []:
            seen.add(meta.get("document_id"))
        return list(seen)
