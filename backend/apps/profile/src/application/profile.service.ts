import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthenticatedActor, UserRole } from '@filmlab/contracts';
import {
  PROFILE_REPOSITORY,
  ProfileEntity,
  ProfileRepositoryPort,
  UpdateProfileInput,
} from '../domain/profile.domain';

@Injectable()
export class ProfileService {
  constructor(
    @Inject(PROFILE_REPOSITORY)
    private readonly repo: ProfileRepositoryPort,
  ) {}

  async getOrCreateMyProfile(actor: AuthenticatedActor): Promise<ProfileEntity> {
    const existing = await this.repo.findById(actor.userId);
    if (existing) return existing;
    return this.repo.upsertFromAuth({
      id: actor.userId,
      email: actor.email,
      fullName: actor.fullName || actor.email.split('@')[0],
      // New accounts default to CUSTOMER; only authoritative JWT ADMIN bootstrap is accepted if seeded
      role: UserRole.CUSTOMER,
    });
  }

  async updateMyProfile(
    actor: AuthenticatedActor,
    input: UpdateProfileInput,
  ): Promise<ProfileEntity> {
    await this.getOrCreateMyProfile(actor);
    return this.repo.updateProfile(actor.userId, input);
  }

  async getProfileById(targetId: string, actor: AuthenticatedActor): Promise<ProfileEntity> {
    if (actor.role !== UserRole.ADMIN && actor.userId !== targetId) {
      throw new ForbiddenException('You are not authorized to access another user profile');
    }
    const profile = await this.repo.findById(targetId);
    if (!profile) {
      throw new NotFoundException(`Profile ${targetId} not found`);
    }
    return profile;
  }

  async listUsers(params: { page: number; limit: number; role?: UserRole; search?: string }) {
    return this.repo.findAll(params);
  }

  async changeUserRole(
    targetId: string,
    newRole: UserRole,
    actor: AuthenticatedActor,
    reason?: string,
  ): Promise<ProfileEntity> {
    if (actor.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only ADMIN may modify user roles');
    }
    const target = await this.repo.findById(targetId);
    if (!target) {
      throw new NotFoundException(`User ${targetId} not found`);
    }
    if (target.role === UserRole.ADMIN && newRole !== UserRole.ADMIN) {
      const adminCount = await this.repo.countActiveAdmins();
      if (adminCount <= 1) {
        throw new BadRequestException('Cannot demote the last active platform administrator');
      }
    }
    const { profile } = await this.repo.updateRoleWithAudit({
      targetId,
      actorId: actor.userId,
      fromRole: target.role,
      toRole: newRole,
      reason,
    });
    return profile;
  }

  async healthCheck() {
    return this.repo.healthCheck();
  }
}
