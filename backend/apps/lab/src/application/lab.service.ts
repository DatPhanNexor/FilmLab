import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import {
  AuthenticatedActor,
  LabStaffRole,
  LabStatus,
  UserRole,
  ValidatedLabServiceSnapshot,
} from '@filmlab/contracts';
import {
  computeHaversineKm,
  LAB_REPOSITORY,
  LabDirectoryType,
  LabEntity,
  LabRepositoryPort,
  LabServiceEntity,
  ListLabsFilter,
} from '../domain/lab.domain';

function slugify(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);
  const suffix = randomBytes(3).toString('hex').slice(0, 5);
  return `${base || 'lab'}-${suffix}`;
}

@Injectable()
export class LabService {
  constructor(
    @Inject(LAB_REPOSITORY)
    private readonly repo: LabRepositoryPort,
  ) {}

  private async attachServicesIfRequested(
    result: { items: LabEntity[]; total: number },
    includeServices?: boolean,
  ): Promise<{ items: LabEntity[]; total: number }> {
    if (!includeServices || result.items.length === 0) {
      return result;
    }
    const serviceMap = await this.repo.findServicesByLabIds(
      result.items.map((l) => l.id),
      true,
    );
    return {
      total: result.total,
      items: result.items.map((lab) => ({
        ...lab,
        services: serviceMap.get(lab.id) ?? [],
      })),
    };
  }

  async listLabs(filter: ListLabsFilter, actor?: AuthenticatedActor) {
    const effectiveFilter: ListLabsFilter = { ...filter };
    // Security invariant: Public & non-admin users only discover APPROVED Film Labs
    if (!actor || actor.role !== UserRole.ADMIN) {
      effectiveFilter.status = LabStatus.APPROVED;
    }

    const hasGeo = typeof effectiveFilter.lat === 'number' && typeof effectiveFilter.lng === 'number';
    if (!hasGeo) {
      if (effectiveFilter.sortBy === 'nearest') {
        effectiveFilter.sortBy = 'rating';
      }
      return this.attachServicesIfRequested(
        await this.repo.findLabs(effectiveFilter),
        effectiveFilter.includeServices,
      );
    }

    const { items } = await this.repo.findLabs({
      ...effectiveFilter,
      page: 1,
      limit: 200,
      sortBy: effectiveFilter.sortBy === 'nearest' ? 'rating' : effectiveFilter.sortBy,
    });

    const userLat = effectiveFilter.lat!;
    const userLng = effectiveFilter.lng!;
    let annotated = items.map((lab) => {
      const distanceKm =
        typeof lab.latitude === 'number' && typeof lab.longitude === 'number'
          ? computeHaversineKm(userLat, userLng, lab.latitude, lab.longitude)
          : null;
      return {
        ...lab,
        distanceKm,
        distanceMode: 'STRAIGHT_LINE_HAVERSINE' as const,
      };
    });

    if (typeof effectiveFilter.radiusKm === 'number') {
      annotated = annotated.filter(
        (lab) => lab.distanceKm !== null && lab.distanceKm <= effectiveFilter.radiusKm!,
      );
    }

    if (effectiveFilter.sortBy === 'nearest') {
      annotated.sort((a, b) => {
        if (a.distanceKm === null && b.distanceKm === null) return b.ratingAvg - a.ratingAvg;
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        return a.distanceKm - b.distanceKm || b.ratingAvg - a.ratingAvg;
      });
    }

    const start = (effectiveFilter.page - 1) * effectiveFilter.limit;
    return this.attachServicesIfRequested(
      {
        items: annotated.slice(start, start + effectiveFilter.limit),
        total: annotated.length,
      },
      effectiveFilter.includeServices,
    );
  }

  async getLabDetails(id: string, actor?: AuthenticatedActor) {
    const lab = await this.repo.findLabById(id);
    if (!lab) {
      throw new NotFoundException(`Film Lab ${id} not found`);
    }
    if (lab.status !== LabStatus.APPROVED) {
      const canViewUnapproved =
        actor &&
        (actor.role === UserRole.ADMIN ||
          lab.ownerId === actor.userId ||
          (await this.repo.isLabMember(id, actor.userId)));
      if (!canViewUnapproved) {
        throw new NotFoundException(`Film Lab ${id} not found`);
      }
    }
    const isAdminOrMember =
      actor &&
      (actor.role === UserRole.ADMIN ||
        lab.ownerId === actor.userId ||
        (await this.repo.isLabMember(id, actor.userId)));
    const services = await this.repo.findServicesByLabId(id, !isAdminOrMember);
    return { ...lab, services };
  }

