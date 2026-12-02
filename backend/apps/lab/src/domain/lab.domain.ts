import { LabStaffRole, LabStatus, ValidatedLabServiceSnapshot } from '@filmlab/contracts';

export type LabDirectoryType = 'PARTNER' | 'DIRECTORY_ONLY';

export interface LabEntity {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  description: string | null;
  city: string;
  district: string | null;
  address: string;
  latitude: number | null;
  longitude: number | null;
  directoryType: LabDirectoryType;
  sourceUrl: string | null;
  verifiedAt: Date | null;
  phone: string | null;
  email: string | null;
  supportedFormats: string[];
  supportedProcesses: string[];
  avgTurnaroundHours: number;
  supportsPickup: boolean;
  ratingAvg: number;
  reviewCount: number;
  status: LabStatus;
  approvedBy: string | null;
  approvedAt: Date | null;
  rejectionReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  distanceKm?: number | null;
  distanceMode?: 'STRAIGHT_LINE_HAVERSINE';
  services?: LabServiceEntity[];
}

export function computeHaversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

export interface LabServiceEntity {
  id: string;
  labId: string;
  name: string;
  description: string | null;
  filmFormat: string;
  processType: string;
  scanResolution: string;
  printOption: string;
  priceVnd: number;
  turnaroundHours: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface LabStaffEntity {
  id: string;
  labId: string;
  userId: string;
  staffRole: LabStaffRole;
  isActive: boolean;
  createdAt: Date;
}

export interface ListLabsFilter {
  page: number;
  limit: number;
  city?: string;
  search?: string;
  filmFormat?: string;
  processType?: string;
  supportsPickup?: boolean;
  status?: LabStatus;
  sortBy?: 'rating' | 'turnaround' | 'name' | 'nearest';
  lat?: number;
  lng?: number;
  radiusKm?: number;
  includeServices?: boolean;
}

export const LAB_REPOSITORY = 'LAB_REPOSITORY';

export interface LabRepositoryPort {
  findLabs(filter: ListLabsFilter): Promise<{ items: LabEntity[]; total: number }>;
  findLabById(id: string): Promise<LabEntity | null>;
  createLab(input: {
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
  }): Promise<LabEntity>;
  updateLab(id: string, patch: Partial<LabEntity>): Promise<LabEntity>;
  findServicesByLabId(labId: string, activeOnly?: boolean): Promise<LabServiceEntity[]>;
  findServicesByLabIds(labIds: string[], activeOnly?: boolean): Promise<Map<string, LabServiceEntity[]>>;
  findServiceById(labId: string, serviceId: string): Promise<LabServiceEntity | null>;
  createService(
    labId: string,
    input: Omit<LabServiceEntity, 'id' | 'labId' | 'createdAt' | 'updatedAt'>,
  ): Promise<LabServiceEntity>;
  updateService(
    labId: string,
    serviceId: string,
    patch: Partial<LabServiceEntity>,
  ): Promise<LabServiceEntity>;
  findStaffByLabId(labId: string): Promise<LabStaffEntity[]>;
  findUserLabIds(userId: string): Promise<string[]>;
  isLabMember(labId: string, userId: string): Promise<boolean>;
  upsertStaff(labId: string, userId: string, staffRole: LabStaffRole): Promise<LabStaffEntity>;
  removeStaff(labId: string, userId: string): Promise<boolean>;
  validateServicesForOrder(
    labId: string,
    serviceIds: string[],
  ): Promise<{ lab: LabEntity | null; snapshots: ValidatedLabServiceSnapshot[] }>;
  healthCheck(): Promise<'up' | 'down' | 'memory'>;
}
