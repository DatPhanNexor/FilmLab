import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  Inject,
  Injectable,
  MiddlewareConsumer,
  Module,
  NestModule,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD, Reflector } from '@nestjs/core';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { AuthenticatedActor, UserRole } from '@filmlab/contracts';
import { CurrentUser, JwtAuthGuard, Public, Roles, RolesGuard } from '@filmlab/auth';
import { ProblemDetailsExceptionFilter, RequestContextMiddleware, createBoundedPgPool } from '@filmlab/common';
import { loadServiceConfig } from '@filmlab/configuration';
import { buildHealthPayload } from '@filmlab/observability';

const MARKETPLACE_CATEGORIES = ['CAMERA', 'LENS', 'FILM_ROLL', 'DARKROOM', 'ACCESSORY'] as const;

export class CreateListingDto {
  @IsString() @MaxLength(200) title!: string;
  @IsIn(MARKETPLACE_CATEGORIES) category!: string;
  @IsIn(['SALE', 'EXCHANGE']) listingType!: string;
  @Type(() => Number) @IsInt() @Min(0) priceVnd!: number;
  @IsIn(['NEW', 'MINT', 'GOOD', 'FAIR']) condition!: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
}

export class UpdateListingDto {
  @IsOptional() @IsString() @MaxLength(200) title?: string;
  @IsOptional() @IsIn(MARKETPLACE_CATEGORIES) category?: string;
  @IsOptional() @IsIn(['SALE', 'EXCHANGE']) listingType?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) priceVnd?: number;
  @IsOptional() @IsIn(['NEW', 'MINT', 'GOOD', 'FAIR']) condition?: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @IsOptional() @IsIn(['ACTIVE', 'SOLD']) status?: 'ACTIVE' | 'SOLD';
}

export class CreateTransactionDto {
  @IsIn(['PURCHASE', 'EXCHANGE']) offerType!: 'PURCHASE' | 'EXCHANGE';
  @Type(() => Number) @IsInt() @Min(0) offerPriceVnd!: number;
  @IsOptional() @IsString() @MaxLength(500) note?: string;
}

export class ModerateListingDto {
  @IsIn(['ACTIVE', 'HIDDEN']) status!: 'ACTIVE' | 'HIDDEN';
}

export class UpdateTransactionStatusDto {
  @IsIn(['ACCEPTED', 'DECLINED', 'CANCELLED']) status!: 'ACCEPTED' | 'DECLINED' | 'CANCELLED';
}

export interface MarketplaceTransaction {
  id: string;
  listingId: string;
  buyerId: string;
  sellerId: string;
  offerType: 'PURCHASE' | 'EXCHANGE';
  offerPriceVnd: number;
  note: string | null;
  status: string;
  isSandbox: true;
  createdAt: string;
}

const MARKETPLACE_PG_POOL = 'MARKETPLACE_PG_POOL';

@Injectable()
export class MarketplaceService {
  private readonly memListings = new Map<string, {
    id: string; sellerId: string; title: string; category: string; listingType: string;
    priceVnd: number; condition: string; description?: string | null; status: 'ACTIVE' | 'SOLD' | 'HIDDEN';
    reportCount: number; createdAt: string;
  }>();
  private readonly memTransactions = new Map<string, MarketplaceTransaction>();

  constructor(@Inject(MARKETPLACE_PG_POOL) private readonly pool: Pool | null) {}