  async createLab(
    actor: AuthenticatedActor,
    input: {
      name: string;
      description?: string;
      city: string;
      district?: string;
      address: string;
      latitude?: number;
      longitude?: number;
      directoryType?: LabDirectoryType;
      sourceUrl?: string;
      phone?: string;
      email?: string;
      supportedFormats: string[];
      supportedProcesses: string[];
      avgTurnaroundHours?: number;
      supportsPickup?: boolean;
    },
  ): Promise<LabEntity> {
    if (actor.role !== UserRole.LAB_OWNER && actor.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only LAB_OWNER or ADMIN can register a Film Lab');
    }
    const directoryType: LabDirectoryType =
      actor.role === UserRole.ADMIN && input.directoryType ? input.directoryType : 'PARTNER';
    return this.repo.createLab({
      ownerId: actor.userId,
      name: input.name,
      slug: slugify(input.name),
      description: input.description,
      city: input.city,
      district: input.district,
      address: input.address,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      directoryType,
      sourceUrl: actor.role === UserRole.ADMIN ? input.sourceUrl ?? null : null,
      phone: input.phone,
      email: input.email,
      supportedFormats: input.supportedFormats,
      supportedProcesses: input.supportedProcesses,
      avgTurnaroundHours: input.avgTurnaroundHours ?? 48,
      supportsPickup: input.supportsPickup ?? false,
    });
  }

  async updateLab(
    labId: string,
    actor: AuthenticatedActor,
    patch: Partial<{
      name: string;
      description: string;
      city: string;
      district: string;
      address: string;
      latitude: number;
      longitude: number;
      directoryType: LabDirectoryType;
      sourceUrl: string;
      phone: string;
      email: string;
      supportedFormats: string[];
      supportedProcesses: string[];
      avgTurnaroundHours: number;
      supportsPickup: boolean;
    }>,
  ): Promise<LabEntity> {
    const lab = await this.repo.findLabById(labId);
    if (!lab) throw new NotFoundException(`Film Lab ${labId} not found`);
    if (actor.role !== UserRole.ADMIN && lab.ownerId !== actor.userId) {
      throw new ForbiddenException('Only the Lab Owner or ADMIN may update this lab');
    }
    const safePatch = { ...patch };
    if (actor.role !== UserRole.ADMIN) {
      delete safePatch.directoryType;
      delete safePatch.sourceUrl;
    }
    return this.repo.updateLab(labId, safePatch);
  }

  async approveLab(
    labId: string,
    actor: AuthenticatedActor,
    decision: { status: LabStatus.APPROVED | LabStatus.REJECTED; rejectionReason?: string },
  ): Promise<LabEntity> {
    if (actor.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only ADMIN may approve or reject a Film Lab');
    }
    const lab = await this.repo.findLabById(labId);
    if (!lab) throw new NotFoundException(`Film Lab ${labId} not found`);

    return this.repo.updateLab(labId, {
      status: decision.status,
      approvedBy: actor.userId,
      approvedAt: decision.status === LabStatus.APPROVED ? new Date() : null,
      rejectionReason: decision.status === LabStatus.REJECTED ? decision.rejectionReason ?? null : null,
    });
  }

  async listServices(labId: string, actor?: AuthenticatedActor): Promise<LabServiceEntity[]> {
    const lab = await this.repo.findLabById(labId);
    if (!lab) throw new NotFoundException(`Film Lab ${labId} not found`);
    const isAdminOrMember =
      actor &&
      (actor.role === UserRole.ADMIN ||
        lab.ownerId === actor.userId ||
        (await this.repo.isLabMember(labId, actor.userId)));
    if (lab.status !== LabStatus.APPROVED && !isAdminOrMember) {
      throw new NotFoundException(`Film Lab ${labId} not found`);
    }
    return this.repo.findServicesByLabId(labId, !isAdminOrMember);
  }

  async createService(
    labId: string,
    actor: AuthenticatedActor,
    input: {
      name: string;
      description?: string;
      filmFormat: string;
      processType: string;
      scanResolution: string;
      printOption?: string;
      priceVnd: number;
      turnaroundHours?: number;
    },
  ): Promise<LabServiceEntity> {
    const lab = await this.repo.findLabById(labId);
    if (!lab) throw new NotFoundException(`Film Lab ${labId} not found`);
    if (actor.role !== UserRole.ADMIN && lab.ownerId !== actor.userId) {
      throw new ForbiddenException('Only the Lab Owner or ADMIN may manage lab services');
    }
    if (!Number.isInteger(input.priceVnd) || input.priceVnd <= 0) {
      throw new BadRequestException('priceVnd must be a positive integer');
    }
    return this.repo.createService(labId, {
      name: input.name,
      description: input.description ?? null,
      filmFormat: input.filmFormat,
      processType: input.processType,
      scanResolution: input.scanResolution,
      printOption: input.printOption ?? 'NONE',
      priceVnd: input.priceVnd,
      turnaroundHours: input.turnaroundHours ?? lab.avgTurnaroundHours,
      isActive: true,
    });
  }

