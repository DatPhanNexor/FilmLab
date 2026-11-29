# AI RESEARCH METHODOLOGY & SCIENTIFIC HONESTY PROTOCOL — FILMLAB

**Phase:** Phase 2 (`backend/apps/ai` + `research/ai/`)
**Current Experimental Status:** **`NOT_EVALUATED`** (All 5 AI modules are architected for Phase 2 expansion after Phase 1 core quality gates pass).

---

## 1. Five Independent AI Research Modules (`backend/apps/ai/src/`)
1. **AI Assistant & RAG (`assistant/`, `rag/`, `knowledge-ingestion/`)**: Approved-only photography knowledge -> parsing -> chunking -> embeddings (`GEMINI_EMBEDDING_MODEL_ID` via env) -> `pgvector` retrieval -> grounded LLM generation (`GEMINI_MODEL_ID` via env) with explicit source citations, prompt-injection defense, and graceful degradation when API keys are absent.
2. **Recommendation System (`recommendation/`)**: Hard-constraint filtering (film format & process compatibility enforced BEFORE scoring) + progressive baselines (Popularity -> Rule-based -> Content-based -> Hybrid) + cold-start handling. Target metrics: `Precision@K`, `Recall@K`, `Hit Rate`, `NDCG@K` — currently **`NOT_EVALUATED`**.
3. **Semantic Search (`semantic-search/`)**: PostgreSQL Full-Text Search + `pgvector` cosine similarity + metadata filters + hybrid RRF ranking. Target metrics: `Recall@K`, `MRR`, `NDCG@K` — currently **`NOT_EVALUATED`**.
4. **Knowledge Graph (`knowledge-graph/`)**: PostgreSQL relational entity/edge graph connecting Film Stock, ISO, Camera, Lens, Format, Process, Lab, Scanning Technique, and Photography Topic.
5. **Computer Vision for Scan Quality Assessment (`computer-vision/`)**: Sharp preprocessing + explicit **Heuristic Quality Metrics** (luminance/exposure histogram, RMS contrast, Laplacian variance sharpness, noise estimation, color cast) cleanly separated from **ONNX Runtime Node.js Model Inference** (`onnxruntime-node`). Heuristic metrics will NEVER be mislabeled as Deep Learning.

---

## 2. Reproducibility & Anti-Fabrication Rules
- Every dataset in `research/ai/datasets/` must include a manifest, provenance, license, and explicit `SYNTHETIC` vs `REAL` tag.
- Fixed random seeds, logged configurations, raw prediction dumps, and automated evaluation scripts under `research/ai/evaluation/`.
- Zero fabricated accuracy, F1, NDCG, or latency benchmarks. Every unmeasured metric remains explicitly marked **`NOT_EVALUATED`**.
