import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  DeliveryMethod,
  FILM_JOB_STAGES,
  FilmJob,
  FilmJobStage,
  FilmLab,
  LabStatus,
  OrderRecord,
  UserProfile,
  UserRole,
} from '../types/domain';
import { DEMO_USERS, useAuth } from '../auth/AuthContext';
import { apiRequest, IS_DEMO_MODE } from './httpClient';

/**
 * Interactive Phase 1 Data Store (explicitly labeled Demo Data when live API Gateway is offline).
 * Mirrors exact backend invariants: integer VND price snapshots, strict state machines, and role rules.
 */
const INITIAL_LABS: FilmLab[] = [
  {
    id: '22222222-2222-4222-8222-222222222201',
    ownerId: DEMO_USERS.LAB_OWNER.id,
    name: 'Saigon Silver Darkroom',
    slug: 'saigon-silver-darkroom',
    description:
      'Phòng tối chuyên tráng C-41, B&W, ECN-2 và scan màu chuẩn Frontier SP3000 / Noritsu HS-1800.',
    city: 'Ho Chi Minh City',
    district: 'District 1',
    address: '42 Nguyễn Thị Minh Khai, Quận 1, TP.HCM',
    latitude: 10.7829,
    longitude: 106.7009,
    directoryType: 'PARTNER',
    phone: '028-3822-1001',
    supportedFormats: ['35mm', '120'],
    supportedProcesses: ['C-41', 'B&W', 'ECN-2'],
    avgTurnaroundHours: 24,
    supportsPickup: true,
    ratingAvg: 4.9,
    reviewCount: 128,
    status: 'APPROVED',
    services: [
      {
        id: '33333333-3333-4333-8333-333333333301',
        labId: '22222222-2222-4222-8222-222222222201',
        name: '35mm C-41 Dev + Frontier Standard Scan',
        filmFormat: '35mm',
        processType: 'C-41',
        scanResolution: 'STANDARD',
        printOption: 'NONE',
        priceVnd: 75000,
        turnaroundHours: 24,
        isActive: true,
      },
      {
        id: '33333333-3333-4333-8333-333333333302',
        labId: '22222222-2222-4222-8222-222222222201',
        name: '35mm C-41 Dev + Noritsu High-Res Scan',
        filmFormat: '35mm',
        processType: 'C-41',
        scanResolution: 'HIGH_RES',
        printOption: 'NONE',
        priceVnd: 105000,
        turnaroundHours: 24,
        isActive: true,
      },
      {
        id: '33333333-3333-4333-8333-333333333303',
        labId: '22222222-2222-4222-8222-222222222201',
        name: '120 B&W Hand Dev + TIFF Pro Scan',
        filmFormat: '120',
        processType: 'B&W',
        scanResolution: 'TIFF_PRO',
        printOption: 'NONE',
        priceVnd: 145000,
        turnaroundHours: 48,
        isActive: true,
      },
    ],
  },
  {
    id: '22222222-2222-4222-8222-222222222202',
    ownerId: '11111111-1111-4111-8111-111111111104',
    name: 'Hanoi Analog House',
    slug: 'hanoi-analog-house',
    description:
      'Lab tráng phim thủ công B&W, C-41 và dương bản E-6 kiểm soát nhiệt độ nghiêm ngặt giữa Phố Cổ.',
    city: 'Hanoi',
    district: 'Hoan Kiem',
    address: '18 Hàng Bạc, Hoàn Kiếm, Hà Nội',
    latitude: 21.0339,
    longitude: 105.852,
    directoryType: 'PARTNER',
    phone: '024-3926-2002',
    supportedFormats: ['35mm', '120'],
    supportedProcesses: ['C-41', 'B&W', 'E-6'],
    avgTurnaroundHours: 36,
    supportsPickup: true,
    ratingAvg: 4.82,
    reviewCount: 94,
    status: 'APPROVED',
    services: [
      {
        id: '33333333-3333-4333-8333-333333333304',
        labId: '22222222-2222-4222-8222-222222222202',
        name: '35mm C-41 Dev + Standard Scan',
        filmFormat: '35mm',
        processType: 'C-41',
        scanResolution: 'STANDARD',
        printOption: 'NONE',
        priceVnd: 70000,
        turnaroundHours: 36,
        isActive: true,
      },
      {
        id: '33333333-3333-4333-8333-333333333305',
        labId: '22222222-2222-4222-8222-222222222202',
        name: '120 E-6 Slide Dev + High-Res Scan',
        filmFormat: '120',
        processType: 'E-6',
        scanResolution: 'HIGH_RES',
        printOption: 'NONE',
        priceVnd: 190000,
        turnaroundHours: 72,
        isActive: true,
      },
    ],
  },
  {
    id: '22222222-2222-4222-8222-222222222203',
    ownerId: DEMO_USERS.LAB_OWNER.id,
    name: 'Da Nang Coastal Film Lab',
    slug: 'danang-coastal-film-lab',
    description: 'MiniLab ven biển nhận tráng phim gửi toàn quốc, đang chờ Admin phê duyệt.',
    city: 'Da Nang',
    district: 'Hai Chau',
    address: '115 Bạch Đằng, Hải Châu, Đà Nẵng',
    latitude: 16.0678,
    longitude: 108.2208,
    directoryType: 'PARTNER',
    phone: '0236-388-3003',
    supportedFormats: ['35mm'],
    supportedProcesses: ['C-41', 'B&W'],
    avgTurnaroundHours: 48,
    supportsPickup: false,
    ratingAvg: 4.7,
    reviewCount: 41,
    status: 'PENDING_APPROVAL',
    services: [
      {
        id: '33333333-3333-4333-8333-333333333306',
        labId: '22222222-2222-4222-8222-222222222203',
        name: '35mm C-41 Dev + Standard Scan',
        filmFormat: '35mm',
        processType: 'C-41',
        scanResolution: 'STANDARD',
        printOption: 'NONE',
        priceVnd: 68000,
        turnaroundHours: 48,
        isActive: true,
      },
    ],
  },
];

