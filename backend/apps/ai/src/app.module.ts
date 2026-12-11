import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Inject,
  Injectable,
  MiddlewareConsumer,
  Module,
  NestModule,
  OnModuleDestroy,
  OnModuleInit,
  Post,
  Query,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD, Reflector } from '@nestjs/core';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsIn, IsNumber, IsOptional, IsString, MaxLength } from 'class-validator';
import { Pool } from 'pg';
import { DOMAIN_EVENTS, UserRole } from '@filmlab/contracts';
import { JwtAuthGuard, Public, Roles, RolesGuard } from '@filmlab/auth';
import { ProblemDetailsExceptionFilter, RequestContextMiddleware, createBoundedPgPool } from '@filmlab/common';
import { loadServiceConfig } from '@filmlab/configuration';
import {
  createDomainEvent,
  createServiceEventBus,
  EVENT_BUS_TOKEN,
  EventBusPort,
  InMemoryEventBus,
} from '@filmlab/messaging';
import { buildHealthPayload } from '@filmlab/observability';
import { ConfigurableAiProvider, type AiProviderPort } from './providers/ai-provider';
import { detectPromptInjection, RagPipeline } from './rag/rag.pipeline';
import {
  CandidateLab,
  HybridSemanticSearch,
  PhotographyKnowledgeGraph,
  RecommendationEngine,
  ScanQualityAnalyzer,
} from './recommendation/ai-engines';

export class AskAssistantDto {
  @IsString() @MaxLength(2000) question!: string;
  @IsOptional() @IsIn(['vi', 'en']) lang?: 'vi' | 'en';
}

export class IngestKbDto {
  @IsString() sourceId!: string;
  @IsString() @MaxLength(220) sourceTitle!: string;
  @IsString() category!: string;
  @IsString() @MaxLength(20000) content!: string;
}

export class RecommendLabsDto {
  @IsString() filmFormat!: string;
  @IsString() processType!: string;
  @IsOptional() @IsString() preferredCity?: string;
  @IsOptional() @IsNumber() maxPriceVnd?: number;
  @IsOptional() @IsIn(['popularity', 'rule', 'content', 'hybrid']) strategy?: 'popularity' | 'rule' | 'content' | 'hybrid';
  @IsArray() candidates!: CandidateLab[];
}

export class SemanticSearchDto {
  @IsString() @MaxLength(500) query!: string;
  @IsOptional() @IsString() category?: string;
}

export class ScanQualityDto {
  @IsString() assetId!: string;
  @IsBoolean() aiConsent!: boolean;
  @IsArray() @IsNumber({}, { each: true }) sampleLuminanceValues!: number[];
  @IsOptional() @IsString() @MaxLength(500000) imageBufferBase64?: string;
}

/**
 * Deterministic 64-dim hashed n-gram vector embedding for offline/local cosine similarity.
 * Clearly labeled; when GEMINI_API_KEY is configured, Gemini embedding API can be used in pgvector.
 */
function computeNormalizedEmbedding(text: string, dims = 64): number[] {
  const vec = new Array<number>(dims).fill(0);
  const clean = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const words = clean.split(/[^a-z0-9]+/).filter((w) => w.length >= 2);
  for (const word of words) {
    let h = 2166136261;
    for (let i = 0; i < word.length; i++) {
      h ^= word.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const idx = Math.abs(h) % dims;
    vec[idx] += 1;
  }
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map((v) => Number((v / norm).toFixed(6)));
}

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  for (let i = 0; i < len; i++) dot += a[i] * b[i];
  return dot;
}

function computeLexicalOverlapRatio(query: string, documentText: string): number {
  const tokenizeWords = (text: string) =>
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 2);
  const qTokens = Array.from(new Set(tokenizeWords(query)));
  if (qTokens.length === 0) return 0;
  const docTokens = new Set(tokenizeWords(documentText));
  let matched = 0;
  for (const qt of qTokens) {
    if (docTokens.has(qt)) matched++;
  }
  return matched / qTokens.length;
}

const AI_PG_POOL = 'AI_PG_POOL';

