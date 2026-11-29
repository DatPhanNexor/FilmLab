import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import viCommon from './locales/vi/common.json';
import viNavigation from './locales/vi/navigation.json';
import viFooter from './locales/vi/footer.json';
import viAbout from './locales/vi/about.json';
import viHelp from './locales/vi/help.json';
import viPrivacy from './locales/vi/privacy.json';
import viTerms from './locales/vi/terms.json';
import viCommunity from './locales/vi/community.json';
import viAuth from './locales/vi/auth.json';
import viLabs from './locales/vi/labs.json';
import viOrders from './locales/vi/orders.json';
import viWorkflow from './locales/vi/workflow.json';
import viAdmin from './locales/vi/admin.json';
import viErrors from './locales/vi/errors.json';
import viAi from './locales/vi/ai.json';
import viArchive from './locales/vi/archive.json';
import viMarketplace from './locales/vi/marketplace.json';
import viWorkspace from './locales/vi/workspace.json';

import enCommon from './locales/en/common.json';
import enNavigation from './locales/en/navigation.json';
import enFooter from './locales/en/footer.json';
import enAbout from './locales/en/about.json';
import enHelp from './locales/en/help.json';
import enPrivacy from './locales/en/privacy.json';
import enTerms from './locales/en/terms.json';
import enCommunity from './locales/en/community.json';
import enAuth from './locales/en/auth.json';
import enLabs from './locales/en/labs.json';
import enOrders from './locales/en/orders.json';
import enWorkflow from './locales/en/workflow.json';
import enAdmin from './locales/en/admin.json';
import enErrors from './locales/en/errors.json';
import enAi from './locales/en/ai.json';
import enArchive from './locales/en/archive.json';
import enMarketplace from './locales/en/marketplace.json';
import enWorkspace from './locales/en/workspace.json';

export const LANGUAGE_STORAGE_KEY = 'filmlab_lang';
export type SupportedLanguage = 'vi' | 'en';

export const resources = {
  vi: {
    common: viCommon,
    navigation: viNavigation,
    footer: viFooter,
    about: viAbout,
    help: viHelp,
    privacy: viPrivacy,
    terms: viTerms,
    community: viCommunity,
    auth: viAuth,
    labs: viLabs,
    orders: viOrders,
    workflow: viWorkflow,
    admin: viAdmin,
    errors: viErrors,
    ai: viAi,
    archive: viArchive,
    marketplace: viMarketplace,
    workspace: viWorkspace,
  },
  en: {
    common: enCommon,
    navigation: enNavigation,
    footer: enFooter,
    about: enAbout,
    help: enHelp,
    privacy: enPrivacy,
    terms: enTerms,
    community: enCommunity,
    auth: enAuth,
    labs: enLabs,
    orders: enOrders,
    workflow: enWorkflow,
    admin: enAdmin,
    errors: enErrors,
    ai: enAi,
    archive: enArchive,
    marketplace: enMarketplace,
    workspace: enWorkspace,
  },
} as const;

export function getInitialLanguage(): SupportedLanguage {
  if (typeof window !== 'undefined') {
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved === 'vi' || saved === 'en') return saved;
  }
  return 'vi';
}

const initialLanguage = getInitialLanguage();

if (typeof document !== 'undefined') {
  document.documentElement.setAttribute('lang', initialLanguage);
}

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources,
    lng: initialLanguage,
    fallbackLng: 'vi',
    defaultNS: 'common',
    ns: [
      'common',
      'navigation',
      'footer',
      'about',
      'help',
      'privacy',
      'terms',
      'community',
      'auth',
      'labs',
      'orders',
      'workflow',
      'admin',
      'errors',
      'ai',
      'archive',
      'marketplace',
      'workspace',
    ],
    interpolation: { escapeValue: false },
  });
}

export function changeAppLanguage(lang: SupportedLanguage) {
  i18n.changeLanguage(lang);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  }
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('lang', lang);
  }
}

export default i18n;