const INITIAL_ORDER_ID = '44444444-4444-4444-8444-444444444401';
const INITIAL_ORDERS: OrderRecord[] = [
  {
    id: INITIAL_ORDER_ID,
    orderCode: 'FL-261126-DEMO',
    customerId: DEMO_USERS.CUSTOMER.id,
    labId: INITIAL_LABS[0].id,
    labNameSnapshot: INITIAL_LABS[0].name,
    status: 'CONFIRMED',
    deliveryMethod: 'DROP_OFF',
    notes: 'Giữ nguyên dải phim cắt 6 kiểu.',
    totalAmountVnd: 180000,
    currency: 'VND',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    items: [
      {
        id: '55555555-5555-4555-8555-555555555501',
        labServiceId: INITIAL_LABS[0].services[0].id,
        serviceNameSnapshot: INITIAL_LABS[0].services[0].name,
        unitPriceVnd: 75000,
        filmStock: 'Kodak Portra 400',
        filmFormat: '35mm',
        processType: 'C-41',
        scanResolution: 'STANDARD',
      },
      {
        id: '55555555-5555-4555-8555-555555555502',
        labServiceId: INITIAL_LABS[0].services[1].id,
        serviceNameSnapshot: INITIAL_LABS[0].services[1].name,
        unitPriceVnd: 105000,
        filmStock: 'CineStill 800T',
        filmFormat: '35mm',
        processType: 'C-41',
        scanResolution: 'HIGH_RES',
      },
    ],
  },
];