@Injectable()
export class AiOrchestratorService implements OnModuleInit, OnModuleDestroy {
  readonly provider: AiProviderPort = new ConfigurableAiProvider();
  readonly rag = new RagPipeline(this.provider);
  readonly recommender = new RecommendationEngine();
  readonly semanticSearch = new HybridSemanticSearch();
  readonly knowledgeGraph = new PhotographyKnowledgeGraph();
  readonly scanQuality = new ScanQualityAnalyzer();
  private readonly memProcessed = new Set<string>();

  constructor(
    @Inject(AI_PG_POOL) private readonly pool: Pool | null,
    @Inject(EVENT_BUS_TOKEN) private readonly eventBus: EventBusPort,
  ) {}

  async onModuleDestroy() {
    await this.eventBus.close();
  }

  private async hasProcessedEvent(eventId: string): Promise<boolean> {
    if (this.pool) {
      try {
        const { rows } = await this.pool.query(
          'SELECT event_id FROM ai.processed_events WHERE event_id = $1 LIMIT 1',
          [eventId],
        );
        return rows.length > 0;
      } catch {
        // Fallback when 008 migration has not been applied yet in transient tests
      }
    }
    return this.memProcessed.has(eventId);
  }

  private async markProcessedEvent(eventId: string, eventType: string, aggregateId: string): Promise<void> {
    this.memProcessed.add(eventId);
    if (this.pool) {
      try {
        await this.pool.query(
          `INSERT INTO ai.processed_events (event_id, event_type, aggregate_id)
           VALUES ($1, $2, $3) ON CONFLICT (event_id) DO NOTHING`,
          [eventId, eventType, aggregateId],
        );
      } catch {
        // Safe when 008 table is absent in isolated unit DBs
      }
    }
  }

