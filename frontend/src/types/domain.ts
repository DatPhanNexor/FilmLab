export type UserRole =
  | 'CUSTOMER'
  | 'LAB_OWNER'
  | 'STAFF'
  | 'EXPERT'
  | 'DELIVERY_PARTNER'
  | 'ADMIN';

export type LabStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
export type LabDirectoryType = 'PARTNER' | 'DIRECTORY_ONLY';
export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED';
export type DeliveryMethod = 'DROP_OFF' | 'PICKUP';

export type FilmJobStage =
  | 'WAITING_FOR_FILM'
  | 'RECEIVED'
  | 'DEVELOPING'
  | 'WASHING'
  | 'DRYING'
  | 'SCANNING'
  | 'QC'
  | 'COMPLETED';

export const FILM_JOB_STAGES: readonly FilmJobStage[] = [
  'WAITING_FOR_FILM',
  'RECEIVED',
  'DEVELOPING',
  'WASHING',
  'DRYING',
  'SCANNING',
  'QC',
  'COMPLETED',
] as const;

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  city?: string | null;
  avatarUrl?: string | null;
  role: UserRole;
  locale: 'vi' | 'en';
  themePref: 'light' | 'dark' | 'system';
}

export interface LabServicePackage {
  id: string;
  labId: string;
  name: string;
  description?: string | null;
  filmFormat: string;
  processType: string;
  scanResolution: string;
  printOption: string;
  priceVnd: number;
  turnaroundHours: number;
  isActive: boolean;
}

export interface LabStaffMember {
  id: string;
  labId: string;
  userId: string;
  staffRole: 'LAB_OWNER' | 'STAFF';
  isActive: boolean;
  createdAt: string;
}

export interface FilmLab {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  description?: string | null;
  city: string;
  district?: string | null;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  directoryType?: LabDirectoryType;
  sourceUrl?: string | null;
  distanceKm?: number | null;
  distanceMode?: 'STRAIGHT_LINE_HAVERSINE';
  phone?: string | null;
  email?: string | null;
  supportedFormats: string[];
  supportedProcesses: string[];
  avgTurnaroundHours: number;
  supportsPickup: boolean;
  ratingAvg: number;
  reviewCount: number;
  status: LabStatus;
  services: LabServicePackage[];
}

export interface OrderItem {
  id: string;
  labServiceId: string;
  serviceNameSnapshot: string;
  unitPriceVnd: number;
  filmStock: string;
  filmFormat: string;
  processType: string;
  scanResolution: string;
}

export interface OrderRecord {
  id: string;
  orderCode: string;
  customerId: string;
  labId: string;
  labNameSnapshot: string;
  status: OrderStatus;
  deliveryMethod: DeliveryMethod;
  pickupAddress?: string | null;
  notes?: string | null;
  totalAmountVnd: number;
  currency: 'VND';
  createdAt: string;
  completedAt?: string | null;
  items: OrderItem[];
}

export interface FilmJob {
  id: string;
  orderId: string;
  orderCode: string;
  orderItemId: string;
  customerId: string;
  labId: string;
  serviceNameSnapshot: string;
  filmStock: string;
  filmFormat: string;
  processType: string;
  scanResolution: string;
  stage: FilmJobStage;
  history: Array<{
    id: string;
    fromStage: FilmJobStage | null;
    toStage: FilmJobStage;
    actorRole: string;
    note?: string | null;
    createdAt: string;
  }>;
}

export interface ArchiveAlbum {
  id: string;
  ownerId: string;
  title: string;
  description?: string | null;
  isPrivate: boolean;
  createdAt: string;
}

