import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../src/i18n';
import { AppProviders, AppRoutes } from '../src/app/App';
import { validateSafeAuthRedirectUrl } from '../src/api/httpClient';

describe('FilmLab V6 Supabase Auth & Safe Redirect Validation', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    window.localStorage.setItem('filmlab_lang', 'en');
    window.localStorage.setItem('filmlab_demo_role', 'NONE');
    await i18n.changeLanguage('en');
  });

  it('allows trusted local/mobile auth callback URIs and rejects open redirects', () => {
    expect(validateSafeAuthRedirectUrl('http://localhost:5173/auth/callback')).toBe(true);
    expect(validateSafeAuthRedirectUrl('filmlab://auth-callback')).toBe(true);
    expect(validateSafeAuthRedirectUrl('https://evil.attacker.example/auth/callback')).toBe(false);
    expect(validateSafeAuthRedirectUrl('javascript:alert(1)')).toBe(false);
  });

  it('toggles between login and registration modes in AuthPage cleanly', async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/login']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>,
    );

    expect(screen.getByRole('heading', { name: /Sign in to FilmLab/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Need a new account\? Register/i }));
    expect(screen.getByRole('heading', { name: /Create photographer account/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
  });
});
