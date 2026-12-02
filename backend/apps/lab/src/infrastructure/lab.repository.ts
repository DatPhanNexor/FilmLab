import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { LabStaffRole, LabStatus, ValidatedLabServiceSnapshot } from '@filmlab/contracts';
import { loadPrismaServiceClient } from '@filmlab/common';
import type {
  Lab as PrismaLabRow,
  LabStaff as PrismaLabStaffRow,
  Prisma as LabsPrisma,
  PrismaClient as LabsPrismaClient,
} from '../../../../prisma/labs/generated/client';
import {
  LabDirectoryType,
  LabEntity,
  LabRepositoryPort,
  LabServiceEntity,
  LabStaffEntity,
  ListLabsFilter,
} from '../domain/lab.domain';

export class InMemoryLabRepository implements LabRepositoryPort {
  private readonly labs = new Map<string, LabEntity>();
  private readonly services = new Map<string, LabServiceEntity>();
  private readonly staff = new Map<string, LabStaffEntity>();

  async findLabs(filter: ListLabsFilter): Promise<{ items: LabEntity[]; total: number }> {
    let list = Array.from(this.labs.values());
    if (filter.status) {
      list = list.filter((l) => l.status === filter.status);
    }
    if (filter.city) {
      const city = filter.city.toLowerCase();
      list = list.filter((l) => l.city.toLowerCase().includes(city));
    }
    if (filter.search) {
      const q = filter.search.toLowerCase();
      list = list.filter(
        (l) =>
          l.name.toLowerCase().includes(q) ||
          (l.description ?? '').toLowerCase().includes(q) ||
          l.city.toLowerCase().includes(q),
      );
    }
    if (filter.filmFormat) {
      list = list.filter((l) => l.supportedFormats.includes(filter.filmFormat!));
    }
    if (filter.processType) {
      list = list.filter((l) => l.supportedProcesses.includes(filter.processType!));
    }
    if (filter.supportsPickup !== undefined) {
      list = list.filter((l) => l.supportsPickup === filter.supportsPickup);
    }

    if (filter.sortBy === 'turnaround') {
      list.sort((a, b) => a.avgTurnaroundHours - b.avgTurnaroundHours);
    } else if (filter.sortBy === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      list.sort((a, b) => b.ratingAvg - a.ratingAvg || a.avgTurnaroundHours - b.avgTurnaroundHours);
    }

    const start = (filter.page - 1) * filter.limit;
    return { items: list.slice(start, start + filter.limit), total: list.length };
  }

  async findLabById(id: string): Promise<LabEntity | null> {
    return this.labs.get(id) ?? null;
  }

  async createLab(input: {
    ownerId: string;
    name: string;
    slug: string;
    description?: string;
    city: string;
    district?: string;
    address: string;
    latitude?: number | null;
    longitude?: number | null;
    directoryType?: LabDirectoryType;
    sourceUrl?: string | null;
    phone?: string;
    email?: string;
    supportedFormats: string[];
    supportedProcesses: string[];
    avgTurnaroundHours: number;
    supportsPickup: boolean;
  }): Promise<LabEntity> {
    const now = new Date();
    const lab: LabEntity = {
      id: randomUUID(),
      ownerId: input.ownerId,
      name: input.name,
      slug: input.slug,
      description: input.description ?? null,
      city: input.city,
      district: input.district ?? null,
      address: input.address,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      directoryType: input.directoryType ?? 'PARTNER',
      sourceUrl: input.sourceUrl ?? null,
      verifiedAt: null,
      phone: input.phone ?? null,
      email: input.email ?? null,
      supportedFormats: input.supportedFormats,
      supportedProcesses: input.supportedProcesses,
      avgTurnaroundHours: input.avgTurnaroundHours,
      supportsPickup: input.supportsPickup,
      ratingAvg: 0,
      reviewCount: 0,
      status: LabStatus.PENDING_APPROVAL,
      approvedBy: null,
      approvedAt: null,
      rejectionReason: null,
      createdAt: now,
      updatedAt: now,
    };
    this.labs.set(lab.id, lab);
    await this.upsertStaff(lab.id, input.ownerId, LabStaffRole.LAB_OWNER);
    return lab;
  }

  async updateLab(id: string, patch: Partial<LabEntity>): Promise<LabEntity> {
    const existing = this.labs.get(id);
    if (!existing) throw new Error('Lab not found');
    const updated: LabEntity = { ...existing, ...patch, id, updatedAt: new Date() };
    this.labs.set(id, updated);
    return updated;
  }