export interface ScanAsset {
  id: string;
  orderId: string;
  jobId: string;
  customerId: string;
  labId: string;
  albumId: string | null;
  fileName: string;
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

export interface PaymentRecord {
  id: string;
  orderId: string;
  customerId: string;
  labId: string;
  amountVnd: number;
  platformFeeVnd: number;
  currency: string;
  status: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED' | string;
  provider: string;
  providerRef?: string | null;
  createdAt: string;
}

export type ShipmentStatus =
  | 'REQUESTED'
  | 'ASSIGNED'
  | 'PICKED_UP'
  | 'DELIVERED_TO_LAB'
  | 'RETURNING_TO_CUSTOMER'
  | 'COMPLETED';

export interface ShipmentRecord {
  id: string;
  orderId: string;
  customerId: string;
  labId: string;
  courierId?: string | null;
  pickupAddress: string;
  deliveryAddress: string;
  status: ShipmentStatus | string;
  trackingCode: string;
  createdAt: string;
}

export type MarketplaceCategory = 'CAMERA' | 'LENS' | 'FILM_ROLL' | 'DARKROOM' | 'ACCESSORY';

export interface MarketplaceListing {
  id: string;
  sellerId: string;
  title: string;
  category: MarketplaceCategory | string;
  listingType: 'SALE' | 'EXCHANGE' | string;
  priceVnd: number;
  condition: 'NEW' | 'MINT' | 'GOOD' | 'FAIR' | string;
  description?: string | null;
  status: 'ACTIVE' | 'SOLD' | 'HIDDEN' | string;
  reportCount: number;
  createdAt: string;
}

export interface MarketplaceTransaction {
  id: string;
  listingId: string;
  buyerId: string;
  sellerId: string;
  offerType: 'PURCHASE' | 'EXCHANGE';
  offerPriceVnd: number;
  note?: string | null;
  status: string;
  isSandbox: boolean;
  createdAt: string;
}

export interface CommunityArticle {
  id: string;
  authorId?: string;
  title: string;
  category: 'TUTORIAL' | 'REVIEW' | 'QA' | 'WORKSHOP' | 'PHOTOWALK' | string;
  content: string;
  tags?: string[];
  status: 'PENDING_MODERATION' | 'PUBLISHED' | 'REJECTED' | string;
  kbApproved?: boolean;
  registrationCount?: number;
  createdAt: string;
}

export interface LabReview {
  id: string;
  targetType: 'LAB' | 'SERVICE' | 'SELLER' | string;
  targetId: string;
  orderId?: string | null;
  reviewerId: string;
  rating: number;
  comment?: string | null;
  reply?: string | null;
  reportCount?: number;
  status?: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  eventType: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface DisputeRecord {
  id: string;
  orderId?: string | null;
  listingId?: string | null;
  reporterId: string;
  reason: string;
  status: 'OPEN' | 'RESOLVED' | string;
  resolution?: string | null;
  resolvedBy?: string | null;
  createdAt: string;
}

export interface PlatformSummaryReport {
  ordersCount: number;
  openDisputes: number;
  resolvedDisputes: number;
  note?: string;
}

export interface AiAssistantResponse {
  blocked: boolean;
  reason?: string;
  answer: string;
  provider: string;
  modelId?: string;
  degraded?: boolean;
  sources: Array<{
    sourceId: string;
    sourceTitle: string;
    version: number;
    relevanceScore: number;
  }>;
}

export interface AiRecommendationResponse {
  hardConstraints: { filmFormat: string; processType: string };
  eligibleCount: number;
  excludedIncompatibleCount: number;
  results: Array<{
    labId: string;
    name: string;
    city: string;
    supportedFormats: string[];
    supportedProcesses: string[];
    minPriceVnd: number;
    avgTurnaroundHours: number;
    ratingAvg: number;
    reviewCount: number;
    strategy: string;
    score: number;
    evaluationStatus: string;
  }>;
}

export interface AiSemanticSearchResponse {
  embeddingMode: string;
  evaluationStatus: string;
  results: Array<{
    sourceId: string;
    sourceTitle: string;
    category: string;
    snippet: string;
    vectorCosineScore?: number;
    hybridScore: number;
  }>;
}

export interface AiKgGraphResponse {
  persistence: string;
  entities: Array<{
    id: string;
    type: string;
    name: string;
    attributes?: Record<string, unknown>;
    iso?: number;
  }>;
  relations: Array<{
    from: string;
    relation: string;
    to: string;
  }>;
}

export interface AiScanQualityResponse {
  allowed: boolean;
  assetId: string;
  methodology: string;
  heuristicMetrics: {
    meanLuminance: number;
    rmsContrast: number;
    gradientSharpnessProxy: number;
    exposureAssessment: 'UNDEREXPOSED' | 'OVEREXPOSED' | 'BALANCED';
  };
  onnxModelInference: {
    status: string;
    detail: string;
  };
}