  async onModuleInit() {
    // Subscribe to Admin-approved Community knowledge articles for live Flow 6 RAG indexing
    try {
      await this.eventBus.subscribe<{
        sourceId?: string;
        title?: string;
        category?: string;
        content?: string;
      }>(
        'ai.community-kb-indexer',
        DOMAIN_EVENTS.COMMUNITY_KNOWLEDGE_PUBLISHED,
        async (event) => {
          if (await this.hasProcessedEvent(event.eventId)) {
            return;
          }
          const p = event.payload;
          if (p?.sourceId && p?.title && p?.content) {
            await this.ingestKnowledge({
              sourceId: String(p.sourceId),
              sourceTitle: String(p.title),
              category: String(p.category || 'TUTORIAL'),
              content: String(p.content),
            });
            await this.markProcessedEvent(event.eventId, event.eventType, event.aggregateId);
          }
        },
      );
    } catch {
      // Deferred when Apache Kafka broker is offline
    }

    if (!this.pool) return;
    try {
      // Idempotently seed vetted KB chunks & KG entities into PostgreSQL if empty
      const { rows: chunkCount } = await this.pool.query('SELECT COUNT(*)::int AS cnt FROM ai.knowledge_chunks');
      if (chunkCount[0].cnt === 0) {
        const seedDocs = [
          {
            sourceId: 'kb-c41-guide',
            sourceTitle: 'C-41 Color Negative Film Processing Standard',
            category: 'TUTORIAL',
            content:
              'C-41 is the standard chromogenic color negative process operating at 38.0°C (100°F) for Kodak Portra 400, Kodak Gold 200, and Fuji C200. Consistent agitation and temperature control prevent color crossover and highlight clipping.',
          },
          {
            sourceId: 'kb-bw-push-guide',
            sourceTitle: 'Ilford HP5 Plus 400 Push Processing Guide',
            category: 'TUTORIAL',
            content:
              'Ilford HP5 Plus 400 handles push processing to ISO 800 (+1 stop) or ISO 1600 (+2 stops) cleanly in Microphen, XTOL, or D-76, increasing shadow contrast and visible grain structure.',
          },
        ];
        for (const doc of seedDocs) {
          await this.ingestKnowledge(doc);
        }
      } else {
        // Hydrate persisted PostgreSQL KB chunks into RAG retrieval index
        const { rows: existingChunks } = await this.pool.query(
          'SELECT source_id, source_title, category, chunk_text FROM ai.knowledge_chunks ORDER BY created_at ASC LIMIT 200',
        );
        for (const row of existingChunks) {
          if (row.source_id !== 'kb-c41-guide' && row.source_id !== 'kb-bw-push-guide') {
            this.rag.ingestApprovedDocument({
              sourceId: row.source_id,
              sourceTitle: row.source_title,
              category: row.category,
              content: row.chunk_text,
            });
          }
        }
        // Best-effort backfill of 768-dim pgvector embeddings for seeded chunks missing vectors
        const { rows: unembeddedRows } = await this.pool.query(
          'SELECT id, source_title, chunk_text FROM ai.knowledge_chunks WHERE embedding IS NULL LIMIT 25',
        );
        for (const row of unembeddedRows) {
          const emb = await this.provider.generateEmbedding(`${row.source_title} ${row.chunk_text}`);
          if (!emb.degraded && emb.dimension === 768) {
            await this.pool.query(
              'UPDATE ai.knowledge_chunks SET embedding = $2::vector WHERE id = $1',
              [row.id, `[${emb.vector.join(',')}]`],
            );
          }
        }
      }

      // Idempotently seed canonical real-world analog photography Knowledge Graph entities & relations
      // Derived from standard published manufacturer specifications (Kodak, Ilford, Fujifilm, CineStill, Noritsu)
      await this.pool.query(
        `INSERT INTO ai.kg_entities (id, entity_type, name, attributes) VALUES
          ('stock-portra-400','FILM_STOCK','Kodak Portra 400','{"iso":400,"brand":"Kodak","type":"Color Negative"}'),
          ('stock-gold-200','FILM_STOCK','Kodak Gold 200','{"iso":200,"brand":"Kodak","type":"Color Negative"}'),
          ('stock-hp5-400','FILM_STOCK','Ilford HP5 Plus 400','{"iso":400,"brand":"Ilford","type":"B&W Negative"}'),
          ('stock-trix-400','FILM_STOCK','Kodak Tri-X 400','{"iso":400,"brand":"Kodak","type":"B&W Negative"}'),
          ('stock-cinestill-800t','FILM_STOCK','CineStill 800T','{"iso":800,"brand":"CineStill","type":"Tungsten Color Negative"}'),
          ('stock-vision3-500t','FILM_STOCK','Kodak Vision3 500T','{"iso":500,"brand":"Kodak","type":"Motion Picture Remjet"}'),
          ('stock-ektachrome-100','FILM_STOCK','Kodak Ektachrome E100','{"iso":100,"brand":"Kodak","type":"Color Reversal Slide"}'),
          ('proc-c41','PROCESSING_METHOD','C-41','{"tempC":38.0}'),
          ('proc-bw','PROCESSING_METHOD','B&W','{"tempC":20.0}'),
          ('proc-ecn2','PROCESSING_METHOD','ECN-2','{"tempC":41.1,"remjetRemoval":true}'),
          ('proc-e6','PROCESSING_METHOD','E-6','{"tempC":38.0,"reversal":true}'),
          ('fmt-35mm','FILM_FORMAT','35mm','{"frameMm":"24x36"}'),
          ('fmt-120','FILM_FORMAT','120','{"mediumFormat":true}'),
          ('dev-d76','DEVELOPER','Kodak D-76','{"type":"Solvent B&W Developer"}'),
          ('scan-noritsu','SCANNER','Noritsu HS-1800','{"category":"Dedicated Film Scanner"}'),
          ('scan-frontier','SCANNER','Fujifilm Frontier SP3000','{"category":"Dedicated Film Scanner"}')
         ON CONFLICT (id) DO NOTHING`,
      );
      await this.pool.query(
        `INSERT INTO ai.kg_relations (source_entity_id, relation_type, target_entity_id) VALUES
          ('stock-portra-400','PROCESSED_BY','proc-c41'),
          ('stock-portra-400','AVAILABLE_IN','fmt-35mm'),
          ('stock-portra-400','AVAILABLE_IN','fmt-120'),
          ('stock-gold-200','PROCESSED_BY','proc-c41'),
          ('stock-gold-200','AVAILABLE_IN','fmt-35mm'),
          ('stock-gold-200','AVAILABLE_IN','fmt-120'),
          ('stock-hp5-400','PROCESSED_BY','proc-bw'),
          ('stock-hp5-400','AVAILABLE_IN','fmt-35mm'),
          ('stock-hp5-400','AVAILABLE_IN','fmt-120'),
          ('stock-hp5-400','DEVELOPED_WITH','dev-d76'),
          ('stock-trix-400','PROCESSED_BY','proc-bw'),
          ('stock-trix-400','AVAILABLE_IN','fmt-35mm'),
          ('stock-trix-400','AVAILABLE_IN','fmt-120'),
          ('stock-trix-400','DEVELOPED_WITH','dev-d76'),
          ('stock-cinestill-800t','PROCESSED_BY','proc-c41'),
          ('stock-cinestill-800t','AVAILABLE_IN','fmt-35mm'),
          ('stock-cinestill-800t','AVAILABLE_IN','fmt-120'),
          ('stock-vision3-500t','PROCESSED_BY','proc-ecn2'),
          ('stock-vision3-500t','AVAILABLE_IN','fmt-35mm'),
          ('stock-ektachrome-100','PROCESSED_BY','proc-e6'),
          ('stock-ektachrome-100','AVAILABLE_IN','fmt-35mm'),
          ('stock-ektachrome-100','AVAILABLE_IN','fmt-120'),
          ('fmt-35mm','SCANNED_BY','scan-noritsu'),
          ('fmt-35mm','SCANNED_BY','scan-frontier'),
          ('fmt-120','SCANNED_BY','scan-noritsu')
         ON CONFLICT DO NOTHING`,
      );
    } catch {
      // Deferred if database not yet migrated
    }
  }

