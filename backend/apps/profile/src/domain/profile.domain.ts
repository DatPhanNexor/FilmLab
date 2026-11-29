import { UserRole } from '@filmlab/contracts';

export interface ProfileEntity {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  avatarUrl: string | null;
  city: string | null;
  locale: string;
  themePref: string;
  role: UserRole;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface RoleAuditRecord {
  id: string;
  targetId: string;
  actorId: string;
  fromRole: UserRole;
  toRole: UserRole;
  reason: string | null;
  createdAt: Date;
}

export interface UpdateProfileInput {
  fullName?: string;
  phone?: string | null;
  avatarUrl?: string | null;
  city?: string | null;
  locale?: string;
  themePref?: string;
}

export const PROFILE_REPOSITORY = 'PROFILE_REPOSITORY';

export interface ProfileRepositoryPort {
  findById(id: string): Promise<ProfileEntity | null>;
  findAll(params: { page: number; limit: number; role?: UserRole; search?: string }): Promise<{
    items: ProfileEntity[];
    total: number;
  }>;
  countActiveAdmins(): Promise<number>;
  upsertFromAuth(input: { id: string; email: string; fullName: string; role?: UserRole }): Promise<ProfileEntity>;
  updateProfile(id: string, input: UpdateProfileInput): Promise<ProfileEntity>;
  updateRoleWithAudit(input: {
    targetId: string;
    actorId: string;
    fromRole: UserRole;
    toRole: UserRole;
    reason?: string;
  }): Promise<{ profile: ProfileEntity; audit: RoleAuditRecord }>;
  healthCheck(): Promise<'up' | 'down' | 'memory'>;
}
