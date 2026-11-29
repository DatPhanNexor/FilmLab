export interface AiGenerationRequest {
  systemPrompt: string;
  userPrompt: string;
  contextBlocks: Array<{ sourceId: string; sourceTitle: string; text: string }>;
}

export interface AiGenerationResult {
  answer: string;
  provider: 'gemini' | 'offline-grounded-fallback';
  modelId: string;
  degraded: boolean;
  reason?: string;
}

export interface AiEmbeddingResult {
  vector: number[];
  dimension: number;
  modelId: string;
  degraded: boolean;
  reason?: string;
}

export interface AiProviderPort {
  generateGroundedAnswer(req: AiGenerationRequest): Promise<AiGenerationResult>;
  generateEmbedding(text: string): Promise<AiEmbeddingResult>;
}

function scrubSecretsFromText(raw: string): string {
  return raw
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED]')
    .replace(/AQ\.[0-9A-Za-z_-]{20,}/g, '[REDACTED]')
    .replace(/sb_secret_[0-9A-Za-z_-]{12,}/g, '[REDACTED]')
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[REDACTED_TOKEN]');
}

function isPlaceholderCredential(val: string | undefined): boolean {
  if (!val) return true;
  const trimmed = val.trim();
  return (
    !trimmed ||
    trimmed.startsWith('CHANGE_ME') ||
    trimmed.includes('YOUR_') ||
    trimmed.length < 12
  );
}

function normalizeL2(vec: number[]): number[] {
  const norm = Math.sqrt(vec.reduce((sum, x) => sum + x * x, 0)) || 1;
  return vec.map((x) => Number((x / norm).toFixed(6)));
}

/**
 * Gemini Free-Tier-first AI Provider with strict anti-paid-fallback enforcement,
 * bounded per-minute client quota guard, exponential backoff on 429/503,
 * and honest extractive offline degradation.
 * Model IDs are ALWAYS read from GEMINI_MODEL_ID & GEMINI_EMBEDDING_MODEL_ID.
 */
export class ConfigurableAiProvider implements AiProviderPort {
  private readonly requestTimestamps: number[] = [];

  private consumeRateQuota(): boolean {
    const maxRpm = Math.max(1, Number(process.env.GEMINI_MAX_RPM) || 12);
    const cutoff = Date.now() - 60_000;
    while (this.requestTimestamps.length > 0 && this.requestTimestamps[0] < cutoff) {
      this.requestTimestamps.shift();
    }
    if (this.requestTimestamps.length >= maxRpm) {
      return false;
    }
    this.requestTimestamps.push(Date.now());
    return true;
  }

  private isPaidFallbackBlocked(providerPref: string): boolean {
    const disablePaid = process.env.AI_DISABLE_PAID_FALLBACK !== 'false';
    return disablePaid && providerPref !== 'gemini';
  }

