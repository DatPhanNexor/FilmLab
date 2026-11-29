import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { UserRole } from '@filmlab/contracts';
import { loadPrismaServiceClient } from '@filmlab/common';
import type {
  Prisma as ProfilesPrisma,
  PrismaClient as ProfilesPrismaClient,
  Profile as PrismaProfileRow,
  RoleAuditLog as PrismaRoleAuditRow,
} from '../../../../prisma/profiles/generated/client';
import {
  ProfileEntity,
  ProfileRepositoryPort,
  RoleAuditRecord,
  UpdateProfileInput,
} from '../domain/profile.domain';

export class InMemoryProfileRepository implements ProfileRepositoryPort {
  private readonly profiles = new Map<string, ProfileEntity>();
  public readonly audits: RoleAuditRecord[] = [];

  async findById(id: string): Promise<ProfileEntity | null> {
    return this.profiles.get(id) ?? null;
  }

  async findAll(params: { page: number; limit: number; role?: UserRole; search?: string }) {
    let list = Array.from(this.profiles.values());
    if (params.role) {
      list = list.filter((p) => p.role === params.role);
    }
    if (params.search) {
      const q = params.search.toLowerCase();
      list = list.filter(
        (p) => p.email.toLowerCase().includes(q) || p.fullName.toLowerCase().includes(q),
      );
    }
    list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const start = (params.page - 1) * params.limit;
    return {
      items: list.slice(start, start + params.limit),
      total: list.length,
    };
  }

  async countActiveAdmins(): Promise<number> {
    return Array.from(this.profiles.values()).filter(
      (p) => p.role === UserRole.ADMIN && p.isActive,
    ).length;
  }

  async upsertFromAuth(input: {
    id: string;
    email: string;
    fullName: string;
    role?: UserRole;
  }): Promise<ProfileEntity> {
    const existing = this.profiles.get(input.id);
    if (existing) return existing;
    const now = new Date();
    const entity: ProfileEntity = {
      id: input.id,
      email: input.email,
      fullName: input.fullName,
      phone: null,
      avatarUrl: null,
      city: null,
      locale: 'vi',
      themePref: 'system',
      role: input.role ?? UserRole.CUSTOMER,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    this.profiles.set(entity.id, entity);
    return entity;
  }

  async updateProfile(id: string, input: UpdateProfileInput): Promise<ProfileEntity> {
    const existing = this.profiles.get(id);
    if (!existing) throw new Error('Profile not found');
    const updated: ProfileEntity = {
      ...existing,
      ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
      ...(input.phone !== undefined ? { phone: input.phone } : {}),
      ...(input.avatarUrl !== undefined ? { avatarUrl: input.avatarUrl } : {}),
      ...(input.city !== undefined ? { city: input.city } : {}),
      ...(input.locale !== undefined ? { locale: input.locale } : {}),
      ...(input.themePref !== undefined ? { themePref: input.themePref } : {}),
      updatedAt: new Date(),
    };
    this.profiles.set(id, updated);
    return updated;
  }

  async updateRoleWithAudit(input: {
    targetId: string;
    actorId: string;
    fromRole: UserRole;
    toRole: UserRole;
    reason?: string;
  }) {
    const existing = this.profiles.get(input.targetId);
    if (!existing) throw new Error('Profile not found');
    const updated: ProfileEntity = {
      ...existing,
      role: input.toRole,
      updatedAt: new Date(),
    };
    this.profiles.set(input.targetId, updated);
    const audit: RoleAuditRecord = {
      id: randomUUID(),
      targetId: input.targetId,
      actorId: input.actorId,
      fromRole: input.fromRole,
      toRole: input.toRole,
      reason: input.reason ?? null,
      createdAt: new Date(),
    };
    this.audits.push(audit);
    return { profile: updated, audit };
  }

  async healthCheck(): Promise<'memory'> {
    return 'memory';
  }
}

/**
 * Prisma 7 PostgreSQL adapter for profiles schema.
 * Dynamically loads generated Prisma client from backend/prisma/profiles/generated/client.
 */
export class PrismaProfileRepository implements ProfileRepositoryPort {
  private readonly pool: Pool;
  private readonly prisma: ProfilesPrismaClient;

  constructor(databaseUrl: string) {
    const client = loadPrismaServiceClient<ProfilesPrismaClient>('profiles', databaseUrl);
    this.pool = client.pool;
    this.prisma = client.prisma;
  }

  private mapProfile(row: PrismaProfileRow): ProfileEntity {
    return { ...row, role: row.role as UserRole };
  }

  private mapAudit(row: PrismaRoleAuditRow): RoleAuditRecord {
    return {
      ...row,
      fromRole: row.fromRole as UserRole,
      toRole: row.toRole as UserRole,
    };
  }

  async findById(id: string): Promise<ProfileEntity | null> {
    const row = await this.prisma.profile.findUnique({ where: { id } });
    return row ? this.mapProfile(row) : null;
  }

  async findAll(params: { page: number; limit: number; role?: UserRole; search?: string }) {
    const where: ProfilesPrisma.ProfileWhereInput = {};
    if (params.role) where.role = params.role;
    if (params.search) {
      where.OR = [
        { email: { contains: params.search, mode: 'insensitive' } },
        { fullName: { contains: params.search, mode: 'insensitive' } },
      ];
    }
    const [items, total] = await Promise.all([
      this.prisma.profile.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (params.page - 1) * params.limit,
        take: params.limit,
      }),
      this.prisma.profile.count({ where }),
    ]);
    return { items: items.map((r) => this.mapProfile(r)), total };
  }

  async countActiveAdmins(): Promise<number> {
    return this.prisma.profile.count({ where: { role: UserRole.ADMIN, isActive: true } });
  }

  async upsertFromAuth(input: {
    id: string;
    email: string;
    fullName: string;
    role?: UserRole;
  }): Promise<ProfileEntity> {
    const row = await this.prisma.profile.upsert({
      where: { id: input.id },
      update: {},
      create: {
        id: input.id,
        email: input.email,
        fullName: input.fullName,
        role: input.role ?? UserRole.CUSTOMER,
      },
    });
    return this.mapProfile(row);
  }

  async updateProfile(id: string, input: UpdateProfileInput): Promise<ProfileEntity> {
    const row = await this.prisma.profile.update({
      where: { id },
      data: input,
    });
    return this.mapProfile(row);
  }

  async updateRoleWithAudit(input: {
    targetId: string;
    actorId: string;
    fromRole: UserRole;
    toRole: UserRole;
    reason?: string;
  }) {
    return this.prisma.$transaction(async (tx: ProfilesPrisma.TransactionClient) => {
      const profile = await tx.profile.update({
        where: { id: input.targetId },
        data: { role: input.toRole },
      });
      const audit = await tx.roleAuditLog.create({
        data: {
          targetId: input.targetId,
          actorId: input.actorId,
          fromRole: input.fromRole,
          toRole: input.toRole,
          reason: input.reason ?? null,
        },
      });
      return { profile: this.mapProfile(profile), audit: this.mapAudit(audit) };
    });
  }

  async healthCheck(): Promise<'up' | 'down'> {
    try {
      await this.pool.query('SELECT 1');
      return 'up';
    } catch {
      return 'down';
    }
  }
}
