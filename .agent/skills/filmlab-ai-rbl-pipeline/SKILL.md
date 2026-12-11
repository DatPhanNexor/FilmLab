---
name: filmlab-ai-rbl-pipeline
description: Implement and benchmark all 5 FilmLab AI Research-Based Learning modules in NestJS AI Service: LangChain.js + Gemini + pgvector RAG, RecSys, Semantic Search, Knowledge Graph, and Sharp + ONNX Runtime Node.js CV.
---
# FilmLab AI & RBL Engineering Standard
1. **5 Modules Inside 1 AI Microservice (ackend/apps/ai)**:
   - **RAG Assistant**: Expert articles -> chunking -> embeddings -> Supabase pgvector retrieval -> Gemini API grounded answer with citations + prompt-injection guard.
   - **Recommendation Engine**: Content-Based + Community/Review-weighted Lab ranking (35mm/120, C-41/B&W/ECN-2/E-6, price, Haversine distance, verified reviews).
   - **Semantic Search**: Embeddings + PostgreSQL FTS hybrid search.
   - **Knowledge Graph**: PostgreSQL typed relations linking FilmStock -> ISO -> Process -> Camera -> Technique -> CompatibleLab.
   - **Computer Vision (Scan IQA)**: sharp for exposure/contrast stats + onnxruntime-node running an actual .onnx model for blur/scan-defect detection (with honest status flag if model weights are not mounted; never label pure sharp heuristics as ML).
2. **Reproducible RBL Benchmarks (esearch/)**: Scripts + labeled test sets reporting RAG citation accuracy/faithfulness, RecSys Precision@K / HitRate@K, Semantic Search Recall@K, and CV Precision / Recall / F1.
