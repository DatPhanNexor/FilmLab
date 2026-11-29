import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import '../src/i18n';
import { AppProviders, AppRoutes } from '../src/app/App';
import { THEME_STORAGE_KEY } from '../src/theme';

describe('FilmLab Web UI — VI|EN Switching, 3-Mode Theme & RBAC Guard', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem('filmlab_lang', 'vi');
    window.localStorage.setItem('filmlab_demo_role', 'CUSTOMER');
  });

  it('switches VI <-> EN immediately without losing form input in Create Order', async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/customer/orders/new']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    const notesInput = screen.getByLabelText(/Ghi chú kỹ thuật/i) as HTMLTextAreaElement;
    await user.type(notesInput, 'Push +2 stops in Rodinal');
    expect(notesInput.value).toBe('Push +2 stops in Rodinal');

    // Click EN in header language switcher
    await user.click(screen.getByRole('button', { name: 'English' }));

    // Heading switched to English while preserving the exact typed form input
    expect(screen.getByText(/Create new film developing & scanning order/i)).toBeInTheDocument();
    expect(notesInput.value).toBe('Push +2 stops in Rodinal');
    expect(window.localStorage.getItem('filmlab_lang')).toBe('en');
  });

  it('toggles Light / Dark / System theme and persists preference to localStorage', async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    const darkBtn = screen.getByRole('button', { name: /Chế độ tối|Dark Mode/i });
    await user.click(darkBtn);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    const lightBtn = screen.getByRole('button', { name: /Chế độ sáng|Light Mode/i });
    await user.click(lightBtn);
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');

    const sysBtn = screen.getByRole('button', { name: /Theo hệ thống|System Mode/i });
    await user.click(sysBtn);
    expect(document.documentElement.getAttribute('data-theme-pref')).toBe('system');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('system');
  });

  it('shows permission denied when CUSTOMER accesses Admin Portal', async () => {
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/admin']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    expect(await screen.findByText(/Không đủ quyền truy cập|Permission denied/i)).toBeInTheDocument();
  });
});
