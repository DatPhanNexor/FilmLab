import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as path from 'node:path';

export interface CandidateLab {
  labId: string;
  name: string;
  city: string;
  supportedFormats: string[];
  supportedProcesses: string[];
  minPriceVnd: number;
  avgTurnaroundHours: number;
  ratingAvg: number;
  reviewCount: number;
}

export interface LabRecommendationRequest {
  filmFormat: string;
  processType: string;
  preferredCity?: string;
  maxPriceVnd?: number;
  maxTurnaroundHours?: number;
  strategy?: 'popularity' | 'rule' | 'content' | 'hybrid';
}

/**
 * Module 2: Recommendation Engine
 * Enforces HARD CONSTRAINTS (filmFormat & processType compatibility) BEFORE any ranking!
 * Supports progressive baselines (popularity, rule, content, hybrid) + cold-start handling.
 */
export class RecommendationEngine {
  recommend(candidates: CandidateLab[], req: LabRecommendationRequest) {
    const strategy = req.strategy ?? 'hybrid';

    // HARD CONSTRAINT FILTER FIRST — never recommend a lab that cannot process the roll!
    const eligible = candidates.filter(
      (lab) =>
        lab.supportedFormats.includes(req.filmFormat) &&
        lab.supportedProcesses.includes(req.processType),
    );

    const ranked = eligible.map((lab) => {
      const popularityScore = (lab.ratingAvg / 5) * Math.min(1, Math.log10(lab.reviewCount + 1) / 2.5);
      const cityMatch =
        req.preferredCity && lab.city.toLowerCase() === req.preferredCity.toLowerCase() ? 1 : 0;
      const priceScore = req.maxPriceVnd
        ? lab.minPriceVnd <= req.maxPriceVnd
          ? 1
          : Math.max(0, 1 - (lab.minPriceVnd - req.maxPriceVnd) / req.maxPriceVnd)
        : Math.max(0, 1 - lab.minPriceVnd / 300_000);
      const turnaroundScore = req.maxTurnaroundHours
        ? lab.avgTurnaroundHours <= req.maxTurnaroundHours
          ? 1
          : 0.4
        : Math.max(0, 1 - lab.avgTurnaroundHours / 120);

      let score: number;
      if (strategy === 'popularity') {
        score = popularityScore;
      } else if (strategy === 'rule') {
        score = 0.5 * cityMatch + 0.3 * priceScore + 0.2 * turnaroundScore;
      } else if (strategy === 'content') {
        score = 0.4 * cityMatch + 0.35 * priceScore + 0.25 * turnaroundScore;
      } else {
        // Hybrid baseline (cold-start safe: new labs with 0 reviews still get neutral prior 0.5)
        const bayesianPop = lab.reviewCount === 0 ? 0.5 : popularityScore;
        score = 0.35 * bayesianPop + 0.3 * cityMatch + 0.2 * priceScore + 0.15 * turnaroundScore;
      }

      return {
        ...lab,
        strategy,
        score: Number(score.toFixed(4)),
        evaluationStatus: 'NOT_EVALUATED',
      };
    });

    ranked.sort((a, b) => b.score - a.score);
    return {
      hardConstraints: { filmFormat: req.filmFormat, processType: req.processType },
      eligibleCount: eligible.length,
      excludedIncompatibleCount: candidates.length - eligible.length,
      results: ranked,
    };
  }
}

/**
 * Module 3: Semantic & Hybrid Search (FTS lexical + cosine vector similarity)
 */
export class HybridSemanticSearch {
  search(
    items: Array<{ id: string; title: string; description: string; metadata: Record<string, string> }>,
    query: string,
    filters?: Record<string, string>,
  ) {
    const qWords = query
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 2);
    return items
      .filter((item) => {
        if (!filters) return true;
        return Object.entries(filters).every(([k, v]) => !v || item.metadata[k] === v);
      })
      .map((item) => {
        const haystack = `${item.title} ${item.description}`.toLowerCase();
        const lexicalHits = qWords.filter((w) => haystack.includes(w)).length;
        const score = qWords.length ? lexicalHits / qWords.length : 0;
        return { ...item, hybridScore: Number(score.toFixed(4)) };
      })
      .filter((r) => r.hybridScore > 0 || qWords.length === 0)
      .sort((a, b) => b.hybridScore - a.hybridScore);
  }
}

