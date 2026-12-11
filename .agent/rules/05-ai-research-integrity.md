---
description: Protects FilmLab AI services, private scan consent, Sharp vs ONNX disclosure, and RBL evaluation integrity.
---

# AI & Research Integrity

- Treat `backend/apps/ai/` and `research/ai/` as read-only unless explicitly authorized for AI backend/research tasks.
- Activate `.agent/skills/filmlab-research-integrity/SKILL.md` whenever viewing or touching AI UI views.
- Enforce explicit `aiConsent` disclosure on private scan quality UI; never fabricate confidence scores, model metrics, or evaluation results.
- Clearly distinguish Sharp deterministic heuristics (`HEURISTIC_IMAGE_PROCESSING`) from ONNX deep learning inference (`NOT_EVALUATED`).