  async findServicesByLabId(labId: string, activeOnly = false): Promise<LabServiceEntity[]> {
    return Array.from(this.services.values())
      .filter((s) => s.labId === labId && (!activeOnly || s.isActive))
      .sort((a, b) => a.priceVnd - b.priceVnd);
  }

  async findServicesByLabIds(
    labIds: string[],
    activeOnly = false,
  ): Promise<Map<string, LabServiceEntity[]>> {
    const grouped = new Map<string, LabServiceEntity[]>();
    if (labIds.length === 0) return grouped;
    const wanted = new Set(labIds);
    const matched = Array.from(this.services.values())
      .filter((s) => wanted.has(s.labId) && (!activeOnly || s.isActive))
      .sort((a, b) => a.priceVnd - b.priceVnd);
    for (const svc of matched) {
      const bucket = grouped.get(svc.labId);
      if (bucket) {
        bucket.push(svc);
      } else {
        grouped.set(svc.labId, [svc]);
      }
    }
    return grouped;
  }

  async findServiceById(labId: string, serviceId: string): Promise<LabServiceEntity | null> {
    const svc = this.services.get(serviceId);
    if (!svc || svc.labId !== labId) return null;
    return svc;
  }

  async createService(
    labId: string,
    input: Omit<LabServiceEntity, 'id' | 'labId' | 'createdAt' | 'updatedAt'>,
  ): Promise<LabServiceEntity> {
    const now = new Date();
    const svc: LabServiceEntity = {
      id: randomUUID(),
      labId,
      ...input,
      createdAt: now,
      updatedAt: now,
    };
    this.services.set(svc.id, svc);
    return svc;
  }

  async updateService(
    labId: string,
    serviceId: string,
    patch: Partial<LabServiceEntity>,
  ): Promise<LabServiceEntity> {
    const existing = await this.findServiceById(labId, serviceId);
    if (!existing) throw new Error('Service not found');
    const updated: LabServiceEntity = {
      ...existing,
      ...patch,
      id: serviceId,
      labId,
      updatedAt: new Date(),
    };
    this.services.set(serviceId, updated);
    return updated;
  }

  async findStaffByLabId(labId: string): Promise<LabStaffEntity[]> {
    return Array.from(this.staff.values()).filter((s) => s.labId === labId && s.isActive);
  }

  async findUserLabIds(userId: string): Promise<string[]> {
    const owned = Array.from(this.labs.values())
      .filter((l) => l.ownerId === userId)
      .map((l) => l.id);
    const assigned = Array.from(this.staff.values())
      .filter((s) => s.userId === userId && s.isActive)
      .map((s) => s.labId);
    return Array.from(new Set([...owned, ...assigned]));
  }

  async isLabMember(labId: string, userId: string): Promise<boolean> {
    const lab = this.labs.get(labId);
    if (!lab) return false;
    if (lab.ownerId === userId) return true;
    const key = `${labId}:${userId}`;
    const member = this.staff.get(key);
    return Boolean(member && member.isActive);
  }

  async upsertStaff(labId: string, userId: string, staffRole: LabStaffRole): Promise<LabStaffEntity> {
    const key = `${labId}:${userId}`;
    const existing = this.staff.get(key);
    const record: LabStaffEntity = {
      id: existing?.id ?? randomUUID(),
      labId,
      userId,
      staffRole,
      isActive: true,
      createdAt: existing?.createdAt ?? new Date(),
    };
    this.staff.set(key, record);
    return record;
  }

  async removeStaff(labId: string, userId: string): Promise<boolean> {
    const key = `${labId}:${userId}`;
    const existing = this.staff.get(key);
    if (!existing) return false;
    this.staff.set(key, { ...existing, isActive: false });
    return true;
  }

  async validateServicesForOrder(labId: string, serviceIds: string[]) {
    const lab = this.labs.get(labId) ?? null;
    if (!lab) return { lab: null, snapshots: [] };
    const snapshots: ValidatedLabServiceSnapshot[] = [];
    for (const sid of serviceIds) {
      const svc = this.services.get(sid);
      if (svc && svc.labId === labId && svc.isActive) {
        snapshots.push({
          labId: lab.id,
          labName: lab.name,
          serviceId: svc.id,
          serviceName: svc.name,
          filmFormat: svc.filmFormat,
          processType: svc.processType,
          scanResolution: svc.scanResolution,
          printOption: svc.printOption,
          unitPriceVnd: svc.priceVnd,
          turnaroundHours: svc.turnaroundHours,
        });
      }
    }
    return { lab, snapshots };
  }