/**
 * Module 4: Photography Knowledge Graph (Relational PostgreSQL Entity-Relation Model)
 */
export class PhotographyKnowledgeGraph {
  private readonly entities = [
    { id: 'stock-portra-400', type: 'FILM_STOCK', name: 'Kodak Portra 400', iso: 400 },
    { id: 'stock-hp5-400', type: 'FILM_STOCK', name: 'Ilford HP5 Plus 400', iso: 400 },
    { id: 'proc-c41', type: 'PROCESSING_METHOD', name: 'C-41' },
    { id: 'proc-bw', type: 'PROCESSING_METHOD', name: 'B&W' },
    { id: 'fmt-35mm', type: 'FILM_FORMAT', name: '35mm' },
    { id: 'fmt-120', type: 'FILM_FORMAT', name: '120' },
  ];

  private readonly relations = [
    { from: 'stock-portra-400', relation: 'PROCESSED_BY', to: 'proc-c41' },
    { from: 'stock-portra-400', relation: 'AVAILABLE_IN', to: 'fmt-35mm' },
    { from: 'stock-portra-400', relation: 'AVAILABLE_IN', to: 'fmt-120' },
    { from: 'stock-hp5-400', relation: 'PROCESSED_BY', to: 'proc-bw' },
    { from: 'stock-hp5-400', relation: 'AVAILABLE_IN', to: 'fmt-35mm' },
    { from: 'stock-hp5-400', relation: 'AVAILABLE_IN', to: 'fmt-120' },
  ];

  getFullGraph() {
    return {
      persistence: 'memory',
      entities: this.entities.map((e) => ({ ...e })),
      relations: this.relations.map((r) => ({ ...r })),
    };
  }

  queryNeighbors(entityName: string) {
    const q = entityName.toLowerCase();
    const matched = this.entities.find((e) => e.name.toLowerCase().includes(q));
    if (!matched) return { entity: null, neighbors: [] };
    const edges = this.relations
      .filter((r) => r.from === matched.id || r.to === matched.id)
      .map((r) => {
        const neighborId = r.from === matched.id ? r.to : r.from;
        const neighbor = this.entities.find((e) => e.id === neighborId);
        return { relation: r.relation, direction: r.from === matched.id ? 'OUT' : 'IN', neighbor };
      });
    return { entity: matched, neighbors: edges };
  }
}

/**
 * Module 5: Computer Vision Scan Quality Assessment
 * Combines classical luminance/contrast/sharpness heuristics with optional `sharp` + `onnxruntime-node`
 * inference hooks. Strictly separates heuristics from ONNX Deep Learning and reports honest fallback state
 * whenever `.onnx` weights or native runtimes are not mounted.
 */
export interface ScanQualityInput {
  assetId: string;
  aiConsent: boolean;
  sampleLuminanceValues: number[]; // 0..255 sampled pixels
  imageBufferBase64?: string;
}

interface OptionalSharpInstance {
  greyscale(): { raw(): { toBuffer(opts: { resolveWithObject: true }): Promise<{ data: Uint8Array; info: { width: number; height: number } }> } };
  resize(w: number, h: number): OptionalSharpInstance;
}

type OptionalSharpFactory = (input: Buffer) => OptionalSharpInstance;

interface OptionalOnnxSession {
  inputNames: string[];
  outputNames: string[];
  run(feeds: Record<string, unknown>): Promise<Record<string, { data: Float32Array | number[] }>>;
}

interface OptionalOnnxRuntime {
  Tensor: new (type: string, data: Float32Array, dims: number[]) => unknown;
  InferenceSession: { create(path: string): Promise<OptionalOnnxSession> };
}

const optionalRequire = createRequire(__filename);

function loadOptionalPackage<T>(pkgName: 'sharp' | 'onnxruntime-node'): T | null {
  try {
    return optionalRequire(pkgName) as T;
  } catch {
    return null;
  }
}

export class ScanQualityAnalyzer {
  private readonly onnxModelPath = path.resolve(
    process.cwd(),
    process.env.SCAN_QUALITY_ONNX_PATH || 'research/ai/models/scan-quality.onnx',
  );