  async ingestKnowledge(doc: { sourceId: string; sourceTitle: string; category: string; content: string }) {
    if (detectPromptInjection(doc.content)) {
      return { ingested: 0, rejectedForInjection: true };
    }
    const memRes = this.rag.ingestApprovedDocument(doc);
    if (this.pool) {
      const existing = await this.pool.query(
        'SELECT id FROM ai.knowledge_chunks WHERE source_id = $1 ORDER BY created_at DESC LIMIT 1',
        [doc.sourceId],
      );
      const fullText = `${doc.sourceTitle} ${doc.content}`;
      const embResult = await this.provider.generateEmbedding(fullText);
      if (existing.rows[0]) {
        const chunkId = existing.rows[0].id as string;
        if (!embResult.degraded && embResult.dimension === 768) {
          const vectorLiteral = `[${embResult.vector.join(',')}]`;
          await this.pool.query(
            `UPDATE ai.knowledge_chunks SET source_title = $2, category = $3, chunk_text = $4, embedding = $5::vector WHERE id = $1`,
            [chunkId, doc.sourceTitle, doc.category, doc.content, vectorLiteral],
          );
        } else {
          const vec = computeNormalizedEmbedding(fullText);
          await this.pool.query(
            `UPDATE ai.knowledge_chunks SET source_title = $2, category = $3, chunk_text = $4, embedding_vec = $5 WHERE id = $1`,
            [chunkId, doc.sourceTitle, doc.category, doc.content, vec],
          );
        }
      } else if (!embResult.degraded && embResult.dimension === 768) {
        const vectorLiteral = `[${embResult.vector.join(',')}]`;
        await this.pool.query(
          `INSERT INTO ai.knowledge_chunks (source_id, source_title, category, version, chunk_text, embedding_vec, embedding)
           VALUES ($1,$2,$3,1,$4,'{}',$5::vector)`,
          [doc.sourceId, doc.sourceTitle, doc.category, doc.content, vectorLiteral],
        );
      } else {
        const vec = computeNormalizedEmbedding(fullText);
        await this.pool.query(
          `INSERT INTO ai.knowledge_chunks (source_id, source_title, category, version, chunk_text, embedding_vec)
           VALUES ($1,$2,$3,1,$4,$5)`,
          [doc.sourceId, doc.sourceTitle, doc.category, doc.content, vec],
        );
      }
    }
    return memRes;
  }