  async updateService(
    labId: string,
    serviceId: string,
    actor: AuthenticatedActor,
    patch: Partial<{
      name: string;
      description: string;
      filmFormat: string;
      processType: string;
      scanResolution: string;
      printOption: string;
      priceVnd: number;
      turnaroundHours: number;
      isActive: boolean;
    }>,
  ): Promise<LabServiceEntity> {
    const lab = await this.repo.findLabById(labId);
    if (!lab) throw new NotFoundException(`Film Lab ${labId} not found`);
    if (actor.role !== UserRole.ADMIN && lab.ownerId !== actor.userId) {
      throw new ForbiddenException('Only the Lab Owner or ADMIN may update lab services');
    }
    const existing = await this.repo.findServiceById(labId, serviceId);
    if (!existing) throw new NotFoundException(`Service ${serviceId} not found for lab ${labId}`);
    if (patch.priceVnd !== undefined && (!Number.isInteger(patch.priceVnd) || patch.priceVnd <= 0)) {
      throw new BadRequestException('priceVnd must be a positive integer');
    }
    return this.repo.updateService(labId, serviceId, patch);
  }

  async listStaff(labId: string, actor: AuthenticatedActor) {
    const lab = await this.repo.findLabById(labId);
    if (!lab) throw new NotFoundException(`Film Lab ${labId} not found`);
    const isMember = actor.role === UserRole.ADMIN || (await this.repo.isLabMember(labId, actor.userId));
    if (!isMember) {
      throw new ForbiddenException('Not authorized to view staff for this Film Lab');
    }
    return this.repo.findStaffByLabId(labId);
  }

  async addStaff(
    labId: string,
    actor: AuthenticatedActor,
    userId: string,
    staffRole: LabStaffRole = LabStaffRole.STAFF,
  ) {
    const lab = await this.repo.findLabById(labId);
    if (!lab) throw new NotFoundException(`Film Lab ${labId} not found`);
    if (actor.role !== UserRole.ADMIN && lab.ownerId !== actor.userId) {
      throw new ForbiddenException('Only Lab Owner or ADMIN may add staff');
    }
    return this.repo.upsertStaff(labId, userId, staffRole);
  }

  async removeStaff(labId: string, actor: AuthenticatedActor, userId: string) {
    const lab = await this.repo.findLabById(labId);
    if (!lab) throw new NotFoundException(`Film Lab ${labId} not found`);
    if (actor.role !== UserRole.ADMIN && lab.ownerId !== actor.userId) {
      throw new ForbiddenException('Only Lab Owner or ADMIN may remove staff');
    }
    if (lab.ownerId === userId) {
      throw new BadRequestException('Cannot remove the primary lab owner');
    }
    const removed = await this.repo.removeStaff(labId, userId);
    if (!removed) throw new NotFoundException('Staff member not found');
    return { removed: true };
  }

  async validateServicesForOrder(
    labId: string,
    serviceIds: string[],
  ): Promise<{ labId: string; labName: string; snapshots: ValidatedLabServiceSnapshot[] }> {
    const { lab, snapshots } = await this.repo.validateServicesForOrder(labId, serviceIds);
    if (!lab) {
      throw new NotFoundException(`Film Lab ${labId} not found`);
    }
    if (lab.status !== LabStatus.APPROVED) {
      throw new BadRequestException('Orders can only be placed with APPROVED Film Labs');
    }
    if (lab.directoryType === 'DIRECTORY_ONLY') {
      throw new BadRequestException('Orders can only be placed with onboarded PARTNER Film Labs');
    }
    if (snapshots.length !== serviceIds.length) {
      throw new BadRequestException('One or more requested lab services are invalid or inactive');
    }
    return { labId: lab.id, labName: lab.name, snapshots };
  }

  async checkMembership(labId: string, userId: string): Promise<{ isMember: boolean }> {
    return { isMember: await this.repo.isLabMember(labId, userId) };
  }

  async getUserLabs(userId: string): Promise<{ labIds: string[] }> {
    return { labIds: await this.repo.findUserLabIds(userId) };
  }

  async healthCheck() {
    return this.repo.healthCheck();
  }
}
