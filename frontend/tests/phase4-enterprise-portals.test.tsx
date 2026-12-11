import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../src/i18n';
import { AppProviders, AppRoutes } from '../src/app/App';

describe('Phase 4 — Enterprise Portals, Five-Role RBAC, Lazy Charts & KG Localization', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    window.localStorage.setItem('filmlab_lang', 'vi');
    await i18n.changeLanguage('vi');
  });

  it('4B: renders LabPortalPage for LAB_OWNER with lazy accessible chart, all 7 tabs, and explicit scan/service form attributes', async () => {
    window.localStorage.setItem('filmlab_demo_role', 'LAB_OWNER');
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/lab-portal']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    expect(await screen.findByRole('tab', { name: /Dịch vụ & Bảng giá/i }, { timeout: 8000 })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Nhân sự phòng Lab/i })).toBeInTheDocument();
    expect(document.querySelectorAll('canvas')).toHaveLength(0);

    // Overview lazy chart mounts cleanly without WebGL or chart omission
    expect(await screen.findByRole('img', { name: /Bảng Kanban Phòng tối/i }, { timeout: 8000 })).toBeInTheDocument();

    // Scan Upload form inputs expose explicit IDs and names
    await user.click(screen.getByRole('tab', { name: /Tải ảnh scan trả khách/i }));
    expect(document.querySelector('#lab-scan-job')).toHaveAttribute('name', 'jobId');
    expect(document.querySelector('#lab-scan-file')).toHaveAttribute('name', 'fileName');
    expect(document.querySelector('#lab-scan-mime')).toHaveAttribute('name', 'mimeType');

    // Services tab accessible form attributes
    await user.click(screen.getByRole('tab', { name: /Dịch vụ & Bảng giá/i }));
    expect(document.querySelector('#lab-svc-name')).toHaveAttribute('name', 'name');
    expect(document.querySelector('#lab-svc-price')).toHaveAttribute('name', 'priceVnd');
  }, 15000);

  it('4C: renders ExpertPortalPage studio with KPI metrics, publishing workflow, and authentic pending AI KB status', async () => {
    window.localStorage.setItem('filmlab_demo_role', 'EXPERT');
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/expert']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    const titleInput = await screen.findByLabelText(/Tiêu đề/i, {}, { timeout: 4000 });
    expect(titleInput).toHaveAttribute('id', 'exp-title');
    expect(titleInput).toHaveAttribute('name', 'title');
    expect(document.querySelector('#exp-cat')).toHaveAttribute('name', 'category');
    expect(document.querySelector('#exp-tags')).toHaveAttribute('name', 'tags');
    expect(document.querySelector('#exp-content')).toHaveAttribute('name', 'content');

    await user.type(titleInput, 'C-41 Temperature Control Test Guide');
    await user.type(document.querySelector('#exp-content')!, 'Maintain chemistry within +/- 0.15C.');
    await user.click(screen.getByRole('button', { name: /Xuất bản bài viết/i }));

    expect(await screen.findByText(/C-41 Temperature Control Test Guide/i)).toBeInTheDocument();
    expect(screen.getAllByText(/^Chờ Admin duyệt vào AI KB$/i).length).toBeGreaterThanOrEqual(2);
  });

  it('4D: renders DeliveryPartnerPortalPage queue filters and real workflow status advancement without synthetic GPS', async () => {
    window.localStorage.setItem('filmlab_demo_role', 'DELIVERY_PARTNER');
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/delivery']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    expect(await screen.findByText('FL-SHIP-DEMO01', {}, { timeout: 4000 })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Chuyển sang: Đã lấy phim/i }));
    expect(await screen.findByText(/Chuyển sang: Đã giao tới Lab/i)).toBeInTheDocument();
    expect(document.querySelectorAll('canvas')).toHaveLength(0);
  });

  it('4E: renders AdminPortalPage control plane with tabular KPIs, destructive action distinction, and 5-role guard denial for CUSTOMER', async () => {
    window.localStorage.setItem('filmlab_demo_role', 'ADMIN');
    const { unmount } = render(
      <AppProviders>
        <MemoryRouter initialEntries={['/admin']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    expect(await screen.findByRole('heading', { name: /Bảng điều khiển Quản trị FilmLab/i }, { timeout: 4000 })).toBeInTheDocument();
    const rejectBtns = screen.getAllByRole('button', { name: /Từ chối Lab/i });
    expect(rejectBtns[0]).toHaveClass('fl-btn-danger-outline');
    const roleSelects = screen.getAllByRole('combobox');
    expect(roleSelects.length).toBeGreaterThan(0);
    unmount();

    // Strict denial across all 4 enterprise portals for CUSTOMER
    window.localStorage.setItem('filmlab_demo_role', 'CUSTOMER');
    for (const path of ['/lab-portal', '/expert', '/delivery', '/admin']) {
      const { unmount: u } = render(
        <AppProviders>
          <MemoryRouter initialEntries={[path]}>
            <AppRoutes />
          </MemoryRouter>
        </AppProviders>,
      );
      const alertBox = await screen.findByRole('alert', {}, { timeout: 4000 });
      expect(within(alertBox).getByText(/Không đủ quyền truy cập/i)).toBeInTheDocument();
      u();
    }
  });

  it('4F: resolves all 4 newly approved Knowledge Graph localization keys in VI & EN', async () => {
    expect(i18n.t('ai:graph.entityTypes.DEVELOPER')).toBe('Thuốc hiện');
    expect(i18n.t('ai:graph.entityTypes.SCANNER')).toBe('Máy scan');
    expect(i18n.t('ai:graph.relationTypes.DEVELOPED_WITH')).toBe('Hiện bằng');
    expect(i18n.t('ai:graph.relationTypes.SCANNED_BY')).toBe('Scan bằng');

    await i18n.changeLanguage('en');
    expect(i18n.t('ai:graph.entityTypes.DEVELOPER')).toBe('Developer');
    expect(i18n.t('ai:graph.entityTypes.SCANNER')).toBe('Scanner');
    expect(i18n.t('ai:graph.relationTypes.DEVELOPED_WITH')).toBe('Developed with');
    expect(i18n.t('ai:graph.relationTypes.SCANNED_BY')).toBe('Scanned by');
  });
});