  async semanticSearchKnowledge(query: string, category?: string) {
    const cleanCategory = category?.trim().slice(0, 40) || null;
    if (this.pool) {
      const qVec = computeNormalizedEmbedding(query);
      const qEmb = await this.provider.generateEmbedding(query);
      if (!qEmb.degraded && qEmb.dimension === 768) {
        const qVectorLiteral = `[${qEmb.vector.join(',')}]`;
        const { rows } = await this.pool.query(
          `SELECT source_id, source_title, category, chunk_text, embedding_vec,
                  CASE WHEN embedding IS NOT NULL THEN (1 - (embedding <=> $1::vector)) ELSE NULL END AS cosine_score
           FROM ai.knowledge_chunks
           WHERE ($2::text IS NULL OR category = $2)
           LIMIT 200`,
          [qVectorLiteral, cleanCategory],
        );
        if (rows.length > 0) {
          let usedFallback64 = false;
          const rankedHybrid = rows
            .map((r) => {
              let vectorScore: number;
              if (r.cosine_score !== null && r.cosine_score !== undefined) {
                vectorScore = Math.max(0, Number(r.cosine_score) || 0);
              } else {
                usedFallback64 = true;
                const rawVec = Array.isArray(r.embedding_vec) ? (r.embedding_vec as number[]) : [];
                const vec = rawVec.length === 64 ? rawVec : computeNormalizedEmbedding(`${r.source_title} ${r.chunk_text}`);
                vectorScore = Math.max(0, cosineSimilarity(qVec, vec));
              }
              const lexicalBonus = computeLexicalOverlapRatio(query, `${r.source_title} ${r.chunk_text}`) * 0.25;
              return {
                sourceId: r.source_id,
                sourceTitle: r.source_title,
                category: r.category,
                snippet: String(r.chunk_text).slice(0, 220),
                vectorCosineScore: Number(vectorScore.toFixed(4)),
                hybridScore: Number(Math.min(1, vectorScore + lexicalBonus).toFixed(4)),
              };
            })
            .filter((x) => x.hybridScore > 0.05)
            .sort((a, b) => b.hybridScore - a.hybridScore)
            .slice(0, 10);
          return {
            embeddingMode: usedFallback64
              ? `gemini-pgvector-768d+64d-hybrid (${qEmb.modelId})`
              : `gemini-pgvector-768d (${qEmb.modelId})`,
            evaluationStatus: 'NOT_EVALUATED',
            results: rankedHybrid,
          };
        }
      }

      const { rows } = await this.pool.query(
        `SELECT * FROM ai.knowledge_chunks WHERE ($1::text IS NULL OR category = $1) LIMIT 200`,
        [cleanCategory],
      );
      const ranked = rows
        .map((r) => {
          const rawVec = Array.isArray(r.embedding_vec) ? (r.embedding_vec as number[]) : [];
          // Never compare 768-dim and 64-dim vectors together silently
          const vec = rawVec.length === 64 ? rawVec : computeNormalizedEmbedding(`${r.source_title} ${r.chunk_text}`);
          const vectorScore = cosineSimilarity(qVec, vec);
          const lexicalBonus = computeLexicalOverlapRatio(query, `${r.source_title} ${r.chunk_text}`) * 0.25;
          return {
            sourceId: r.source_id,
            sourceTitle: r.source_title,
            category: r.category,
            snippet: String(r.chunk_text).slice(0, 220),
            vectorCosineScore: Number(vectorScore.toFixed(4)),
            hybridScore: Number(Math.min(1, vectorScore + lexicalBonus).toFixed(4)),
          };
        })
        .filter((x) => x.hybridScore > 0.05)
        .sort((a, b) => b.hybridScore - a.hybridScore);
      return {
        embeddingMode: qEmb.reason && qEmb.reason !== 'GEMINI_UNCONFIGURED'
          ? `local-hashed-64d-cosine-fallback (${qEmb.reason})`
          : 'local-hashed-64d-cosine',
        evaluationStatus: 'NOT_EVALUATED',
        results: ranked.slice(0, 10),
      };
    }

    const fallback = this.rag.retrieve(query, 5).map((r) => ({
      sourceId: r.sourceId,
      sourceTitle: r.sourceTitle,
      category: r.category,
      snippet: r.text.slice(0, 220),
      hybridScore: Number(r.score.toFixed(4)),
    }));
    return { embeddingMode: 'memory-cosine', evaluationStatus: 'NOT_EVALUATED', results: fallback };
  }