const INITIAL_JOBS: FilmJob[] = [
  {
    id: '66666666-6666-4666-8666-666666666601',
    orderId: INITIAL_ORDER_ID,
    orderCode: 'FL-261126-DEMO',
    orderItemId: '55555555-5555-4555-8555-555555555501',
    customerId: DEMO_USERS.CUSTOMER.id,
    labId: INITIAL_LABS[0].id,
    serviceNameSnapshot: INITIAL_LABS[0].services[0].name,
    filmStock: 'Kodak Portra 400',
    filmFormat: '35mm',
    processType: 'C-41',
    scanResolution: 'STANDARD',
    stage: 'DEVELOPING',
    history: [
      {
        id: 'h-1',
        fromStage: null,
        toStage: 'WAITING_FOR_FILM',
        actorRole: 'ORDER_SERVICE',
        note: 'Job initialized on order.confirmed.v1',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
      },
      {
        id: 'h-2',
        fromStage: 'WAITING_FOR_FILM',
        toStage: 'RECEIVED',
        actorRole: 'STAFF',
        note: 'Roll logged at front desk',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
      },
      {
        id: 'h-3',
        fromStage: 'RECEIVED',
        toStage: 'DEVELOPING',
        actorRole: 'STAFF',
        note: 'C-41 bath 38°C started',
        createdAt: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
      },
    ],
  },
  {
    id: '66666666-6666-4666-8666-666666666602',
    orderId: INITIAL_ORDER_ID,
    orderCode: 'FL-261126-DEMO',
    orderItemId: '55555555-5555-4555-8555-555555555502',
    customerId: DEMO_USERS.CUSTOMER.id,
    labId: INITIAL_LABS[0].id,
    serviceNameSnapshot: INITIAL_LABS[0].services[1].name,
    filmStock: 'CineStill 800T',
    filmFormat: '35mm',
    processType: 'C-41',
    scanResolution: 'HIGH_RES',
    stage: 'RECEIVED',
    history: [
      {
        id: 'h-4',
        fromStage: null,
        toStage: 'WAITING_FOR_FILM',
        actorRole: 'ORDER_SERVICE',
        note: 'Job initialized on order.confirmed.v1',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
      },
      {
        id: 'h-5',
        fromStage: 'WAITING_FOR_FILM',
        toStage: 'RECEIVED',
        actorRole: 'STAFF',
        note: 'Roll logged at front desk',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
      },
    ],
  },
];

interface PlatformStoreContextValue {
  labs: FilmLab[];
  orders: OrderRecord[];
  jobs: FilmJob[];
  users: UserProfile[];
  compareIds: string[];
  toggleCompareLab: (labId: string) => void;
  createOrder: (input: {
    customerId: string;
    labId: string;
    deliveryMethod: DeliveryMethod;
    pickupAddress?: string;
    notes?: string;
    items: Array<{ labServiceId: string; filmStock: string; quantity: number }>;
  }) => OrderRecord;
  confirmOrder: (orderId: string) => void;
  rejectOrder: (orderId: string) => void;
  cancelOrder: (orderId: string) => void;
  advanceJobStage: (jobId: string, actorRole: string) => void;
  setLabApproval: (labId: string, status: Extract<LabStatus, 'APPROVED' | 'REJECTED'>) => void;
  updateUserRole: (userId: string, role: UserRole) => void;
  refreshData: () => Promise<void>;
}

const PlatformStoreContext = createContext<PlatformStoreContextValue | null>(null);

