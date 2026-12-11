import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../src/i18n';
import { AppProviders, AppRoutes } from '../src/app/App';

describe('Phase 5 — Final Consistency, Customer Secondary Workspaces & End-to-End Parity', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    window.localStorage.setItem('filmlab_lang', 'vi');
    window.localStorage.setItem('filmlab_demo_role', 'CUSTOMER');
    await i18n.changeLanguage('vi');
  });

  it('5A: renders ProfileSettingsPage with accessible inputs, theme switching, and language parity', async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/profile']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    const nameInput = await screen.findByLabelText(/Họ và tên/i, {}, { timeout: 4000 });
    expect(nameInput).toHaveAttribute('id', 'prof-name');
    expect(nameInput).toHaveAttribute('name', 'fullName');
    expect(document.querySelector('#prof-phone')).toHaveAttribute('name', 'phone');
    expect(document.querySelector('#prof-city')).toHaveAttribute('name', 'city');

    const mainEl = document.querySelector('#main-content') as HTMLElement;
    await user.click(within(mainEl).getByRole('button', { name: /Chế độ tối/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('5B: renders PaymentsPage & DeliveryPage inside SpatialCard and DataTableSurface with Sandbox disclosures', async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <AppProviders>
        <MemoryRouter initialEntries={['/customer/payments']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    expect(await screen.findByText(/Chế độ thanh toán mô phỏng/i, {}, { timeout: 4000 })).toBeInTheDocument();
    expect(document.querySelector('#pay-order')).toHaveAttribute('name', 'orderId');
    await user.click(screen.getByRole('button', { name: /Khởi tạo thanh toán Sandbox/i }));
    expect(await screen.findByRole('region', { name: /Lịch sử thanh toán/i })).toBeInTheDocument();
    unmount();

    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/customer/delivery']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );
    expect(await screen.findByText(/Chế độ vận chuyển mô phỏng/i, {}, { timeout: 4000 })).toBeInTheDocument();
    expect(document.querySelector('#ship-order')).toHaveAttribute('name', 'orderId');
    expect(document.querySelector('#ship-pickup')).toHaveAttribute('name', 'pickupAddress');
    expect(document.querySelector('#ship-dest')).toHaveAttribute('name', 'deliveryAddress');
  });

  it('5C: renders NotificationsPage SpatialCards and supports mark-all-read cleanly', async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/notifications']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    expect(await screen.findByText(/Order Confirmed/i, {}, { timeout: 4000 })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Đánh dấu tất cả đã đọc/i }));
    expect(screen.getByText(/0 chưa đọc/i)).toBeInTheDocument();
  });

  it('5D: renders Help Center FAQ search input with explicit id and name attributes', async () => {
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/help']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    const searchBox = await screen.findByRole('searchbox', {}, { timeout: 4000 });
    expect(searchBox).toHaveAttribute('id', 'help-faq-search');
    expect(searchBox).toHaveAttribute('name', 'faqSearch');
  });
});