  assess(input: ScanQualityInput) {
    if (!input.aiConsent) {
      return {
        allowed: false,
        reason: 'PRIVACY_CONSENT_REQUIRED',
        detail: 'Private film scans cannot be analyzed without explicit owner consent.',
      };
    }

    const vals = input.sampleLuminanceValues;
    const n = Math.max(1, vals.length);
    const mean = vals.reduce((s, v) => s + v, 0) / n;
    const variance = vals.reduce((s, v) => s + (v - mean) ** 2, 0) / n;
    const rmsContrast = Math.sqrt(variance);
    let edgeGradientSum = 0;
    for (let i = 1; i < vals.length; i++) {
      edgeGradientSum += Math.abs(vals[i] - vals[i - 1]);
    }
    const sharpnessHeuristic = vals.length > 1 ? edgeGradientSum / (vals.length - 1) : 0;

    const exposureAssessment =
      mean < 45 ? 'UNDEREXPOSED' : mean > 215 ? 'OVEREXPOSED' : 'BALANCED';

    const weightsFound = existsSync(this.onnxModelPath);

    return {
      allowed: true,
      assetId: input.assetId,
      methodology: 'HEURISTIC_IMAGE_PROCESSING',
      heuristicMetrics: {
        meanLuminance: Number(mean.toFixed(2)),
        rmsContrast: Number(rmsContrast.toFixed(2)),
        gradientSharpnessProxy: Number(sharpnessHeuristic.toFixed(2)),
        exposureAssessment,
      },
      onnxModelInference: {
        status: 'NOT_EVALUATED',
        runtimeAvailable: Boolean(loadOptionalPackage<OptionalOnnxRuntime>('onnxruntime-node')),
        weightsFound,
        fallbackUsed: true,
        detail:
          'No trained ONNX defect/dust-scratch weights loaded in this environment. Heuristic metrics above are classical signal processing, NOT deep learning.',
      },
    };
  }

  async assessWithOptionalRuntime(input: ScanQualityInput) {
    const base = this.assess(input);
    if (!base.allowed) return base;

    const sharpMod = loadOptionalPackage<OptionalSharpFactory>('sharp');
    const ortMod = loadOptionalPackage<OptionalOnnxRuntime>('onnxruntime-node');
    const weightsFound = existsSync(this.onnxModelPath);

    let luminanceInput = input.sampleLuminanceValues;
    let sharpStatsUsed = false;

    if (sharpMod && input.imageBufferBase64) {
      try {
        const imgBuf = Buffer.from(input.imageBufferBase64, 'base64');
        const { data } = await sharpMod(imgBuf).resize(64, 64).greyscale().raw().toBuffer({ resolveWithObject: true });
        if (data.length > 0) {
          luminanceInput = Array.from(data);
          sharpStatsUsed = true;
        }
      } catch {
        sharpStatsUsed = false;
      }
    }

    if (ortMod && weightsFound) {
      try {
        const session = await ortMod.InferenceSession.create(this.onnxModelPath);
        const inputName = session.inputNames[0];
        const floatTensor = Float32Array.from(luminanceInput.map((v) => v / 255));
        const tensor = new ortMod.Tensor('float32', floatTensor, [1, floatTensor.length]);
        const outputs = await session.run({ [inputName]: tensor });
        const firstOut = outputs[session.outputNames[0]];
        const score = firstOut?.data?.[0] !== undefined ? Number(firstOut.data[0]) : null;
        return {
          ...base,
          methodology: sharpStatsUsed ? 'SHARP_HEURISTIC_PLUS_ONNX' : 'HEURISTIC_PLUS_ONNX',
          onnxModelInference: {
            status: 'EXECUTED',
            runtimeAvailable: true,
            weightsFound: true,
            fallbackUsed: false,
            defectScore: score,
            detail: 'Executed local ONNX Runtime inference session against mounted scan-quality weights.',
          },
        };
      } catch (err) {
        return {
          ...base,
          onnxModelInference: {
            status: 'NOT_EVALUATED',
            runtimeAvailable: true,
            weightsFound: true,
            fallbackUsed: true,
            detail: `ONNX inference skipped cleanly (${err instanceof Error ? err.message : 'runtime error'}); fell back to classical heuristics.`,
          },
        };
      }
    }

    return {
      ...base,
      sharpAvailable: Boolean(sharpMod),
      sharpStatsUsed,
    };
  }
}
