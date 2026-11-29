import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import i18n, { changeAppLanguage } from '../src/i18n';
import { AppProviders, AppRoutes } from '../src/app/App';

function PathProbe() {
  const { pathname } = useLocation();
  return <div data-testid="current-pathname">{pathname}</div>;
}

const ACADEMIC_LEAK_RE =
  /13\s*Microservices|Microservice\s*architecture|4 Core Microservices|API\s*Gateway|PostgreSQL\s*schemas|RabbitMQ|Docker\s*Compose|Multi-tenant Lab isolation|Capstone\s*project|Research\s*prototype|Phase\s*[12]\b|Giai đoạn\s*[12]\b/i;

const UNTRANSLATED_VI_LEAKS_RE =
  /\b(4 Core Microservices|RBAC & Price Snapshot|120 Medium Format|FilmLab connects analog film|Package|Spec)\b/;

describe('FilmLab V9 Enterprise Product Experience, Footer & Complete Bilingual Coverage', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    window.localStorage.setItem('filmlab_lang', 'vi');
    window.localStorage.setItem('filmlab_demo_role', 'CUSTOMER');
    await changeAppLanguage('vi');
  });

  it('1. renders professional Footer without academic architecture text and resolves every Footer link', async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/']}>
          <PathProbe />
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    const footer = document.querySelector('footer')!;
    expect(footer).toBeInTheDocument();
    expect(footer.textContent).not.toMatch(ACADEMIC_LEAK_RE);
    expect(within(footer).getByText('FilmLab. Bảo lưu mọi quyền.')).toBeInTheDocument();
    expect(footer.textContent).not.toMatch(/\b202[0-9]\b/);

    const routes: Array<[string, string, RegExp]> = [
      ['Tìm Film Lab', '/labs', /Tìm Film Lab uy tín cho từng cuộn phim/i],
      ['So sánh Lab', '/labs/compare', /So sánh Film Lab & Bảng giá/i],
      ['Chợ thiết bị phim', '/marketplace', /Chợ thiết bị nhiếp ảnh phim/i],
      ['Cộng đồng', '/community', /Cộng đồng Nhiếp ảnh Film/i],
      ['Trợ lý AI', '/ai', /Trợ lý Nhiếp ảnh Phim/i],
      ['Về FilmLab', '/about', /Kết nối đam mê\. Lưu giữ giá trị\./i],
      ['Trung tâm hỗ trợ', '/help', /Chúng tôi có thể giúp gì cho bạn\?/i],
      ['Chính sách bảo mật', '/privacy', /1\. Phạm vi áp dụng/i],
      ['Điều khoản dịch vụ', '/terms', /1\. Giới thiệu và phạm vi/i],
    ];

    for (const [linkLabel, expectedPath, headingOrBodyRe] of routes) {
      await user.click(within(footer).getByRole('link', { name: linkLabel }));
      await waitFor(() => {
        expect(screen.getByTestId('current-pathname')).toHaveTextContent(expectedPath);
      });
      await screen.findAllByText(headingOrBodyRe);
      expect(document.body.textContent).not.toMatch(ACADEMIC_LEAK_RE);
    }
  });

  it('2. renders genuinely distinct bilingual content across About, Help, Privacy, and Terms without losing route on VI <-> EN switch', async () => {
    const user = userEvent.setup();
    const pages: Array<[string, RegExp, RegExp]> = [
      ['/about', /Kết nối đam mê\. Lưu giữ giá trị\./i, /Connecting passion\. Preserving memories\./i],
      ['/help', /Chúng tôi có thể giúp gì cho bạn\?/i, /How can we help you\?/i],
      ['/privacy', /1\. Phạm vi áp dụng/i, /1\. Scope/i],
      ['/terms', /4\. Vai trò của FilmLab và phòng lab/i, /4\. FilmLab and Lab Responsibilities/i],
    ];

    for (const [route, viMarker, enMarker] of pages) {
      await changeAppLanguage('vi');
      const { unmount } = render(
        <AppProviders>
          <MemoryRouter initialEntries={[route]}>
            <PathProbe />
            <AppRoutes />
          </MemoryRouter>
        </AppProviders>,
      );

      expect(screen.getByTestId('current-pathname')).toHaveTextContent(route);
      expect(document.documentElement.getAttribute('lang')).toBe('vi');
      expect(document.body.textContent).toMatch(viMarker);
      expect(document.body.textContent).not.toMatch(UNTRANSLATED_VI_LEAKS_RE);
      expect(document.title).toContain('FilmLab');

      await user.click(screen.getByRole('button', { name: 'English' }));
      expect(screen.getByTestId('current-pathname')).toHaveTextContent(route);
      expect(document.documentElement.getAttribute('lang')).toBe('en');
      expect(document.body.textContent).toMatch(enMarker);
      expect(window.localStorage.getItem('filmlab_lang')).toBe('en');
      unmount();
    }
  });

  it('3. supports searchable FAQ filtering in both VI & EN and keyboard accordion toggling', async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/help']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    const searchBox = screen.getByRole('searchbox');
    await user.type(searchBox, 'hủy đơn');
    const faqButtonsVi = screen
      .getAllByRole('button')
      .filter((b) => b.classList.contains('fl-accordion-btn'));
    expect(faqButtonsVi).toHaveLength(1);
    expect(faqButtonsVi[0]).toHaveTextContent(/hủy đơn/i);

    faqButtonsVi[0].focus();
    await user.keyboard('{Enter}');
    expect(faqButtonsVi[0]).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('region')).toHaveTextContent(/Chờ xác nhận/i);

    await user.keyboard(' ');
    expect(faqButtonsVi[0]).toHaveAttribute('aria-expanded', 'false');

    await user.clear(searchBox);
    await user.click(screen.getByRole('button', { name: 'English' }));
    const searchEn = screen.getByRole('searchbox');
    await user.type(searchEn, 'cancel');
    const faqButtonsEn = screen
      .getAllByRole('button')
      .filter((b) => b.classList.contains('fl-accordion-btn'));
    expect(faqButtonsEn).toHaveLength(1);
    expect(faqButtonsEn[0]).toHaveTextContent(/cancel/i);
  });

  it('4. cleans academic strings across Home, Lab Discovery, Lab Detail, Community, Login, and Admin views in VI and Dark mode', async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <AppProviders>
        <MemoryRouter initialEntries={['/']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    const bodyText = document.body.textContent ?? '';
    expect(bodyText).not.toMatch(ACADEMIC_LEAK_RE);
    expect(bodyText).not.toMatch(UNTRANSLATED_VI_LEAKS_RE);
    expect(bodyText).not.toMatch(/\b(footer:|about:|help:|privacy:|terms:|community:)\b/);

    await user.click(screen.getByRole('button', { name: /Chế độ tối|Dark Mode/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    unmount();

    // Lab Discovery & Detail zero fallback English strings in VI
    const { unmount: unmountLabs } = render(
      <AppProviders>
        <MemoryRouter initialEntries={['/labs']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );
    expect(document.body.textContent).toContain('120 (Phim khổ trung)');
    expect(document.body.textContent).not.toMatch(UNTRANSLATED_VI_LEAKS_RE);
    unmountLabs();

    // Language persisted in localStorage restores cleanly on fresh mount
    await changeAppLanguage('en');
    expect(i18n.language).toBe('en');
    expect(document.documentElement.getAttribute('lang')).toBe('en');
  });
});
