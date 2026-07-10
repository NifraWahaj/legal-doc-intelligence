"""RAG pipeline: retrieve -> re-rank -> generate.

1. Retrieve a wide candidate set from ChromaDB by embedding similarity.
2. Re-rank candidates with a cross-encoder (falls back to embedding score if
   the cross-encoder can't be loaded), keep the top_k.
3. Send the ranked excerpts + question to Groq with a strict, citation-only
   system prompt so the model never answers outside the provided context.
"""
import os
import uuid
from datetime import datetime, timezone
from typing import Dict, List, Optional

from langchain_groq import ChatGroq

from vector_store import VectorStore

SYSTEM_PROMPT = """You are a legal document analyst. Answer the user's question strictly based on the provided document excerpts.

Rules:
- Only use information from the provided context
- Always cite your sources by referencing the document name and page number
- If the answer is not found in the provided context, say "I could not find this information in the uploaded documents"
- Never hallucinate or make up information
- For comparison questions, explicitly reference both documents
- Be precise and professional in tone
"""

# Retrieve a wide net, then re-rank down to this many for the LLM.
CANDIDATE_POOL = 15


class RagPipeline:
    def __init__(self, vector_store: VectorStore):
        self.vs = vector_store
        self._reranker = None
        self._reranker_failed = False

        model_name = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
        api_key = os.getenv("GROQ_API_KEY")
        self.llm = ChatGroq(
            model=model_name,
            temperature=0.0,
            api_key=api_key,
        )

    # --- re-ranking -----------------------------------------------------
    @property
    def reranker(self):
        """Lazy-load a cross-encoder; disable gracefully if unavailable."""
        if self._reranker is None and not self._reranker_failed:
            try:
                from sentence_transformers import CrossEncoder

                self._reranker = CrossEncoder(
                    "cross-encoder/ms-marco-MiniLM-L-6-v2"
                )
            except Exception:
                self._reranker_failed = True
        return self._reranker

    def _rerank(self, question: str, hits: List[Dict], top_k: int) -> List[Dict]:
        if not hits:
            return []
        reranker = self.reranker
        if reranker is not None:
            pairs = [(question, h["text"]) for h in hits]
            try:
                scores = reranker.predict(pairs)
                # The MS MARCO cross-encoder outputs an unbounded ranking
                # logit (roughly -12..+12), not a probability — squashing it
                # through a raw sigmoid collapses most legit matches near 0.
                # Use it only to order candidates; the displayed relevance
                # score stays the embedding cosine similarity (bounded 0..1).
                for h, s in zip(hits, scores):
                    h["cross_encoder_score"] = float(s)
                hits = sorted(
                    hits, key=lambda h: h["cross_encoder_score"], reverse=True
                )
                return hits[:top_k]
            except Exception:
                pass
        # Fallback: embedding similarity ordering.
        hits = sorted(hits, key=lambda h: h["similarity"], reverse=True)
        return hits[:top_k]

    # --- confidence -----------------------------------------------------
    @staticmethod
    def _confidence(top_score: float) -> str:
        if top_score >= 0.6:
            return "high"
        if top_score >= 0.35:
            return "medium"
        return "low"

    # --- prompt ---------------------------------------------------------
    @staticmethod
    def _build_context(ranked: List[Dict]) -> str:
        blocks = []
        for i, h in enumerate(ranked, start=1):
            meta = h["metadata"]
            blocks.append(
                f"[Excerpt {i}] Document: {meta['filename']} | Page: {meta['page']}\n"
                f"{h['text']}"
            )
        return "\n\n".join(blocks)

    def answer(
        self,
        question: str,
        document_ids: Optional[List[str]] = None,
        top_k: int = 5,
    ) -> Dict:
        candidates = self.vs.query(
            question, top_k=CANDIDATE_POOL, document_ids=document_ids
        )
        ranked = self._rerank(question, candidates, top_k)

        created_at = datetime.now(timezone.utc).isoformat()
        query_id = str(uuid.uuid4())

        if not ranked:
            return {
                "answer": "I could not find this information in the uploaded documents",
                "citations": [],
                "confidence": "low",
                "question": question,
                "query_id": query_id,
                "created_at": created_at,
            }

        context = self._build_context(ranked)
        user_message = (
            f"Context from uploaded documents:\n\n{context}\n\n"
            f"Question: {question}"
        )

        response = self.llm.invoke(
            [
                ("system", SYSTEM_PROMPT),
                ("human", user_message),
            ]
        )
        answer_text = response.content if hasattr(response, "content") else str(response)

        citations = []
        for h in ranked:
            meta = h["metadata"]
            citations.append(
                {
                    "document_id": meta["document_id"],
                    "filename": meta["filename"],
                    "page": meta["page"],
                    "chunk_index": meta["chunk_index"],
                    "quote": h["text"],
                    "score": round(float(h["similarity"]), 4),
                }
            )

        top_score = max(h["similarity"] for h in ranked)
        return {
            "answer": answer_text.strip(),
            "citations": citations,
            "confidence": self._confidence(top_score),
            "question": question,
            "query_id": query_id,
            "created_at": created_at,
        }
