# Model Card — FilmLab Scan Quality Assessment Pipeline

## Intended Use
Assist Film Lab technicians during the `QC` darkroom stage with explainable exposure, contrast, and sharpness diagnostics on **explicitly consented** film scans.

## Technical Separation (Honesty Guarantee)
1. **Implemented Today (`HEURISTIC_IMAGE_PROCESSING`)**: Classical luminance mean, RMS contrast, and adjacent-pixel gradient sharpness proxy. **NOT** a deep learning model.
2. **ONNX Runtime Deep Learning Inference (`ONNX_MODEL_INFERENCE`)**: Interface ready for Node.js ONNX inference; currently **`NOT_EVALUATED`** because no labeled real film-scan dust/scratch dataset or trained `.onnx` weights exist yet.

## Privacy & Ethical Constraints
- Enforces `aiConsent === true` before processing any scan.
- Private customer scans are never stored for model training without explicit opt-in consent.