  async healthCheck(): Promise<'memory'> {
    return 'memory';
  }
}

export class PrismaLabRepository implements LabRepositoryPort {
  private readonly pool: Pool;
  private readonly prisma: LabsPrismaClient;

  constructor(databaseUrl: string) {
    const client = loadPrismaServiceClient<LabsPrismaClient>('labs', databaseUrl);
    this.pool = client.pool;
    this.prisma = client.prisma;
  }

  private mapLab(row: PrismaLabRow): LabEntity {
    return {
      ...row,
      latitude: row.latitude ?? null,
      longitude: row.longitude ?? null,
      directoryType: (row.directoryType === 'DIRECTORY_ONLY' ? 'DIRECTORY_ONLY' : 'PARTNER') as LabDirectoryType,
      sourceUrl: row.sourceUrl ?? null,
      verifiedAt: row.verifiedAt ?? null,
      ratingAvg: Number(row.ratingAvg ?? 0),
      status: row.status as LabStatus,
    };
  }

  private mapStaff(row: PrismaLabStaffRow): LabStaffEntity {
    return {
      ...row,
      staffRole: row.staffRole as LabStaffRole,
    };
  }

  async findLabs(filter: ListLabsFilter) {
    const where: LabsPrisma.LabWhereInput = {};
    if (filter.status) where.status = filter.status;
    if (filter.city) where.city = { contains: filter.city, mode: 'insensitive' };
    if (filter.search) {
      where.OR = [
        { name: { contains: filter.search, mode: 'insensitive' } },
        { description: { contains: filter.search, mode: 'insensitive' } },
        { city: { contains: filter.search, mode: 'insensitive' } },
      ];
    }
    if (filter.filmFormat) where.supportedFormats = { has: filter.filmFormat };
    if (filter.processType) where.supportedProcesses = { has: filter.processType };
    if (filter.supportsPickup !== undefined) where.supportsPickup = filter.supportsPickup;

    const orderBy: LabsPrisma.LabOrderByWithRelationInput =
      filter.sortBy === 'turnaround'
        ? { avgTurnaroundHours: 'asc' }
        : filter.sortBy === 'name'
          ? { name: 'asc' }
          : { ratingAvg: 'desc' };

    const [rows, total] = await Promise.all([
      this.prisma.lab.findMany({
        where,
        orderBy,
        skip: (filter.page - 1) * filter.limit,
        take: filter.limit,
      }),
      this.prisma.lab.count({ where }),
    ]);

    return { items: rows.map((r) => this.mapLab(r)), total };
  }

  async findLabById(id: string): Promise<LabEntity | null> {
    const row = await this.prisma.lab.findUnique({ where: { id } });
    return row ? this.mapLab(row) : null;
  }

  async createLab(input: {
    ownerId: string;
    name: string;
    slug: string;
    description?: string;
    city: string;
    district?: string;
    address: string;
    latitude?: number | null;
    longitude?: number | null;
    directoryType?: LabDirectoryType;
    sourceUrl?: string | null;
    phone?: string;
    email?: string;
    supportedFormats: string[];
    supportedProcesses: string[];
    avgTurnaroundHours: number;
    supportsPickup: boolean;
  }): Promise<LabEntity> {
    const row = await this.prisma.$transaction(async (tx: LabsPrisma.TransactionClient) => {
      const created = await tx.lab.create({ data: input });
      await tx.labStaff.create({
        data: { labId: created.id, userId: input.ownerId, staffRole: LabStaffRole.LAB_OWNER },
      });
      return created;
    });
    return this.mapLab(row);
  }

  async updateLab(id: string, patch: Partial<LabEntity>): Promise<LabEntity> {
    const { distanceKm: _d, distanceMode: _dm, services: _s, ...dbPatch } = patch;
    void _d;
    void _dm;
    void _s;
    const row = await this.prisma.lab.update({ where: { id }, data: dbPatch });
    return this.mapLab(row);
  }

