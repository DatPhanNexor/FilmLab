import {
  BadGatewayException,
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Inject,
  Injectable,
  MiddlewareConsumer,
  Module,
  NestModule,
  NotFoundException,
  OnModuleDestroy,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD, Reflector } from '@nestjs/core';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import { createHmac, randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { AuthenticatedActor, DOMAIN_EVENTS, UserRole } from '@filmlab/contracts';
import { CurrentUser, JwtAuthGuard, Public, Roles, RolesGuard } from '@filmlab/auth';
import {
  ProblemDetailsExceptionFilter,
  RequestContextMiddleware,
  createBoundedPgPool,
  sanitizeSafeFileName,
  verifyImageMagicBytes,
} from '@filmlab/common';
import { loadServiceConfig } from '@filmlab/configuration';
import {
  createDomainEvent,
  createServiceEventBus,
  EVENT_BUS_TOKEN,
  EventBusPort,
  InMemoryEventBus,
} from '@filmlab/messaging';
import { buildHealthPayload } from '@filmlab/observability';

const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/tiff'] as const;
const MAX_SCAN_BYTES = 50 * 1024 * 1024;

interface SupabaseStorageSettings {
  baseUrl: string;
  serviceKey: string;
  bucket: string;
}

function resolveSupabaseStorageSettings(): SupabaseStorageSettings | null {
  const baseUrl = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const serviceKey = (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  ).trim();
  const bucket = (process.env.SUPABASE_STORAGE_BUCKET_SCANS || 'film-scans-private').trim();
  if (
    !baseUrl ||
    !baseUrl.startsWith('https://') ||
    baseUrl.includes('YOUR_PROJECT_REF') ||
    !serviceKey ||
    serviceKey.startsWith('CHANGE_ME') ||
    serviceKey.includes('YOUR_')
  ) {
    return null;
  }
  return { baseUrl, serviceKey, bucket };
}

function encodeStorageObjectPath(objectPath: string): string {
  return objectPath
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

function resolveSupabaseSignedEndpointUrl(baseUrl: string, rawUrl: string): string {
  if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
  const normalizedPath = rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`;
  const withPrefix = normalizedPath.startsWith('/storage/v1/')
    ? normalizedPath
    : `/storage/v1${normalizedPath}`;
  return `${baseUrl}${withPrefix}`;
}

export interface ScanAsset {
  id: string;
  orderId: string;
  jobId: string;
  customerId: string;
  labId: string;
  albumId: string | null;
  fileName: string;
  storagePath?: string;
  mimeType: string;
  fileSizeBytes: number;
  filmStock?: string | null;
  camera?: string | null;
  lens?: string | null;
  shootingDate?: string | null;
  processType?: string | null;
  scanSpec?: string | null;
  aiConsent: boolean;
  createdAt: string;
}

export interface ArchiveAlbum {
  id: string;
  ownerId: string;
  title: string;
  description?: string | null;
  isPrivate: boolean;
  createdAt: string;
}

export class UploadScanDto {
  @IsUUID() orderId!: string;
  @IsUUID() jobId!: string;
  @IsUUID() customerId!: string;
  @IsUUID() labId!: string;
  @IsString() @MaxLength(200) fileName!: string;
  @IsIn(ALLOWED_MIME) mimeType!: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(MAX_SCAN_BYTES) fileSizeBytes!: number;
  @IsOptional() @IsUUID() uploadSessionId?: string;
  @IsOptional() @IsString() @MaxLength(100) filmStock?: string;
  @IsOptional() @IsString() @MaxLength(120) camera?: string;
  @IsOptional() @IsString() @MaxLength(120) lens?: string;
  @IsOptional() @IsString() @MaxLength(30) shootingDate?: string;
  @IsOptional() @IsString() @MaxLength(40) processType?: string;
  @IsOptional() @IsString() @MaxLength(120) scanSpec?: string;
  @IsOptional() @IsBoolean() aiConsent?: boolean;
  @IsOptional() @IsString() @MaxLength(128) headerSample?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(25000) widthPx?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(25000) heightPx?: number;
}

export class CreateUploadSessionDto {
  @IsUUID() orderId!: string;
  @IsUUID() jobId!: string;
  @IsUUID() customerId!: string;
  @IsUUID() labId!: string;
  @IsString() @MaxLength(200) fileName!: string;
  @IsIn(ALLOWED_MIME) mimeType!: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(MAX_SCAN_BYTES) fileSizeBytes!: number;
  @IsOptional() @IsString() @MaxLength(128) headerSample?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(25000) widthPx?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(25000) heightPx?: number;
}

export class CreateAlbumDto {
  @IsString() @MaxLength(180) title!: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
}

export class UpdateScanDto {
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsUUID()
  albumId?: string | null;

  @IsOptional()
  @IsBoolean()
  aiConsent?: boolean;
}

const SIGNING_SECRET = 'MEDIA_SIGNING_SECRET';
const MEDIA_PG_POOL = 'MEDIA_PG_POOL';

@Injectable()
export class MediaService implements OnModuleDestroy {
  private readonly memScans = new Map<string, ScanAsset>();
  private readonly memAlbums = new Map<string, ArchiveAlbum>();

  constructor(
    @Inject(EVENT_BUS_TOKEN) private readonly eventBus: EventBusPort,
    @Inject(SIGNING_SECRET) private readonly signingSecret: string,
    @Inject(MEDIA_PG_POOL) private readonly pool: Pool | null,
  ) {}

  async onModuleDestroy() {
    await this.eventBus.close();
  }

  private validateScanUploadInput(
    dto: Pick<CreateUploadSessionDto, 'labId' | 'fileName' | 'mimeType' | 'fileSizeBytes' | 'headerSample'>,
    actor: AuthenticatedActor,
  ): string {
    if (actor.role !== UserRole.LAB_OWNER && actor.role !== UserRole.STAFF && actor.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only Film Lab staff/owner or ADMIN may upload scan assets');
    }
    if (dto.fileSizeBytes > MAX_SCAN_BYTES) {
      throw new BadRequestException('File exceeds maximum allowed scan size (50MB)');
    }
    const safeFileName = sanitizeSafeFileName(dto.fileName, dto.mimeType);
    if (dto.headerSample !== undefined && !verifyImageMagicBytes(dto.headerSample, dto.mimeType)) {
      throw new BadRequestException('Magic-byte file signature does not match declared MIME type');
    }
    if (actor.role !== UserRole.ADMIN && actor.labIds && actor.labIds.length > 0 && !actor.labIds.includes(dto.labId)) {
      throw new ForbiddenException('Cross-tenant scan upload denied for unassigned lab');
    }
    return safeFileName;
  }

  /**
   * Issues an authorized HMAC-signed direct-upload session for binary scans up to 50 MB
   * without routing multi-megabyte binary payloads through API Gateway's 1 MB JSON body parser.
   */
  async createUploadSession(dto: CreateUploadSessionDto, actor: AuthenticatedActor) {
    const safeFileName = this.validateScanUploadInput(dto, actor);
    const uploadSessionId = randomUUID();
    const storagePath = `private/scans/${dto.labId}/${dto.orderId}/${uploadSessionId}_${safeFileName}`;
    const expiresAtMs = Date.now() + 15 * 60 * 1000;
    const sig = createHmac('sha256', this.signingSecret)
      .update(`upload:${uploadSessionId}:${dto.labId}:${dto.fileSizeBytes}:${expiresAtMs}`)
      .digest('hex');

    const supabase = resolveSupabaseStorageSettings();
    const bucket = supabase?.bucket ?? (process.env.SUPABASE_STORAGE_BUCKET_SCANS || 'film-scans-private');
    let directUploadUrl = `/private-storage/uploads/${uploadSessionId}?exp=${expiresAtMs}&sig=${sig}`;
    let uploadMethod: 'PUT' | 'POST' = 'PUT';
    let uploadToken: string | undefined;
    let storageProvider: 'supabase-storage' | 'local-signed-staging' = 'local-signed-staging';

    if (supabase) {
      const encodedBucket = encodeURIComponent(supabase.bucket);
      const encodedPath = encodeStorageObjectPath(storagePath);
      const signEndpoint = `${supabase.baseUrl}/storage/v1/object/upload/sign/${encodedBucket}/${encodedPath}`;
      try {
        const res = await fetch(signEndpoint, {
          method: 'POST',
          headers: {
            apikey: supabase.serviceKey,
            authorization: `Bearer ${supabase.serviceKey}`,
            'content-type': 'application/json',
          },
          body: JSON.stringify({ upsert: false }),
          signal: AbortSignal.timeout(5000),
        });
        if (!res.ok) {
          throw new BadGatewayException(`Supabase Storage rejected upload-sign request (HTTP ${res.status})`);
        }
        const payload = (await res.json()) as { url?: string; signedURL?: string; token?: string };
        const rawSigned = payload.url ?? payload.signedURL;
        if (!rawSigned) {
          throw new BadGatewayException('Supabase Storage upload-sign response missing signed URL');
        }
        directUploadUrl = resolveSupabaseSignedEndpointUrl(supabase.baseUrl, rawSigned);
        uploadMethod = 'PUT';
        uploadToken = payload.token;
        storageProvider = 'supabase-storage';
      } catch (err) {
        if (err instanceof BadGatewayException) throw err;
        throw new BadGatewayException('Supabase Storage upload-sign request failed');
      }
    }

    return {
      uploadSessionId,
      storagePath,
      fileName: safeFileName,
      mimeType: dto.mimeType,
      declaredSizeBytes: dto.fileSizeBytes,
      maxBytes: MAX_SCAN_BYTES,
      isDirectUpload: true,
      storageProvider,
      bucket,
      uploadMethod,
      directUploadUrl,
      ...(uploadToken ? { uploadToken } : {}),
      expiresAt: new Date(expiresAtMs).toISOString(),
    };
  }

  async registerScanUpload(dto: UploadScanDto, actor: AuthenticatedActor): Promise<ScanAsset> {
    const safeFileName = this.validateScanUploadInput(dto, actor);
    const id = dto.uploadSessionId ?? randomUUID();
    const storagePath = `private/scans/${dto.labId}/${dto.orderId}/${id}_${safeFileName}`;
    let asset: ScanAsset;

    if (this.pool) {
      const { rows } = await this.pool.query(
        `INSERT INTO media.scan_assets
          (id, order_id, job_id, customer_id, lab_id, file_name, storage_path, mime_type, file_size_bytes, film_stock, camera, lens, shooting_date, process_type, scan_spec, ai_consent)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
         RETURNING *`,
        [
          id, dto.orderId, dto.jobId, dto.customerId, dto.labId, safeFileName, storagePath,
          dto.mimeType, dto.fileSizeBytes, dto.filmStock ?? null, dto.camera ?? null, dto.lens ?? null,
          dto.shootingDate ?? null, dto.processType ?? null, dto.scanSpec ?? null, dto.aiConsent ?? false,
        ],
      );
      const r = rows[0];
      asset = {
        id: r.id, orderId: r.order_id, jobId: r.job_id, customerId: r.customer_id, labId: r.lab_id,
        albumId: r.album_id, fileName: r.file_name, storagePath: r.storage_path, mimeType: r.mime_type, fileSizeBytes: r.file_size_bytes,
        filmStock: r.film_stock, camera: r.camera, lens: r.lens, shootingDate: r.shooting_date,
        processType: r.process_type, scanSpec: r.scan_spec, aiConsent: r.ai_consent,
        createdAt: new Date(r.created_at).toISOString(),
      };
    } else {
      asset = {
        id, orderId: dto.orderId, jobId: dto.jobId, customerId: dto.customerId, labId: dto.labId,
        albumId: null, fileName: safeFileName, storagePath, mimeType: dto.mimeType, fileSizeBytes: dto.fileSizeBytes,
        filmStock: dto.filmStock ?? null, camera: dto.camera ?? null, lens: dto.lens ?? null,
        shootingDate: dto.shootingDate ?? null, processType: dto.processType ?? null, scanSpec: dto.scanSpec ?? null,
        aiConsent: dto.aiConsent ?? false, createdAt: new Date().toISOString(),
      };
      this.memScans.set(asset.id, asset);
    }

    await this.eventBus.publish(
      createDomainEvent({
        eventType: DOMAIN_EVENTS.MEDIA_UPLOADED,
        producer: 'media-service',
        aggregateId: asset.id,
        partitionKey: asset.orderId,
        tenantId: asset.labId,
        payload: {
          assetId: asset.id, orderId: asset.orderId, jobId: asset.jobId,
          customerId: asset.customerId, aiConsent: asset.aiConsent,
        },
      }),
    );
    return asset;
  }

  async getSignedDownloadUrl(assetId: string, actor: AuthenticatedActor) {
    let asset: ScanAsset | null = null;
    if (this.pool) {
      const { rows } = await this.pool.query('SELECT * FROM media.scan_assets WHERE id = $1', [assetId]);
      if (rows[0]) {
        const r = rows[0];
        asset = {
          id: r.id, orderId: r.order_id, jobId: r.job_id, customerId: r.customer_id, labId: r.lab_id,
          albumId: r.album_id, fileName: r.file_name, storagePath: r.storage_path, mimeType: r.mime_type, fileSizeBytes: r.file_size_bytes,
          aiConsent: r.ai_consent, createdAt: new Date(r.created_at).toISOString(),
        };
      }
    } else {
      asset = this.memScans.get(assetId) ?? null;
    }

    if (!asset) throw new NotFoundException(`Scan asset ${assetId} not found`);
    if (actor.role !== UserRole.ADMIN && asset.customerId !== actor.userId) {
      throw new ForbiddenException('Private scan access denied: only the scan owner or ADMIN may generate a signed URL');
    }
    const expiresInSeconds = 15 * 60;
    const expiresAt = Date.now() + expiresInSeconds * 1000;
    const supabase = resolveSupabaseStorageSettings();
    if (supabase) {
      const storagePath = asset.storagePath ?? `private/scans/${asset.labId}/${asset.orderId}/${asset.id}_${asset.fileName}`;
      const signUrl = `${supabase.baseUrl}/storage/v1/object/sign/${encodeURIComponent(supabase.bucket)}/${encodeStorageObjectPath(storagePath)}`;
      try {
        const res = await fetch(signUrl, {
          method: 'POST',
          headers: {
            apikey: supabase.serviceKey,
            authorization: `Bearer ${supabase.serviceKey}`,
            'content-type': 'application/json',
          },
          body: JSON.stringify({ expiresIn: expiresInSeconds }),
          signal: AbortSignal.timeout(5000),
        });
        if (!res.ok) {
          throw new BadGatewayException(`Supabase Storage failed to sign download URL (HTTP ${res.status})`);
        }
        const payload = (await res.json()) as { signedURL?: string; url?: string };
        const rawSigned = payload.signedURL ?? payload.url;
        if (!rawSigned) {
          throw new BadGatewayException('Supabase Storage download-sign response missing signedURL');
        }
        return {
          assetId: asset.id,
          signedUrl: resolveSupabaseSignedEndpointUrl(supabase.baseUrl, rawSigned),
          storageProvider: 'supabase-storage',
          bucket: supabase.bucket,
          expiresAt: new Date(expiresAt).toISOString(),
          isPrivate: true,
        };
      } catch (err) {
        if (err instanceof BadGatewayException) throw err;
        throw new BadGatewayException('Supabase Storage download-sign request failed');
      }
    }
    const sig = createHmac('sha256', this.signingSecret)
      .update(`${asset.id}:${actor.userId}:${expiresAt}`)
      .digest('hex');
    return {
      assetId: asset.id,
      signedUrl: `/private-storage/film-scans/${asset.id}?exp=${expiresAt}&sig=${sig}`,
      storageProvider: 'local-signed-staging',
      expiresAt: new Date(expiresAt).toISOString(),
      isPrivate: true,
    };
  }

  async searchMyArchive(actor: AuthenticatedActor, query: { filmStock?: string; camera?: string; albumId?: string }) {
    const cleanStock = query.filmStock?.trim().slice(0, 100);
    const cleanCamera = query.camera?.trim().slice(0, 120);
    const cleanAlbum = query.albumId?.trim() || null;
    if (this.pool) {
      const ownerFilter = actor.role === UserRole.ADMIN ? null : actor.userId;
      const stockFilter = cleanStock ? `%${cleanStock}%` : null;
      const cameraFilter = cleanCamera ? `%${cleanCamera}%` : null;
      const { rows } = await this.pool.query(
        `SELECT * FROM media.scan_assets
         WHERE ($1::uuid IS NULL OR customer_id = $1)
           AND ($2::text IS NULL OR film_stock ILIKE $2)
           AND ($3::text IS NULL OR camera ILIKE $3)
           AND ($4::uuid IS NULL OR album_id = $4)
         ORDER BY created_at DESC LIMIT 100`,
        [ownerFilter, stockFilter, cameraFilter, cleanAlbum],
      );
      return rows.map((r) => ({
        id: r.id, orderId: r.order_id, jobId: r.job_id, customerId: r.customer_id, labId: r.lab_id,
        albumId: r.album_id, fileName: r.file_name, mimeType: r.mime_type, fileSizeBytes: r.file_size_bytes,
        filmStock: r.film_stock, camera: r.camera, lens: r.lens, shootingDate: r.shooting_date,
        processType: r.process_type, scanSpec: r.scan_spec, aiConsent: r.ai_consent,
        createdAt: new Date(r.created_at).toISOString(),
      }));
    }
    return Array.from(this.memScans.values()).filter((s) => {
      if (actor.role !== UserRole.ADMIN && s.customerId !== actor.userId) return false;
      if (query.filmStock && !(s.filmStock ?? '').toLowerCase().includes(query.filmStock.toLowerCase())) return false;
      if (query.camera && !(s.camera ?? '').toLowerCase().includes(query.camera.toLowerCase())) return false;
      if (cleanAlbum && s.albumId !== cleanAlbum) return false;
      return true;
    });
  }

  async updateScan(assetId: string, dto: UpdateScanDto, actor: AuthenticatedActor): Promise<ScanAsset> {
    if (this.pool) {
      const { rows: found } = await this.pool.query('SELECT * FROM media.scan_assets WHERE id = $1', [assetId]);
      const existing = found[0];
      if (!existing) throw new NotFoundException(`Scan asset ${assetId} not found`);
      if (actor.role !== UserRole.ADMIN && existing.customer_id !== actor.userId) {
        throw new ForbiddenException('Only the scan owner or ADMIN may modify this scan');
      }
      if (dto.albumId) {
        const { rows: alb } = await this.pool.query('SELECT owner_id FROM media.albums WHERE id = $1', [dto.albumId]);
        if (!alb[0]) throw new NotFoundException(`Album ${dto.albumId} not found`);
        if (actor.role !== UserRole.ADMIN && alb[0].owner_id !== actor.userId) {
          throw new ForbiddenException('Cannot assign scan to another user album');
        }
      }
      const nextAlbumId = dto.albumId !== undefined ? dto.albumId : existing.album_id;
      const nextConsent = dto.aiConsent !== undefined ? dto.aiConsent : existing.ai_consent;
      const { rows } = await this.pool.query(
        `UPDATE media.scan_assets SET album_id = $1, ai_consent = $2 WHERE id = $3 RETURNING *`,
        [nextAlbumId, nextConsent, assetId],
      );
      const r = rows[0];
      return {
        id: r.id, orderId: r.order_id, jobId: r.job_id, customerId: r.customer_id, labId: r.lab_id,
        albumId: r.album_id, fileName: r.file_name, storagePath: r.storage_path, mimeType: r.mime_type,
        fileSizeBytes: r.file_size_bytes, filmStock: r.film_stock, camera: r.camera, lens: r.lens,
        shootingDate: r.shooting_date, processType: r.process_type, scanSpec: r.scan_spec,
        aiConsent: r.ai_consent, createdAt: new Date(r.created_at).toISOString(),
      };
    }

    const existing = this.memScans.get(assetId);
    if (!existing) throw new NotFoundException(`Scan asset ${assetId} not found`);
    if (actor.role !== UserRole.ADMIN && existing.customerId !== actor.userId) {
      throw new ForbiddenException('Only the scan owner or ADMIN may modify this scan');
    }
    if (dto.albumId) {
      const alb = this.memAlbums.get(dto.albumId);
      if (!alb) throw new NotFoundException(`Album ${dto.albumId} not found`);
      if (actor.role !== UserRole.ADMIN && alb.ownerId !== actor.userId) {
        throw new ForbiddenException('Cannot assign scan to another user album');
      }
    }
    const updated: ScanAsset = {
      ...existing,
      albumId: dto.albumId !== undefined ? dto.albumId : existing.albumId,
      aiConsent: dto.aiConsent !== undefined ? dto.aiConsent : existing.aiConsent,
    };
    this.memScans.set(assetId, updated);
    return updated;
  }

  async deleteScan(assetId: string, actor: AuthenticatedActor) {
    if (this.pool) {
      const { rows: found } = await this.pool.query('SELECT customer_id FROM media.scan_assets WHERE id = $1', [assetId]);
      if (!found[0]) throw new NotFoundException(`Scan asset ${assetId} not found`);
      if (actor.role !== UserRole.ADMIN && found[0].customer_id !== actor.userId) {
        throw new ForbiddenException('Only the scan owner or ADMIN may delete this scan');
      }
      await this.pool.query('DELETE FROM media.scan_assets WHERE id = $1', [assetId]);
      return { deleted: true, id: assetId };
    }
    const existing = this.memScans.get(assetId);
    if (!existing) throw new NotFoundException(`Scan asset ${assetId} not found`);
    if (actor.role !== UserRole.ADMIN && existing.customerId !== actor.userId) {
      throw new ForbiddenException('Only the scan owner or ADMIN may delete this scan');
    }
    this.memScans.delete(assetId);
    return { deleted: true, id: assetId };
  }

  async deleteAlbum(albumId: string, actor: AuthenticatedActor) {
    if (this.pool) {
      const { rows: found } = await this.pool.query('SELECT owner_id FROM media.albums WHERE id = $1', [albumId]);
      if (!found[0]) throw new NotFoundException(`Album ${albumId} not found`);
      if (actor.role !== UserRole.ADMIN && found[0].owner_id !== actor.userId) {
        throw new ForbiddenException('Only the album owner or ADMIN may delete this album');
      }
      await this.pool.query('DELETE FROM media.albums WHERE id = $1', [albumId]);
      return { deleted: true, id: albumId };
    }
    const existing = this.memAlbums.get(albumId);
    if (!existing) throw new NotFoundException(`Album ${albumId} not found`);
    if (actor.role !== UserRole.ADMIN && existing.ownerId !== actor.userId) {
      throw new ForbiddenException('Only the album owner or ADMIN may delete this album');
    }
    this.memAlbums.delete(albumId);
    for (const [scanId, scan] of this.memScans.entries()) {
      if (scan.albumId === albumId) {
        this.memScans.set(scanId, { ...scan, albumId: null });
      }
    }
    return { deleted: true, id: albumId };
  }

  async createAlbum(dto: CreateAlbumDto, actor: AuthenticatedActor): Promise<ArchiveAlbum> {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `INSERT INTO media.albums (owner_id, title, description, is_private) VALUES ($1,$2,$3,TRUE) RETURNING *`,
        [actor.userId, dto.title, dto.description ?? null],
      );
      const r = rows[0];
      return { id: r.id, ownerId: r.owner_id, title: r.title, description: r.description, isPrivate: r.is_private, createdAt: new Date(r.created_at).toISOString() };
    }
    const album: ArchiveAlbum = {
      id: randomUUID(), ownerId: actor.userId, title: dto.title, description: dto.description ?? null,
      isPrivate: true, createdAt: new Date().toISOString(),
    };
    this.memAlbums.set(album.id, album);
    return album;
  }

  async listMyAlbums(actor: AuthenticatedActor) {
    if (this.pool) {
      const { rows } = actor.role === UserRole.ADMIN
        ? await this.pool.query('SELECT * FROM media.albums ORDER BY created_at DESC LIMIT 100')
        : await this.pool.query('SELECT * FROM media.albums WHERE owner_id = $1 ORDER BY created_at DESC', [actor.userId]);
      return rows.map((r) => ({ id: r.id, ownerId: r.owner_id, title: r.title, description: r.description, isPrivate: r.is_private, createdAt: new Date(r.created_at).toISOString() }));
    }
    return Array.from(this.memAlbums.values()).filter((a) => a.ownerId === actor.userId || actor.role === UserRole.ADMIN);
  }

  async dbHealth(): Promise<'up' | 'down' | 'memory'> {
    if (!this.pool) return 'memory';
    try { await this.pool.query('SELECT 1'); return 'up'; } catch { return 'down'; }
  }

  async messagingHealth(): Promise<'up' | 'down' | 'memory'> {
    return this.eventBus.healthCheck();
  }
}

@ApiTags('Media & Digital Film Archive')
@ApiBearerAuth()
@Controller()
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Public() @Get('health') async health() {
    return buildHealthPayload('media', {
      database: { status: await this.mediaService.dbHealth() },
      messaging: { status: await this.mediaService.messagingHealth() },
    });
  }
  @Public() @Get('ready') async ready() {
    return buildHealthPayload('media', {
      database: { status: await this.mediaService.dbHealth() },
      messaging: { status: await this.mediaService.messagingHealth() },
    });
  }

  @Post('api/v1/media/scans/upload-session')
  @Roles(UserRole.LAB_OWNER, UserRole.STAFF, UserRole.ADMIN)
  createUploadSession(@Body() dto: CreateUploadSessionDto, @CurrentUser() actor: AuthenticatedActor) {
    return this.mediaService.createUploadSession(dto, actor);
  }

  @Post('api/v1/media/scans')
  @Roles(UserRole.LAB_OWNER, UserRole.STAFF, UserRole.ADMIN)
  uploadScan(@Body() dto: UploadScanDto, @CurrentUser() actor: AuthenticatedActor) {
    return this.mediaService.registerScanUpload(dto, actor);
  }

  @Get('api/v1/media/scans/:id/signed-url')
  getSignedUrl(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthenticatedActor) {
    return this.mediaService.getSignedDownloadUrl(id, actor);
  }

  @Get('api/v1/media/archive')
  listArchive(
    @CurrentUser() actor: AuthenticatedActor,
    @Query('filmStock') filmStock?: string,
    @Query('camera') camera?: string,
    @Query('albumId') albumId?: string,
  ) {
    return this.mediaService.searchMyArchive(actor, { filmStock, camera, albumId });
  }

  @Patch('api/v1/media/scans/:id')
  updateScan(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateScanDto,
    @CurrentUser() actor: AuthenticatedActor,
  ) {
    return this.mediaService.updateScan(id, dto, actor);
  }

  @Delete('api/v1/media/scans/:id')
  deleteScan(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthenticatedActor) {
    return this.mediaService.deleteScan(id, actor);
  }

  @Post('api/v1/media/albums')
  createAlbum(@Body() dto: CreateAlbumDto, @CurrentUser() actor: AuthenticatedActor) {
    return this.mediaService.createAlbum(dto, actor);
  }

  @Get('api/v1/media/albums')
  listAlbums(@CurrentUser() actor: AuthenticatedActor) {
    return this.mediaService.listMyAlbums(actor);
  }

  @Delete('api/v1/media/albums/:id')
  deleteAlbum(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthenticatedActor) {
    return this.mediaService.deleteAlbum(id, actor);
  }
}

export function createMediaAppModule(options?: { eventBus?: EventBusPort; useMemory?: boolean }) {
  const config = loadServiceConfig('media', 'MEDIA_SERVICE_PORT');
  const useMemory = options?.useMemory ?? config.PERSISTENCE_MODE === 'memory';

  @Module({
    controllers: [MediaController],
    providers: [
      MediaService,
      { provide: SIGNING_SECRET, useValue: config.MEDIA_SIGNING_SECRET ?? config.INTERNAL_SERVICE_SECRET },
      {
        provide: MEDIA_PG_POOL,
        useFactory: () => (!useMemory && config.DATABASE_URL ? createBoundedPgPool(config.DATABASE_URL) : null),
      },
      {
        provide: EVENT_BUS_TOKEN,
        useFactory: () =>
          options?.eventBus ??
          (config.MESSAGING_MODE === 'memory'
            ? new InMemoryEventBus()
            : createServiceEventBus(config, 'media')),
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
      { provide: APP_FILTER, useFactory: () => new ProblemDetailsExceptionFilter('media') },
    ],
  })
  class MediaAppModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
      consumer.apply(RequestContextMiddleware).forRoutes('*');
    }
  }
  return MediaAppModule;
}

@Module({ imports: [createMediaAppModule()] })
export class AppModule {}