  async createListing(dto: CreateListingDto, actor: AuthenticatedActor) {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `INSERT INTO marketplace.listings (seller_id, title, category, listing_type, price_vnd, condition, description, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'ACTIVE') RETURNING *`,
        [actor.userId, dto.title, dto.category, dto.listingType, dto.priceVnd, dto.condition, dto.description ?? null],
      );
      const r = rows[0];
      return {
        id: r.id, sellerId: r.seller_id, title: r.title, category: r.category, listingType: r.listing_type,
        priceVnd: r.price_vnd, condition: r.condition, description: r.description, status: r.status,
        reportCount: r.report_count, createdAt: new Date(r.created_at).toISOString(),
      };
    }
    const item = {
      id: randomUUID(), sellerId: actor.userId, ...dto, description: dto.description ?? null,
      status: 'ACTIVE' as const, reportCount: 0, createdAt: new Date().toISOString(),
    };
    this.memListings.set(item.id, item);
    return item;
  }

  async searchListings(params: { category?: string; search?: string }) {
    const cleanCategory =
      params.category && (MARKETPLACE_CATEGORIES as readonly string[]).includes(params.category)
        ? params.category
        : undefined;
    const cleanSearch = params.search?.trim().slice(0, 120);
    if (this.pool) {
      const catFilter = cleanCategory ?? null;
      const searchFilter = cleanSearch ? `%${cleanSearch}%` : null;
      const { rows } = await this.pool.query(
        `SELECT * FROM marketplace.listings
         WHERE status = 'ACTIVE'
           AND ($1::text IS NULL OR category = $1)
           AND ($2::text IS NULL OR title ILIKE $2)
         ORDER BY created_at DESC LIMIT 100`,
        [catFilter, searchFilter],
      );
      return rows.map((r) => ({
        id: r.id, sellerId: r.seller_id, title: r.title, category: r.category, listingType: r.listing_type,
        priceVnd: r.price_vnd, condition: r.condition, description: r.description, status: r.status,
        reportCount: r.report_count, createdAt: new Date(r.created_at).toISOString(),
      }));
    }
    return Array.from(this.memListings.values()).filter((l) => {
      if (l.status !== 'ACTIVE') return false;
      if (params.category && l.category !== params.category) return false;
      if (params.search && !l.title.toLowerCase().includes(params.search.toLowerCase())) return false;
      return true;
    });
  }

  async reportListing(id: string) {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `UPDATE marketplace.listings SET report_count = report_count + 1 WHERE id = $1 RETURNING *`,
        [id],
      );
      if (!rows[0]) throw new NotFoundException('Listing not found');
      const r = rows[0];
      return { id: r.id, reportCount: r.report_count, status: r.status };
    }
    const item = this.memListings.get(id);
    if (!item) throw new NotFoundException('Listing not found');
    item.reportCount += 1;
    return item;
  }

  async moderateListing(id: string, status: 'ACTIVE' | 'HIDDEN') {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `UPDATE marketplace.listings SET status = $1 WHERE id = $2 RETURNING *`,
        [status, id],
      );
      if (!rows[0]) throw new NotFoundException('Listing not found');
      return { id: rows[0].id, status: rows[0].status };
    }
    const item = this.memListings.get(id);
    if (!item) throw new NotFoundException('Listing not found');
    item.status = status;
    return item;
  }

  async updateListing(id: string, dto: UpdateListingDto, actor: AuthenticatedActor) {
    if (this.pool) {
      const { rows: found } = await this.pool.query('SELECT * FROM marketplace.listings WHERE id = $1', [id]);
      const existing = found[0];
      if (!existing) throw new NotFoundException('Listing not found');
      if (actor.role !== UserRole.ADMIN && existing.seller_id !== actor.userId) {
        throw new ForbiddenException('Only the listing seller or ADMIN may update this listing');
      }
      const { rows } = await this.pool.query(
        `UPDATE marketplace.listings
         SET title = $1, category = $2, listing_type = $3, price_vnd = $4, condition = $5, description = $6, status = $7
         WHERE id = $8 RETURNING *`,
        [
          dto.title ?? existing.title,
          dto.category ?? existing.category,
          dto.listingType ?? existing.listing_type,
          dto.priceVnd ?? existing.price_vnd,
          dto.condition ?? existing.condition,
          dto.description !== undefined ? dto.description : existing.description,
          dto.status ?? existing.status,
          id,
        ],
      );
      const r = rows[0];
      return {
        id: r.id, sellerId: r.seller_id, title: r.title, category: r.category, listingType: r.listing_type,
        priceVnd: r.price_vnd, condition: r.condition, description: r.description, status: r.status,
        reportCount: r.report_count, createdAt: new Date(r.created_at).toISOString(),
      };
    }
    const existing = this.memListings.get(id);
    if (!existing) throw new NotFoundException('Listing not found');
    if (actor.role !== UserRole.ADMIN && existing.sellerId !== actor.userId) {
      throw new ForbiddenException('Only the listing seller or ADMIN may update this listing');
    }
    const updated = { ...existing, ...dto, id };
    this.memListings.set(id, updated);
    return updated;
  }

  async listForModeration() {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `SELECT * FROM marketplace.listings ORDER BY report_count DESC, created_at DESC LIMIT 100`,
      );
      return rows.map((r) => ({
        id: r.id, sellerId: r.seller_id, title: r.title, category: r.category, listingType: r.listing_type,
        priceVnd: r.price_vnd, condition: r.condition, description: r.description, status: r.status,
        reportCount: r.report_count, createdAt: new Date(r.created_at).toISOString(),
      }));
    }
    return Array.from(this.memListings.values()).sort((a, b) => b.reportCount - a.reportCount);
  }

  async createTransaction(listingId: string, dto: CreateTransactionDto, actor: AuthenticatedActor): Promise<MarketplaceTransaction> {
    if (this.pool) {
      const { rows: found } = await this.pool.query('SELECT * FROM marketplace.listings WHERE id = $1', [listingId]);
      const listing = found[0];
      if (!listing) throw new NotFoundException('Listing not found');
      if (listing.status !== 'ACTIVE') throw new BadRequestException('Listing is no longer active');
      if (listing.seller_id === actor.userId) {
        throw new BadRequestException('Cannot submit a purchase or exchange offer on your own listing');
      }
      const { rows } = await this.pool.query(
        `INSERT INTO marketplace.transactions (listing_id, buyer_id, seller_id, offer_type, offer_price_vnd, note, status)
         VALUES ($1,$2,$3,$4,$5,$6,'PENDING_SANDBOX') RETURNING *`,
        [listingId, actor.userId, listing.seller_id, dto.offerType, dto.offerPriceVnd, dto.note ?? null],
      );
      const r = rows[0];
      return {
        id: r.id, listingId: r.listing_id, buyerId: r.buyer_id, sellerId: r.seller_id,
        offerType: r.offer_type, offerPriceVnd: r.offer_price_vnd, note: r.note,
        status: r.status, isSandbox: true, createdAt: new Date(r.created_at).toISOString(),
      };
    }
    const listing = this.memListings.get(listingId);
    if (!listing) throw new NotFoundException('Listing not found');
    if (listing.status !== 'ACTIVE') throw new BadRequestException('Listing is no longer active');
    if (listing.sellerId === actor.userId) {
      throw new BadRequestException('Cannot submit a purchase or exchange offer on your own listing');
    }
    const tx: MarketplaceTransaction = {
      id: randomUUID(), listingId, buyerId: actor.userId, sellerId: listing.sellerId,
      offerType: dto.offerType, offerPriceVnd: dto.offerPriceVnd, note: dto.note ?? null,
      status: 'PENDING_SANDBOX', isSandbox: true, createdAt: new Date().toISOString(),
    };
    this.memTransactions.set(tx.id, tx);
    return tx;
  }

  async listMyTransactions(actor: AuthenticatedActor): Promise<MarketplaceTransaction[]> {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `SELECT * FROM marketplace.transactions WHERE buyer_id = $1 OR seller_id = $1 ORDER BY created_at DESC LIMIT 100`,
        [actor.userId],
      );
      return rows.map((r) => ({
        id: r.id, listingId: r.listing_id, buyerId: r.buyer_id, sellerId: r.seller_id,
        offerType: r.offer_type, offerPriceVnd: r.offer_price_vnd, note: r.note,
        status: r.status, isSandbox: true, createdAt: new Date(r.created_at).toISOString(),
      }));
    }
    return Array.from(this.memTransactions.values()).filter(
      (t) => t.buyerId === actor.userId || t.sellerId === actor.userId,
    );
  }

  async updateTransactionStatus(
    id: string,
    status: 'ACCEPTED' | 'DECLINED' | 'CANCELLED',
    actor: AuthenticatedActor,
  ): Promise<MarketplaceTransaction> {
    if (this.pool) {
      const { rows: found } = await this.pool.query('SELECT * FROM marketplace.transactions WHERE id = $1', [id]);
      const tx = found[0];
      if (!tx) throw new NotFoundException('Transaction not found');
      if (tx.status !== 'PENDING_SANDBOX') {
        throw new ConflictException(`Transaction already finalized with status ${tx.status}`);
      }
      const isSeller = tx.seller_id === actor.userId;
      const isBuyer = tx.buyer_id === actor.userId;
      const isAdmin = actor.role === UserRole.ADMIN;
      if ((status === 'ACCEPTED' || status === 'DECLINED') && !isSeller && !isAdmin) {
        throw new ForbiddenException('Only the listing seller or ADMIN may accept or decline an offer');
      }
      if (status === 'CANCELLED' && !isBuyer && !isAdmin) {
        throw new ForbiddenException('Only the buyer or ADMIN may cancel a pending offer');
      }
      const { rows } = await this.pool.query(
        `UPDATE marketplace.transactions SET status = $1 WHERE id = $2 RETURNING *`,
        [status, id],
      );
      if (status === 'ACCEPTED') {
        await this.pool.query(`UPDATE marketplace.listings SET status = 'SOLD' WHERE id = $1`, [tx.listing_id]);
      }
      const r = rows[0];
      return {
        id: r.id, listingId: r.listing_id, buyerId: r.buyer_id, sellerId: r.seller_id,
        offerType: r.offer_type, offerPriceVnd: r.offer_price_vnd, note: r.note,
        status: r.status, isSandbox: true, createdAt: new Date(r.created_at).toISOString(),
      };
    }

    const tx = this.memTransactions.get(id);
    if (!tx) throw new NotFoundException('Transaction not found');
    if (tx.status !== 'PENDING_SANDBOX') {
      throw new ConflictException(`Transaction already finalized with status ${tx.status}`);
    }
    const isSeller = tx.sellerId === actor.userId;
    const isBuyer = tx.buyerId === actor.userId;
    const isAdmin = actor.role === UserRole.ADMIN;
    if ((status === 'ACCEPTED' || status === 'DECLINED') && !isSeller && !isAdmin) {
      throw new ForbiddenException('Only the listing seller or ADMIN may accept or decline an offer');
    }
    if (status === 'CANCELLED' && !isBuyer && !isAdmin) {
      throw new ForbiddenException('Only the buyer or ADMIN may cancel a pending offer');
    }
    tx.status = status;
    if (status === 'ACCEPTED') {
      const listing = this.memListings.get(tx.listingId);
      if (listing) listing.status = 'SOLD';
    }
    return tx;
  }

  async dbHealth(): Promise<'up' | 'down' | 'memory'> {
    if (!this.pool) return 'memory';
    try { await this.pool.query('SELECT 1'); return 'up'; } catch { return 'down'; }
  }
}