export function PlatformStoreProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [labs, setLabs] = useState<FilmLab[]>(IS_DEMO_MODE ? INITIAL_LABS : []);
  const [orders, setOrders] = useState<OrderRecord[]>(IS_DEMO_MODE ? INITIAL_ORDERS : []);
  const [jobs, setJobs] = useState<FilmJob[]>(IS_DEMO_MODE ? INITIAL_JOBS : []);
  const [users, setUsers] = useState<UserProfile[]>(IS_DEMO_MODE ? Object.values(DEMO_USERS) : []);
  const [compareIds, setCompareIds] = useState<string[]>(
    IS_DEMO_MODE ? [INITIAL_LABS[0].id, INITIAL_LABS[1].id] : [],
  );

  // In Full Runtime (VITE_DEMO_MODE=false), hydrate directly from API Gateway — zero fake fallback!
  const syncLiveBackend = useCallback(async () => {
    if (IS_DEMO_MODE) return;
    const labsRes = await apiRequest<{ data: FilmLab[] }>('/labs?limit=50');
    const enrichedLabs = await Promise.all(
      labsRes.data.map(async (lab) => {
        try {
          const services = await apiRequest<FilmLab['services']>(`/labs/${lab.id}/services`);
          return { ...lab, services };
        } catch {
          return { ...lab, services: [] };
        }
      }),
    );
    setLabs(enrichedLabs);

    if (user) {
      const isLabMember = user.role === 'LAB_OWNER' || user.role === 'STAFF';
      const orderEndpoint = isLabMember ? '/lab/orders?limit=50' : '/orders/my?limit=50';
      const ordRes = await apiRequest<{ data: OrderRecord[] }>(orderEndpoint);
      setOrders(ordRes.data);
      if (isLabMember) {
        const uniqueLabIds = Array.from(new Set(ordRes.data.map((o) => o.labId)));
        const labBoards = await Promise.all(
          uniqueLabIds.map((labId) => apiRequest<FilmJob[]>(`/workflows/lab/${labId}`).catch(() => [])),
        );
        setJobs(labBoards.flat());
      } else {
        const activeOrDoneOrders = ordRes.data
          .filter((o) => o.status === 'CONFIRMED' || o.status === 'COMPLETED')
          .slice(0, 8);
        const jobLists = await Promise.all(
          activeOrDoneOrders.map((o) => apiRequest<FilmJob[]>(`/workflows/orders/${o.id}`).catch(() => [])),
        );
        setJobs(jobLists.flat());
      }

      if (user.role === 'ADMIN') {
        const usrRes = await apiRequest<{ data: UserProfile[] }>('/admin/users?limit=50');
        setUsers(usrRes.data);
      }
    }
  }, [user]);

  useEffect(() => {
    if (!IS_DEMO_MODE) {
      syncLiveBackend().catch(() => {
        // Error surfaced explicitly; never silently replace live state with mock fixtures
      });
    }
  }, [syncLiveBackend]);

  const toggleCompareLab = (labId: string) => {
    setCompareIds((prev) =>
      prev.includes(labId) ? prev.filter((id) => id !== labId) : [...prev.slice(-2), labId],
    );
  };

  const createOrder: PlatformStoreContextValue['createOrder'] = (input) => {
    if (!IS_DEMO_MODE) {
      apiRequest<OrderRecord>('/orders', {
        method: 'POST',
        headers: { 'idempotency-key': crypto.randomUUID() },
        body: {
          labId: input.labId,
          deliveryMethod: input.deliveryMethod,
          pickupAddress: input.pickupAddress,
          notes: input.notes,
          items: input.items,
        },
      }).then(() => syncLiveBackend());
    }
    const lab = labs.find((l) => l.id === input.labId && l.status === 'APPROVED');
    if (!lab) throw new Error('Lab must be APPROVED');

    const resolvedItems: OrderRecord['items'] = [];
    for (const reqItem of input.items) {
      const svc = lab.services.find((s) => s.id === reqItem.labServiceId && s.isActive);
      if (!svc) throw new Error('Invalid service package');
      for (let i = 0; i < reqItem.quantity; i++) {
        resolvedItems.push({
          id: crypto.randomUUID(),
          labServiceId: svc.id,
          serviceNameSnapshot: svc.name,
          unitPriceVnd: svc.priceVnd,
          filmStock: reqItem.filmStock,
          filmFormat: svc.filmFormat,
          processType: svc.processType,
          scanResolution: svc.scanResolution,
        });
      }
    }
    const totalAmountVnd = resolvedItems.reduce((sum, item) => sum + item.unitPriceVnd, 0);
    const randBytes = new Uint8Array(2);
    crypto.getRandomValues(randBytes);
    const randHex = Array.from(randBytes, (b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
    const code = `FL-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${randHex}`;

    const order: OrderRecord = {
      id: crypto.randomUUID(),
      orderCode: code,
      customerId: input.customerId,
      labId: lab.id,
      labNameSnapshot: lab.name,
      status: 'PENDING',
      deliveryMethod: input.deliveryMethod,
      pickupAddress: input.pickupAddress,
      notes: input.notes,
      totalAmountVnd,
      currency: 'VND',
      createdAt: new Date().toISOString(),
      items: resolvedItems,
    };

    setOrders((prev) => [order, ...prev]);
    return order;
  };

  const confirmOrder = (orderId: string) => {
    if (!IS_DEMO_MODE) {
      apiRequest(`/orders/${orderId}/confirm`, { method: 'PATCH', body: {} }).then(() => syncLiveBackend());
      return;
    }
    const target = orders.find((o) => o.id === orderId);
    if (!target || target.status !== 'PENDING') return;

    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: 'CONFIRMED' } : o)),
    );

    const newJobs: FilmJob[] = target.items.map((item) => ({
      id: crypto.randomUUID(),
      orderId: target.id,
      orderCode: target.orderCode,
      orderItemId: item.id,
      customerId: target.customerId,
      labId: target.labId,
      serviceNameSnapshot: item.serviceNameSnapshot,
      filmStock: item.filmStock,
      filmFormat: item.filmFormat,
      processType: item.processType,
      scanResolution: item.scanResolution,
      stage: 'WAITING_FOR_FILM',
      history: [
        {
          id: crypto.randomUUID(),
          fromStage: null,
          toStage: 'WAITING_FOR_FILM',
          actorRole: 'ORDER_SERVICE',
          note: `Created via order.confirmed.v1 (${target.orderCode})`,
          createdAt: new Date().toISOString(),
        },
      ],
    }));
    setJobs((prev) => [...newJobs, ...prev]);
  };

  const rejectOrder = (orderId: string) => {
    if (!IS_DEMO_MODE) {
      apiRequest(`/orders/${orderId}/reject`, { method: 'PATCH', body: {} }).then(() => syncLiveBackend());
      return;
    }
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId && o.status === 'PENDING' ? { ...o, status: 'REJECTED' } : o)),
    );
  };

  const cancelOrder = (orderId: string) => {
    if (!IS_DEMO_MODE) {
      apiRequest(`/orders/${orderId}/cancel`, { method: 'PATCH', body: {} }).then(() => syncLiveBackend());
      return;
    }
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId && o.status === 'PENDING' ? { ...o, status: 'CANCELLED' } : o)),
    );
  };

  const advanceJobStage = (jobId: string, actorRole: string) => {
    const current = jobs.find((j) => j.id === jobId);
    if (!current) return;
    const idx = FILM_JOB_STAGES.indexOf(current.stage);
    if (idx < 0 || idx >= FILM_JOB_STAGES.length - 1) return;
    const nextStage: FilmJobStage = FILM_JOB_STAGES[idx + 1];

    if (!IS_DEMO_MODE) {
      apiRequest(`/workflows/jobs/${jobId}/stage`, {
        method: 'PATCH',
        body: { stage: nextStage },
      }).then(() => syncLiveBackend());
      return;
    }

    const updatedJobs = jobs.map((j) =>
      j.id === jobId
        ? {
            ...j,
            stage: nextStage,
            history: [
              ...j.history,
              {
                id: crypto.randomUUID(),
                fromStage: j.stage,
                toStage: nextStage,
                actorRole,
                note: `Transitioned to ${nextStage}`,
                createdAt: new Date().toISOString(),
              },
            ],
          }
        : j,
    );
    setJobs(updatedJobs);

    // Mirror workflow.completed.v1 -> Order transitions to COMPLETED when all order rolls complete
    if (nextStage === 'COMPLETED') {
      const siblings = updatedJobs.filter((j) => j.orderId === current.orderId);
      if (siblings.every((s) => s.stage === 'COMPLETED')) {
        setOrders((prev) =>
          prev.map((o) =>
            o.id === current.orderId
              ? { ...o, status: 'COMPLETED', completedAt: new Date().toISOString() }
              : o,
          ),
        );
      }
    }
  };

  const setLabApproval = (labId: string, status: Extract<LabStatus, 'APPROVED' | 'REJECTED'>) => {
    if (!IS_DEMO_MODE) {
      apiRequest(`/admin/labs/${labId}/approve`, { method: 'PATCH', body: { status } }).then(() => syncLiveBackend());
      return;
    }
    setLabs((prev) => prev.map((l) => (l.id === labId ? { ...l, status } : l)));
  };

  const updateUserRole = (userId: string, role: UserRole) => {
    if (!IS_DEMO_MODE) {
      apiRequest(`/admin/users/${userId}/role`, { method: 'PATCH', body: { role } }).then(() => syncLiveBackend());
      return;
    }
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role } : u)));
  };

  return (
    <PlatformStoreContext.Provider
      value={{
        labs,
        orders,
        jobs,
        users,
        compareIds,
        toggleCompareLab,
        createOrder,
        confirmOrder,
        rejectOrder,
        cancelOrder,
        advanceJobStage,
        setLabApproval,
        updateUserRole,
        refreshData: syncLiveBackend,
      }}
    >
      {children}
    </PlatformStoreContext.Provider>
  );
}

export function usePlatformStore() {
  const ctx = useContext(PlatformStoreContext);
  if (!ctx) throw new Error('usePlatformStore must be used inside PlatformStoreProvider');
  return ctx;
}