  async getKnowledgeGraphOverview() {
    if (this.pool) {
      const [entRes, relRes] = await Promise.all([
        this.pool.query('SELECT id, entity_type, name, attributes FROM ai.kg_entities ORDER BY entity_type, name'),
        this.pool.query('SELECT source_entity_id, relation_type, target_entity_id FROM ai.kg_relations'),
      ]);
      return {
        persistence: 'postgresql',
        entities: entRes.rows.map((e) => ({
          id: e.id,
          type: e.entity_type,
          name: e.name,
          attributes: e.attributes,
        })),
        relations: relRes.rows.map((r) => ({
          from: r.source_entity_id,
          relation: r.relation_type,
          to: r.target_entity_id,
        })),
      };
    }
    return this.knowledgeGraph.getFullGraph();
  }

  async queryKnowledgeGraph(entityName: string) {
    if (this.pool) {
      const { rows: entities } = await this.pool.query(
        `SELECT * FROM ai.kg_entities WHERE name ILIKE $1 LIMIT 1`,
        [`%${entityName}%`],
      );
      if (!entities[0]) return { entity: null, neighbors: [], persistence: 'postgresql' };
      const entity = entities[0];
      const { rows: rels } = await this.pool.query(
        `SELECT r.relation_type, r.source_entity_id, r.target_entity_id,
                e.id AS neighbor_id, e.entity_type AS neighbor_type, e.name AS neighbor_name
         FROM ai.kg_relations r
         JOIN ai.kg_entities e ON (e.id = CASE WHEN r.source_entity_id = $1 THEN r.target_entity_id ELSE r.source_entity_id END)
         WHERE r.source_entity_id = $1 OR r.target_entity_id = $1`,
        [entity.id],
      );
      return {
        persistence: 'postgresql',
        entity: { id: entity.id, type: entity.entity_type, name: entity.name, attributes: entity.attributes },
        neighbors: rels.map((r) => ({
          relation: r.relation_type,
          direction: r.source_entity_id === entity.id ? 'OUT' : 'IN',
          neighbor: { id: r.neighbor_id, type: r.neighbor_type, name: r.neighbor_name },
        })),
      };
    }
    return this.knowledgeGraph.queryNeighbors(entityName);
  }

  async dbHealth(): Promise<'up' | 'down' | 'memory'> {
    if (!this.pool) return 'memory';
    try { await this.pool.query('SELECT 1'); return 'up'; } catch { return 'down'; }
  }

  async messagingHealth(): Promise<'up' | 'down' | 'memory'> {
    return this.eventBus.healthCheck();
  }

  async publishScanQualityChecked(assetId: string, methodology: string): Promise<void> {
    try {
      await this.eventBus.publish(
        createDomainEvent({
          eventType: DOMAIN_EVENTS.AI_SCAN_QUALITY_CHECKED,
          producer: 'ai-service',
          aggregateId: assetId,
          partitionKey: assetId,
          payload: { assetId, methodology, checkedAt: new Date().toISOString() },
        }),
      );
    } catch {
      // Non-blocking audit emission when broker is temporarily unreachable
    }
  }
}

@ApiTags('AI Service (5 Research Modules)')
@ApiBearerAuth()
@Controller()
export class AiController {
  constructor(private readonly ai: AiOrchestratorService) {}