@ApiTags('Marketplace')
@Controller()
export class MarketplaceController {
  constructor(private readonly marketplaceService: MarketplaceService) {}

  @Public() @Get('health') async health() {
    return buildHealthPayload('marketplace', { database: { status: await this.marketplaceService.dbHealth() } });
  }
  @Public() @Get('ready') async ready() {
    return buildHealthPayload('marketplace', { database: { status: await this.marketplaceService.dbHealth() } });
  }

  @Public() @Get('api/v1/marketplace/listings')
  list(@Query('category') category?: string, @Query('search') search?: string) {
    return this.marketplaceService.searchListings({ category, search });
  }

  @ApiBearerAuth() @Get('api/v1/marketplace/listings/moderation')
  @Roles(UserRole.ADMIN)
  listModeration() {
    return this.marketplaceService.listForModeration();
  }

  @ApiBearerAuth() @Post('api/v1/marketplace/listings')
  create(@Body() dto: CreateListingDto, @CurrentUser() actor: AuthenticatedActor) {
    return this.marketplaceService.createListing(dto, actor);
  }

  @ApiBearerAuth() @Patch('api/v1/marketplace/listings/:id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateListingDto,
    @CurrentUser() actor: AuthenticatedActor,
  ) {
    return this.marketplaceService.updateListing(id, dto, actor);
  }