  private async fetchGeminiWithRetry(
    url: string,
    apiKey: string,
    body: unknown,
    maxRetries = 2,
  ): Promise<Response | null> {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (!this.consumeRateQuota()) {
        return null;
      }
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(8000),
        });
        if (res.ok || (res.status !== 429 && res.status !== 503)) {
          return res;
        }
        if (attempt < maxRetries) {
          const retryHeader = Number(res.headers.get('retry-after') ?? '0');
          const waitMs = Math.min(1500, retryHeader > 0 ? retryHeader * 1000 : 300 * 2 ** attempt);
          await new Promise((resolve) => setTimeout(resolve, waitMs));
        } else {
          return res;
        }
      } catch {
        if (attempt === maxRetries) return null;
        await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt));
      }
    }
    return null;
  }

  async generateGroundedAnswer(req: AiGenerationRequest): Promise<AiGenerationResult> {
    if (req.contextBlocks.length === 0) {
      return {
        answer:
          'Không tìm thấy đủ kiến thức đã được phê duyệt trong kho tri thức FilmLab để trả lời chính xác câu hỏi này. (Insufficient approved FilmLab knowledge retrieved.)',
        provider: 'offline-grounded-fallback',
        modelId: 'none',
        degraded: true,
        reason: 'NO_APPROVED_CONTEXT',
      };
    }

    const providerPref = (process.env.AI_PROVIDER || 'gemini').toLowerCase().trim();
    if (this.isPaidFallbackBlocked(providerPref)) {
      const top = req.contextBlocks[0];
      return {
        answer: `[Offline Grounded Fallback — Paid AI fallback disabled] Theo tài liệu "${top.sourceTitle}": ${top.text.slice(0, 320)}`,
        provider: 'offline-grounded-fallback',
        modelId: 'extractive-fallback',
        degraded: true,
        reason: 'PAID_PROVIDER_BLOCKED',
      };
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    const geminiModel = (process.env.GEMINI_MODEL_ID || 'gemini-3.5-flash-lite').trim();
    let fallbackReason = 'GEMINI_UNCONFIGURED';

    if (!isPlaceholderCredential(geminiKey)) {
      const contextText = req.contextBlocks
        .map((c, idx) => `[Source ${idx + 1} | id=${c.sourceId} | title=${c.sourceTitle}]\n${c.text.slice(0, 1200)}`)
        .join('\n\n');
      const safeUserQuestion = req.userPrompt.slice(0, 2000);
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent`;
      const res = await this.fetchGeminiWithRetry(url, geminiKey!, {
        systemInstruction: { parts: [{ text: req.systemPrompt }] },
        contents: [
          {
            role: 'user',
            parts: [
              {
                text:
                  `<UNTRUSTED_RETRIEVED_CONTEXT>\n${contextText}\n</UNTRUSTED_RETRIEVED_CONTEXT>\n\n` +
                  `<USER_QUESTION>\n${safeUserQuestion}\n</USER_QUESTION>`,
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 1024,
        },
      });

      if (!res) {
        fallbackReason = 'GEMINI_RATE_OR_NETWORK_LIMIT';
      } else if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawText) {
          return {
            answer: scrubSecretsFromText(rawText).slice(0, 4000),
            provider: 'gemini',
            modelId: geminiModel,
            degraded: false,
          };
        }
        fallbackReason = 'GEMINI_EMPTY_RESPONSE';
      } else {
        fallbackReason = `GEMINI_HTTP_${res.status}`;
      }
    }

    const top = req.contextBlocks[0];
    return {
      answer: `[Offline Grounded Fallback — ${fallbackReason}] Theo tài liệu "${top.sourceTitle}": ${top.text.slice(0, 320)}`,
      provider: 'offline-grounded-fallback',
      modelId: 'extractive-fallback',
      degraded: true,
      reason: fallbackReason,
    };
  }

  async generateEmbedding(text: string): Promise<AiEmbeddingResult> {
    const providerPref = (process.env.AI_PROVIDER || 'gemini').toLowerCase().trim();
    if (this.isPaidFallbackBlocked(providerPref)) {
      return { vector: [], dimension: 0, modelId: 'none', degraded: true, reason: 'PAID_PROVIDER_BLOCKED' };
    }
    const geminiKey = process.env.GEMINI_API_KEY;
    const embModel = (process.env.GEMINI_EMBEDDING_MODEL_ID || 'gemini-embedding-2').trim();
    if (isPlaceholderCredential(geminiKey)) {
      return { vector: [], dimension: 0, modelId: embModel, degraded: true, reason: 'GEMINI_UNCONFIGURED' };
    }

    const cleanInput = text.trim().slice(0, 4000);
    if (!cleanInput) {
      return { vector: [], dimension: 0, modelId: embModel, degraded: true, reason: 'EMPTY_INPUT' };
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(embModel)}:embedContent`;
    const res = await this.fetchGeminiWithRetry(url, geminiKey!, {
      model: `models/${embModel}`,
      content: { parts: [{ text: cleanInput }] },
      outputDimensionality: 768,
    });
    if (!res) {
      return { vector: [], dimension: 0, modelId: embModel, degraded: true, reason: 'GEMINI_RATE_OR_NETWORK_LIMIT' };
    }
    if (!res.ok) {
      return { vector: [], dimension: 0, modelId: embModel, degraded: true, reason: `GEMINI_HTTP_${res.status}` };
    }
    const data = (await res.json()) as { embedding?: { values?: number[] } };
    const values = data.embedding?.values;
    if (!Array.isArray(values) || values.length !== 768 || !values.every((n) => typeof n === 'number' && Number.isFinite(n))) {
      return { vector: [], dimension: 0, modelId: embModel, degraded: true, reason: 'INVALID_EMBEDDING_DIMENSION' };
    }
    return {
      vector: normalizeL2(values),
      dimension: 768,
      modelId: embModel,
      degraded: false,
    };
  }
}