  async findServicesByLabId(labId: string, activeOnly = false): Promise<LabServiceEntity[]> {
    return this.prisma.labService.findMany({
      where: { labId, ...(activeOnly ? { isActive: true } : {}) },
      orderBy: { priceVnd: 'asc' },
    });
  }

  async findServicesByLabIds(
    labIds: string[],
    activeOnly = false,
  ): Promise<Map<string, LabServiceEntity[]>> {
    const grouped = new Map<string, LabServiceEntity[]>();
    if (labIds.length === 0) return grouped;
    const rows: LabServiceEntity[] = await this.prisma.labService.findMany({
      where: { labId: { in: labIds }, ...(activeOnly ? { isActive: true } : {}) },
      orderBy: { priceVnd: 'asc' },
    });
    for (const svc of rows) {
      const bucket = grouped.get(svc.labId);
      if (bucket) {
        bucket.push(svc);
      } else {
        grouped.set(svc.labId, [svc]);
      }
    }
    return grouped;
  }

  async findServiceById(labId: string, serviceId: string): Promise<LabServiceEntity | null> {
    return this.prisma.labService.findFirst({ where: { id: serviceId, labId } });
  }

  async createService(
    labId: string,
    input: Omit<LabServiceEntity, 'id' | 'labId' | 'createdAt' | 'updatedAt'>,
  ): Promise<LabServiceEntity> {
    return this.prisma.labService.create({ data: { labId, ...input } });
  }

  async updateService(
    labId: string,
    serviceId: string,
    patch: Partial<LabServiceEntity>,
  ): Promise<LabServiceEntity> {
    await this.prisma.labService.findFirstOrThrow({ where: { id: serviceId, labId } });
    return this.prisma.labService.update({ where: { id: serviceId }, data: patch });
  }

  async findStaffByLabId(labId: string): Promise<LabStaffEntity[]> {
    const rows = await this.prisma.labStaff.findMany({ where: { labId, isActive: true } });
    return rows.map((r) => this.mapStaff(r));
  }

  async findUserLabIds(userId: string): Promise<string[]> {
    const [owned, assigned] = await Promise.all([
      this.prisma.lab.findMany({ where: { ownerId: userId }, select: { id: true } }),
      this.prisma.labStaff.findMany({
        where: { userId, isActive: true },
        select: { labId: true },
      }),
    ]);
    return Array.from(
      new Set([
        ...owned.map((l) => l.id),
        ...assigned.map((s) => s.labId),
      ]),
    );
  }

  async isLabMember(labId: string, userId: string): Promise<boolean> {
    const lab = await this.prisma.lab.findUnique({ where: { id: labId }, select: { ownerId: true } });
    if (!lab) return false;
    if (lab.ownerId === userId) return true;
    const staff = await this.prisma.labStaff.findFirst({
      where: { labId, userId, isActive: true },
    });
    return Boolean(staff);
  }

  async upsertStaff(labId: string, userId: string, staffRole: LabStaffRole): Promise<LabStaffEntity> {
    const row = await this.prisma.labStaff.upsert({
      where: { labId_userId: { labId, userId } },
      update: { staffRole, isActive: true },
      create: { labId, userId, staffRole, isActive: true },
    });
    return this.mapStaff(row);
  }

  async removeStaff(labId: string, userId: string): Promise<boolean> {
    const result = await this.prisma.labStaff.updateMany({
      where: { labId, userId },
      data: { isActive: false },
    });
    return result.count > 0;
  }

  async validateServicesForOrder(labId: string, serviceIds: string[]) {
    const lab = await this.findLabById(labId);
    if (!lab) return { lab: null, snapshots: [] };
    const rows: LabServiceEntity[] = await this.prisma.labService.findMany({
      where: { labId, id: { in: serviceIds }, isActive: true },
    });
    const byId = new Map(rows.map((r) => [r.id, r]));
    const snapshots: ValidatedLabServiceSnapshot[] = [];
    for (const sid of serviceIds) {
      const svc = byId.get(sid);
      if (svc) {
        snapshots.push({
          labId: lab.id,
          labName: lab.name,
          serviceId: svc.id,
          serviceName: svc.name,
          filmFormat: svc.filmFormat,
          processType: svc.processType,
          scanResolution: svc.scanResolution,
          printOption: svc.printOption,
          unitPriceVnd: svc.priceVnd,
          turnaroundHours: svc.turnaroundHours,
        });
      }
    }
    return { lab, snapshots };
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