  @ApiBearerAuth() @Post('api/v1/marketplace/listings/:id/transactions')
  createTransaction(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateTransactionDto,
    @CurrentUser() actor: AuthenticatedActor,
  ) {
    return this.marketplaceService.createTransaction(id, dto, actor);
  }

  @ApiBearerAuth() @Get('api/v1/marketplace/transactions/my')
  myTransactions(@CurrentUser() actor: AuthenticatedActor) {
    return this.marketplaceService.listMyTransactions(actor);
  }

  @ApiBearerAuth() @Patch('api/v1/marketplace/transactions/:id/status')
  updateTransactionStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTransactionStatusDto,
    @CurrentUser() actor: AuthenticatedActor,
  ) {
    return this.marketplaceService.updateTransactionStatus(id, dto.status, actor);
  }

  @ApiBearerAuth() @Post('api/v1/marketplace/listings/:id/report')
  report(@Param('id', ParseUUIDPipe) id: string) {
    return this.marketplaceService.reportListing(id);
  }

  @ApiBearerAuth() @Patch('api/v1/marketplace/listings/:id/moderate')
  @Roles(UserRole.ADMIN)
  moderate(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ModerateListingDto) {
    return this.marketplaceService.moderateListing(id, dto.status);
  }
}

export function createMarketplaceAppModule(options?: { useMemory?: boolean }) {
  const config = loadServiceConfig('marketplace', 'MARKETPLACE_SERVICE_PORT');
  const useMemory = options?.useMemory ?? config.PERSISTENCE_MODE === 'memory';

  @Module({
    controllers: [MarketplaceController],
    providers: [
      MarketplaceService,
      {
        provide: MARKETPLACE_PG_POOL,
        useFactory: () => (!useMemory && config.DATABASE_URL ? createBoundedPgPool(config.DATABASE_URL) : null),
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
      { provide: APP_FILTER, useFactory: () => new ProblemDetailsExceptionFilter('marketplace') },
    ],
  })
  class MarketplaceAppModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
      consumer.apply(RequestContextMiddleware).forRoutes('*');
    }
  }
  return MarketplaceAppModule;
}

@Module({ imports: [createMarketplaceAppModule()] })
export class AppModule {}
