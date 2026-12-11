import React, { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ThemeProvider } from '../theme/ThemeContext';
import { AuthProvider } from '../auth/AuthContext';
import { PlatformStoreProvider } from '../api/PlatformStoreContext';
import { MainLayout } from '../layouts/MainLayout';
import { isWebGL2Available } from '../components/spatial/WebGLCapabilityGuard';
import { HomePage } from '../pages/HomePage';
import { LabDiscoveryPage } from '../features/labs/LabDiscoveryPage';
import { LabComparePage } from '../features/labs/LabComparePage';
import { LabDetailPage } from '../features/labs/LabDetailPage';
import { CreateOrderPage } from '../features/orders/CreateOrderPage';
import { CustomerOrdersPage } from '../features/orders/CustomerOrdersPage';
import { AuthPage } from '../pages/AuthPage';
import { StaticInfoPage } from '../pages/StaticInfoPage';
import { CommunityPage } from '../features/community/CommunityPage';

const AmbientDarkroom3D = lazy(() => import('../components/spatial/AmbientDarkroom3D'));

const AiWorkspacePage = lazy(() => import('../features/ai/AiWorkspacePage'));
const DigitalArchivePage = lazy(() => import('../features/media/DigitalArchivePage'));
const PaymentsPage = lazy(() => import('../features/payments/PaymentsPage'));
const DeliveryPage = lazy(() => import('../features/logistics/DeliveryPage'));
const NotificationsPage = lazy(() => import('../features/notifications/NotificationsPage'));
const ProfileSettingsPage = lazy(() => import('../features/profile/ProfileSettingsPage'));
const MarketplacePage = lazy(() => import('../features/marketplace/MarketplacePage'));
const LabPortalPage = lazy(() => import('../features/workflow/LabPortalPage'));
const ExpertPortalPage = lazy(() => import('../features/expert/ExpertPortalPage'));
const DeliveryPartnerPortalPage = lazy(() => import('../features/logistics/DeliveryPartnerPortalPage'));
const AdminPortalPage = lazy(() => import('../features/administration/AdminPortalPage'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
  },
});

function RouteFallback() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '1rem 0' }}>
      <div className="fl-skeleton" style={{ height: '28px', width: '240px' }} />
      <div className="fl-skeleton" style={{ height: '140px', width: '100%' }} />
    </div>
  );
}

export function AppRoutes() {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return undefined;
    if (/jsdom/i.test(navigator.userAgent)) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;

    gsap.registerPlugin(ScrollTrigger);
    const lenis = new Lenis({
      lerp: 0.1,
      smoothWheel: true,
    });

    lenis.on('scroll', ScrollTrigger.update);
    const onTick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(onTick);
      lenis.destroy();
    };
  }, []);

  const canRenderAmbient3D =
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    !/jsdom/i.test(navigator.userAgent) &&
    !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches &&
    isWebGL2Available();

  return (
    <div className="fl-app-shell">
      {canRenderAmbient3D && (
        <Suspense fallback={null}>
          <AmbientDarkroom3D />
        </Suspense>
      )}
      <MainLayout>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/labs" element={<LabDiscoveryPage />} />
          <Route path="/labs/compare" element={<LabComparePage />} />
          <Route path="/labs/:id" element={<LabDetailPage />} />
          <Route path="/marketplace" element={<MarketplacePage />} />
          <Route path="/community" element={<CommunityPage />} />
          <Route path="/ai" element={<AiWorkspacePage />} />

          {/* Customer Workspace */}
          <Route path="/customer/orders" element={<CustomerOrdersPage />} />
          <Route path="/customer/orders/new" element={<CreateOrderPage />} />
          <Route path="/customer/archive" element={<DigitalArchivePage />} />
          <Route path="/customer/payments" element={<PaymentsPage />} />
          <Route path="/customer/delivery" element={<DeliveryPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/profile" element={<ProfileSettingsPage />} />

          {/* Role Workspaces (Strictly Guarded) */}
          <Route path="/lab-portal" element={<LabPortalPage />} />
          <Route path="/expert" element={<ExpertPortalPage />} />
          <Route path="/delivery" element={<DeliveryPartnerPortalPage />} />
          <Route path="/admin" element={<AdminPortalPage />} />

          {/* Auth & Public Info */}
          <Route path="/login" element={<AuthPage />} />
          <Route path="/register" element={<AuthPage />} />
          <Route path="/auth/callback" element={<AuthPage />} />
          <Route path="/about" element={<StaticInfoPage section="about" />} />
          <Route path="/help" element={<StaticInfoPage section="help" />} />
          <Route path="/privacy" element={<StaticInfoPage section="privacy" />} />
          <Route path="/terms" element={<StaticInfoPage section="terms" />} />
          <Route path="/phase-2/*" element={<Navigate to="/community" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      </MainLayout>
    </div>
  );
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <PlatformStoreProvider>{children}</PlatformStoreProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export function App() {
  return (
    <AppProviders>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProviders>
  );
}

export default App;
