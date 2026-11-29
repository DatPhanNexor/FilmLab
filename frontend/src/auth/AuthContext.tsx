import React, { createContext, useContext, useEffect, useState } from 'react';
import i18n from '../i18n';
import type { UserProfile, UserRole } from '../types/domain';
import {
  apiRequest,
  getStoredAccessToken,
  IS_DEMO_MODE,
  IS_SUPABASE_CONFIGURED,
  setStoredAccessToken,
  supabaseAuthRequest,
  validateSafeAuthRedirectUrl,
} from '../api/httpClient';

export const DEMO_USERS: Record<UserRole, UserProfile> = {
  CUSTOMER: {
    id: '11111111-1111-4111-8111-111111111105',
    email: 'customer@filmlab.demo',
    fullName: 'Nguyễn Minh Anh',
    city: 'Ho Chi Minh City',
    phone: '0909-123-456',
    role: 'CUSTOMER',
    locale: 'vi',
    themePref: 'system',
  },
  LAB_OWNER: {
    id: '11111111-1111-4111-8111-111111111102',
    email: 'owner.saigon@filmlab.demo',
    fullName: 'Lê Hoàng Nam',
    city: 'Ho Chi Minh City',
    phone: '028-3822-1001',
    role: 'LAB_OWNER',
    locale: 'vi',
    themePref: 'system',
  },
  STAFF: {
    id: '11111111-1111-4111-8111-111111111103',
    email: 'staff.saigon@filmlab.demo',
    fullName: 'Phạm Thu Hà',
    city: 'Ho Chi Minh City',
    role: 'STAFF',
    locale: 'vi',
    themePref: 'system',
  },
  EXPERT: {
    id: '11111111-1111-4111-8111-111111111106',
    email: 'expert@filmlab.demo',
    fullName: 'Trần Quang Huy',
    city: 'Hanoi',
    role: 'EXPERT',
    locale: 'vi',
    themePref: 'system',
  },
  DELIVERY_PARTNER: {
    id: '11111111-1111-4111-8111-111111111107',
    email: 'delivery@filmlab.demo',
    fullName: 'Đỗ Văn Tuấn',
    city: 'Ho Chi Minh City',
    role: 'DELIVERY_PARTNER',
    locale: 'vi',
    themePref: 'system',
  },
  ADMIN: {
    id: '11111111-1111-4111-8111-111111111101',
    email: 'admin@filmlab.demo',
    fullName: 'FilmLab Admin',
    city: 'Ho Chi Minh City',
    role: 'ADMIN',
    locale: 'vi',
    themePref: 'system',
  },
};

