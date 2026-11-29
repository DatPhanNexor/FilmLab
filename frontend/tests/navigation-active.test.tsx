import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import i18n from '../src/i18n';
import { AppProviders, AppRoutes } from '../src/app/App';
import { resolveActiveNavPath } from '../src/components/shared/Header';

function HistoryControls() {
  const navigate = useNavigate();
  return (
    <div data-testid="history-controls">
      <button type="button" onClick={() => navigate(-1)}>
        history-back
      </button>
      <button type="button" onClick={() => navigate(1)}>
        history-forward
      </button>
    </div>
  );
}

function getDesktopNavLinks() {
  const desktopNav = document.querySelector('header nav[data-nav-scope="desktop"]') as HTMLElement;
  if (!desktopNav) throw new Error('Desktop nav not found');
  return within(desktopNav).getAllByRole('link');
}

function getActiveDesktopLinks() {
  return getDesktopNavLinks().filter(
    (el) =>
      el.getAttribute('aria-current') === 'page' ||
      el.getAttribute('data-active') === 'true' ||
      el.classList.contains('fl-nav-link--active'),
  );
}

describe('Header Active Navigation Underline — 12 Regression Scenarios (V8 + V10)', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    window.localStorage.setItem('filmlab_lang', 'vi');
    window.localStorage.setItem('filmlab_demo_role', 'CUSTOMER');
    await i18n.changeLanguage('vi');
  });

  it('1. initial route /labs activates only Tìm Film Lab', () => {
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/labs']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    const active = getActiveDesktopLinks();
    expect(active).toHaveLength(1);
    expect(active[0]).toHaveAttribute('href', '/labs');
    expect(active[0]).toHaveTextContent('Tìm Film Lab');
  });

  it('2. switching from Film Labs (/labs) to Compare Labs (/labs/compare) keeps /labs active in header and exclusively switches sub-nav tab', async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/labs']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    const subnav = document.querySelector('nav[data-nav-scope="labs-subnav"]') as HTMLElement;
    const compareTab = within(subnav).getByRole('link', { name: /So sánh Lab/i });
    await user.click(compareTab);

    expect(getActiveDesktopLinks().map((e) => e.getAttribute('href'))).toEqual(['/labs']);
    const updatedSubnav = document.querySelector('nav[data-nav-scope="labs-subnav"]') as HTMLElement;
    const activeSubTabs = within(updatedSubnav)
      .getAllByRole('link')
      .filter((el) => el.getAttribute('aria-current') === 'page');
    expect(activeSubTabs).toHaveLength(1);
    expect(activeSubTabs[0]).toHaveAttribute('href', '/labs/compare');
  });

  it('3. switching to an unrelated feature (/login, /about, /customer/orders) removes all primary nav active indicators', async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/labs']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    expect(getActiveDesktopLinks()).toHaveLength(1);
    const loginLink = screen.getAllByRole('link').find((el) => el.getAttribute('href') === '/login')!;
    await user.click(loginLink);
    expect(getActiveDesktopLinks()).toHaveLength(0);
    expect(resolveActiveNavPath('/about')).toBeNull();
    expect(resolveActiveNavPath('/customer/orders')).toBeNull();
  });

  it('4. repeated navigation across all 5 primary nav items never creates duplicate active underlines', async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    const sequence = ['/labs', '/marketplace', '/community', '/ai', '/', '/labs', '/ai'];
    for (const targetHref of sequence) {
      const target = getDesktopNavLinks().find((el) => el.getAttribute('href') === targetHref)!;
      await user.click(target);
      await waitFor(() => {
        const active = getActiveDesktopLinks();
        expect(active).toHaveLength(1);
        expect(active[0]).toHaveAttribute('href', targetHref);
      });
    }
  });

  it('5. browser Back and Forward cleanly restore the exact active navigation item', async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/labs']}>
          <HistoryControls />
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    const nav = document.querySelector('header nav[data-nav-scope="desktop"]') as HTMLElement;
    await user.click(within(nav).getByRole('link', { name: 'Cộng đồng' }));
    expect(getActiveDesktopLinks().map((e) => e.getAttribute('href'))).toEqual(['/community']);

    await user.click(screen.getByRole('button', { name: 'history-back' }));
    expect(getActiveDesktopLinks().map((e) => e.getAttribute('href'))).toEqual(['/labs']);

    await user.click(screen.getByRole('button', { name: 'history-forward' }));
    expect(getActiveDesktopLinks().map((e) => e.getAttribute('href'))).toEqual(['/community']);
  });

  it('6. direct route entry (/ai) activates only Trợ lý AI immediately', () => {
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/ai']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    const active = getActiveDesktopLinks();
    expect(active).toHaveLength(1);
    expect(active[0]).toHaveAttribute('href', '/ai');
  });

  it('7. nested route matching (/labs/:id) activates only parent item (/labs)', () => {
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/labs/22222222-2222-4222-8222-222222222201']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );
    expect(getActiveDesktopLinks().map((e) => e.getAttribute('href'))).toEqual(['/labs']);
  });

  it('8. query strings and hash fragments do not corrupt or duplicate active state', () => {
    expect(resolveActiveNavPath('/labs?city=Hanoi&sortBy=nearest#map')).toBe('/labs');
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/labs?city=Hanoi#map']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );
    const active = getActiveDesktopLinks();
    expect(active).toHaveLength(1);
    expect(active[0]).toHaveAttribute('href', '/labs');
  });

  it('9. switching VI <-> EN preserves exact active navigation item', async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/marketplace']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    expect(getActiveDesktopLinks().map((e) => e.getAttribute('href'))).toEqual(['/marketplace']);
    await user.click(screen.getByRole('button', { name: 'English' }));
    const activeEn = getActiveDesktopLinks();
    expect(activeEn).toHaveLength(1);
    expect(activeEn[0]).toHaveAttribute('href', '/marketplace');
    expect(activeEn[0]).toHaveTextContent('Marketplace');
  });

  it('10. switching Light / Dark / System theme preserves active navigation state', async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/community']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    await user.click(screen.getByRole('button', { name: /Chế độ tối|Dark Mode/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(getActiveDesktopLinks().map((e) => e.getAttribute('href'))).toEqual(['/community']);

    await user.click(screen.getByRole('button', { name: /Chế độ sáng|Light Mode/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(getActiveDesktopLinks().map((e) => e.getAttribute('href'))).toEqual(['/community']);
  });

  it('11. keyboard focus on inactive links never sets active state or aria-current', async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/community']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    const nav = document.querySelector('header nav[data-nav-scope="desktop"]') as HTMLElement;
    const discover = within(nav).getByRole('link', { name: 'Tìm Film Lab' });
    await user.tab();
    discover.focus();
    expect(document.activeElement).toBe(discover);
    expect(discover).not.toHaveAttribute('aria-current');
    expect(discover).toHaveAttribute('data-active', 'false');
    expect(getActiveDesktopLinks().map((e) => e.getAttribute('href'))).toEqual(['/community']);
  });

  it('12. responsive mobile drawer highlights only the exclusive active route', async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/ai']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    await user.click(screen.getByRole('button', { name: /Mở menu điều hướng|Toggle navigation menu/i }));
    const mobileNav = document.querySelector('header nav[data-nav-scope="mobile"]') as HTMLElement;
    const activeMobile = within(mobileNav)
      .getAllByRole('link')
      .filter((el) => el.getAttribute('aria-current') === 'page');
    expect(activeMobile).toHaveLength(1);
    expect(activeMobile[0]).toHaveAttribute('href', '/ai');
    expect(activeMobile[0]).toHaveClass('fl-mobile-nav-link--active');
  });
});