  @Public() @Get('health') async health() {
    return buildHealthPayload('ai', {
      database: { status: await this.ai.dbHealth() },
      messaging: { status: await this.ai.messagingHealth() },
      provider: { status: process.env.GEMINI_API_KEY ? 'up' : 'memory', detail: process.env.AI_PROVIDER || 'gemini' },
    });
  }
  @Public() @Get('ready') async ready() {
    return buildHealthPayload('ai', {
      database: { status: await this.ai.dbHealth() },
      messaging: { status: await this.ai.messagingHealth() },
    });
  }

  @Post('api/v1/ai/assistant/ask')
  ask(@Body() dto: AskAssistantDto) {
    return this.ai.rag.answerQuestion(dto.question, dto.lang);
  }

  @Post('api/v1/ai/rag/ingest')
  @Roles(UserRole.ADMIN)
  ingest(@Body() dto: IngestKbDto) {
    return this.ai.ingestKnowledge(dto);
  }

  @Public()
  @Post('api/v1/ai/recommendations/labs')
  recommend(@Body() dto: RecommendLabsDto) {
    return this.ai.recommender.recommend(dto.candidates, dto);
  }

  @Post('api/v1/ai/semantic-search')
  semanticSearch(@Body() dto: SemanticSearchDto) {
    return this.ai.semanticSearchKnowledge(dto.query, dto.category);
  }

  @Public()
  @Get('api/v1/ai/knowledge-graph/graph')
  kgGraph() {
    return this.ai.getKnowledgeGraphOverview();
  }

  @Public()
  @Get('api/v1/ai/knowledge-graph/neighbors')
  kgNeighbors(@Query('entity') entity: string) {
    return this.ai.queryKnowledgeGraph((entity || '').trim().slice(0, 120));
  }

  @Post('api/v1/ai/cv/scan-quality')
  async assessScan(@Body() dto: ScanQualityDto) {
    const res = await this.ai.scanQuality.assessWithOptionalRuntime(dto);
    if (!res.allowed) throw new ForbiddenException(res.detail);
    await this.ai.publishScanQualityChecked(dto.assetId, res.methodology ?? 'HEURISTIC_IMAGE_PROCESSING');
    return res;
  }
}

export function createAiAppModule(options?: { eventBus?: EventBusPort; useMemory?: boolean }) {
  const config = loadServiceConfig('ai', 'AI_SERVICE_PORT');
  const useMemory = options?.useMemory ?? config.PERSISTENCE_MODE === 'memory';

  @Module({
    controllers: [AiController],
    providers: [
      AiOrchestratorService,
      {
        provide: AI_PG_POOL,
        useFactory: () => (!useMemory && config.DATABASE_URL ? createBoundedPgPool(config.DATABASE_URL) : null),
      },
      {
        provide: EVENT_BUS_TOKEN,
        useFactory: () =>
          options?.eventBus ??
          (config.MESSAGING_MODE === 'memory'
            ? new InMemoryEventBus()
            : createServiceEventBus(config, 'ai')),
      },
      {
        provide: APP_GUARD,
        inject: [Reflector],
        useFactory: (reflector: Reflector) =>
          new JwtAuthGuard(reflector, {
            supabaseJwtSecret: config.SUPABASE_JWT_SECRET,
            supabaseJwksUrl: config.SUPABASE_JWKS_URL,
            supabaseIssuer: config.SUPABASE_URL ? `${config.SUPABASE_URL}/auth/v1` : undefined,
            supabaseAudience: config.SUPABASE_AUDIENCE,
            internalServiceSecret: config.INTERNAL_SERVICE_SECRET,
            allowDevJwtFallback: config.ALLOW_DEV_JWT_FALLBACK,
          }),
      },
      { provide: APP_GUARD, useClass: RolesGuard },
      { provide: APP_FILTER, useFactory: () => new ProblemDetailsExceptionFilter('ai') },
    ],
  })
  class AiAppModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
      consumer.apply(RequestContextMiddleware).forRoutes('*');
    }
  }
  return AiAppModule;
}

@Module({ imports: [createAiAppModule()] })
export class AppModule {}