interface AuthContextValue {
  user: UserProfile | null;
  isDemoMode: boolean;
  isSupabaseConfigured: boolean;
  authLoading: boolean;
  authError: string | null;
  signInDemoRole: (role: UserRole) => Promise<void>;
  signInWithEmail: (email: string) => Promise<void>;
  signInWithPassword: (email: string, password: string) => Promise<UserProfile>;
  signUpWithPassword: (
    email: string,
    password: string,
    fullName?: string,
  ) => Promise<{ profile?: UserProfile; emailConfirmationRequired: boolean }>;
  completeAuthCallback: (rawUrlFragmentOrQuery: string) => Promise<UserProfile | null>;
  updateCurrentUserProfile: (patch: Partial<Pick<UserProfile, 'fullName' | 'phone' | 'city' | 'locale' | 'themePref'>>) => Promise<UserProfile>;
  signOut: () => void;
  hasRole: (...roles: UserRole[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const AUTH_STORAGE_KEY = 'filmlab_demo_role';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [user, setUser] = useState<UserProfile | null>(() => {
    if (typeof window === 'undefined') return IS_DEMO_MODE ? DEMO_USERS.CUSTOMER : null;
    const saved = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (saved === 'NONE') return null;
    if (saved && saved in DEMO_USERS) {
      return DEMO_USERS[saved as keyof typeof DEMO_USERS];
    }
    return IS_DEMO_MODE ? DEMO_USERS.CUSTOMER : null;
  });

  useEffect(() => {
    if (IS_DEMO_MODE) return;
    const token = getStoredAccessToken();
    if (!token) return;
    let active = true;
    setAuthLoading(true);
    apiRequest<UserProfile>('/profiles/me')
      .then((profile) => {
        if (active) setUser(profile);
      })
      .catch(() => {
        if (active) {
          setStoredAccessToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const hydrateVerifiedProfile = async (accessToken: string): Promise<UserProfile> => {
    setStoredAccessToken(accessToken);
    try {
      const profile = await apiRequest<UserProfile>('/profiles/me');
      setUser(profile);
      if (typeof window !== 'undefined') window.localStorage.removeItem(AUTH_STORAGE_KEY);
      return profile;
    } catch (err) {
      setStoredAccessToken(null);
      throw err;
    }
  };

  const signInWithEmail = async (email: string) => {
    setAuthError(null);
    if (IS_DEMO_MODE) {
      const match = Object.values(DEMO_USERS).find((u) => u.email.toLowerCase() === email.toLowerCase());
      setUser(match ?? DEMO_USERS.CUSTOMER);
      return;
    }
    const res = await apiRequest<{ accessToken: string; user: UserProfile }>('/auth/dev-token', {
      method: 'POST',
      body: { email },
    });
    setStoredAccessToken(res.accessToken);
    setUser(res.user);
  };

  const signInWithPassword = async (email: string, password: string): Promise<UserProfile> => {
    setAuthError(null);
    if (!IS_DEMO_MODE && !IS_SUPABASE_CONFIGURED) {
      const msg = i18n.t('auth:authUnavailable');
      setAuthError(msg);
      throw new Error(msg);
    }
    setAuthLoading(true);
    try {
      if (IS_DEMO_MODE) {
        const match =
          Object.values(DEMO_USERS).find((u) => u.email.toLowerCase() === email.toLowerCase()) ??
          DEMO_USERS.CUSTOMER;
        setUser(match);
        return match;
      }
      const tokenPayload = await supabaseAuthRequest<{ access_token?: string }>(
        '/token?grant_type=password',
        { method: 'POST', body: { email: email.trim(), password } },
      );
      if (!tokenPayload.access_token) {
        throw new Error(i18n.t('auth:authFailed'));
      }
      return await hydrateVerifiedProfile(tokenPayload.access_token);
    } catch {
      const message = i18n.t('auth:authFailed');
      setAuthError(message);
      throw new Error(message);
    } finally {
      setAuthLoading(false);
    }
  };

  const signUpWithPassword = async (
    email: string,
    password: string,
    fullName?: string,
  ): Promise<{ profile?: UserProfile; emailConfirmationRequired: boolean }> => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      if (IS_DEMO_MODE) {
        const created: UserProfile = {
          ...DEMO_USERS.CUSTOMER,
          email: email.trim(),
          fullName: fullName?.trim() || DEMO_USERS.CUSTOMER.fullName,
          role: 'CUSTOMER',
        };
        setUser(created);
        return { profile: created, emailConfirmationRequired: false };
      }
      const redirectTo =
        typeof window !== 'undefined'
          ? `${window.location.origin}/auth/callback`
          : 'http://localhost:5173/auth/callback';
      if (!validateSafeAuthRedirectUrl(redirectTo)) {
        throw new Error('Invalid authentication callback URL');
      }
      const signupPayload = await supabaseAuthRequest<{
        access_token?: string;
        session?: { access_token?: string } | null;
      }>('/signup', {
        method: 'POST',
        body: {
          email: email.trim(),
          password,
          data: { full_name: fullName?.trim() || email.split('@')[0] },
          options: { emailRedirectTo: redirectTo },
        },
      });
      const accessToken = signupPayload.access_token ?? signupPayload.session?.access_token;
      if (accessToken) {
        const profile = await hydrateVerifiedProfile(accessToken);
        return { profile, emailConfirmationRequired: false };
      }
      return { emailConfirmationRequired: true };
    } catch {
      const message = i18n.t('auth:registrationFailed');
      setAuthError(message);
      throw new Error(message);
    } finally {
      setAuthLoading(false);
    }
  };

  const completeAuthCallback = async (rawUrlFragmentOrQuery: string): Promise<UserProfile | null> => {
    setAuthError(null);
    const cleaned = rawUrlFragmentOrQuery.replace(/^[#?]/, '');
    const params = new URLSearchParams(cleaned);
    const errDesc = params.get('error_description') || params.get('error');
    if (errDesc) {
      setAuthError(errDesc);
      return null;
    }
    const accessToken = params.get('access_token');
    if (!accessToken) {
      return user;
    }
    setAuthLoading(true);
    try {
      return await hydrateVerifiedProfile(accessToken);
    } catch {
      setAuthError(i18n.t('auth:callbackFailed'));
      return null;
    } finally {
      setAuthLoading(false);
    }
  };

  const signInDemoRole = async (role: UserRole) => {
    setAuthError(null);
    if (!IS_DEMO_MODE) {
      try {
        await signInWithEmail(DEMO_USERS[role].email);
        if (typeof window !== 'undefined') window.localStorage.setItem(AUTH_STORAGE_KEY, role);
        return;
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Backend authentication failed');
        throw err;
      }
    }
    setUser(DEMO_USERS[role]);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(AUTH_STORAGE_KEY, role);
    }
  };

  const updateCurrentUserProfile: AuthContextValue['updateCurrentUserProfile'] = async (patch) => {
    if (!user) throw new Error('Authentication required');
    if (IS_DEMO_MODE) {
      const next: UserProfile = { ...user, ...patch };
      setUser(next);
      return next;
    }
    const updated = await apiRequest<UserProfile>('/profiles/me', {
      method: 'PUT',
      body: patch,
    });
    setUser(updated);
    return updated;
  };

  const signOut = () => {
    const token = getStoredAccessToken();
    if (!IS_DEMO_MODE && IS_SUPABASE_CONFIGURED && token) {
      supabaseAuthRequest('/logout', { method: 'POST', accessToken: token }).catch(() => undefined);
    }
    setUser(null);
    setStoredAccessToken(null);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(AUTH_STORAGE_KEY, 'NONE');
    }
  };

  const hasRole = (...roles: UserRole[]) => Boolean(user && roles.includes(user.role));

  return (
    <AuthContext.Provider
      value={{
        user,
        isDemoMode: IS_DEMO_MODE,
        isSupabaseConfigured: IS_SUPABASE_CONFIGURED,
        authLoading,
        authError,
        signInDemoRole,
        signInWithEmail,
        signInWithPassword,
        signUpWithPassword,
        completeAuthCallback,
        updateCurrentUserProfile,
        signOut,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
