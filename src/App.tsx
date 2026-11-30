/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { CardDetailModal } from './components/CardDetailModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PageBlockRenderer } from './components/PageBlockRenderer';
import { PublicFooter } from './components/PublicFooter';
import { PublicHeader } from './components/PublicHeader';
import { LoaderPalette, SiteLoadingScreen } from './components/SiteLoadingScreen';
import { AdminDashboard } from './components/admin/AdminDashboard';
import {
  DEFAULT_MENUS,
  DEFAULT_PAGES,
  DEFAULT_SITE_SETTINGS,
} from './data/defaultAlemDoRecreio';
import { CmsAuthUser, subscribeAuthState } from './services/authService';
import {
  checkIsRegisteredAdmin,
  subscribePublicMenus,
  subscribePublicPages,
  subscribePublicSettings,
} from './services/cmsService';
import { isSupabaseConfigured } from './supabase';
import {
  BLUEPRINT_LIMITS,
  CmsPage,
  MenuItem,
  PageBlockSubItem,
  SiteSettings,
} from './types/cms';

const PALETTE_CACHE_KEY = 'cms_palette_cache_v1';

function readCachedPalette(): LoaderPalette | null {
  try {
    const raw = window.localStorage.getItem(PALETTE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LoaderPalette>;
    const valid = (v: unknown): v is string =>
      typeof v === 'string' && BLUEPRINT_LIMITS.hexColorPattern.test(v.trim());
    if (
      valid(parsed.primaryColor) &&
      valid(parsed.secondaryColor) &&
      valid(parsed.accentColor) &&
      valid(parsed.tealColor) &&
      valid(parsed.creamColor)
    ) {
      return {
        primaryColor: parsed.primaryColor.trim(),
        secondaryColor: parsed.secondaryColor.trim(),
        accentColor: parsed.accentColor.trim(),
        tealColor: parsed.tealColor.trim(),
        creamColor: parsed.creamColor.trim(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeCachedPalette(settings: SiteSettings): void {
  try {
    const payload: LoaderPalette = {
      primaryColor: settings.primaryColor,
      secondaryColor: settings.secondaryColor,
      accentColor: settings.accentColor,
      tealColor: settings.tealColor,
      creamColor: settings.creamColor,
    };
    window.localStorage.setItem(PALETTE_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

function getInitialRoute(): { mode: 'public' | 'admin'; slug: string } {
  const path = window.location.pathname.replace(/^\/+|\/+$/g, '');
  if (path === 'admin') {
    return { mode: 'admin', slug: 'home' };
  }
  return { mode: 'public', slug: path || 'home' };
}

function AppContent() {
  const initialRoute = useMemo(() => getInitialRoute(), []);
  const [viewMode, setViewMode] = useState<'public' | 'admin'>(initialRoute.mode);
  const [activeSlug, setActiveSlug] = useState<string>(initialRoute.slug);

  const [user, setUser] = useState<CmsAuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState(false);

  const [cachedPalette, setCachedPalette] = useState<LoaderPalette | null>(() =>
    readCachedPalette()
  );
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [settingsReady, setSettingsReady] = useState(false);

  const [dbMenus, setDbMenus] = useState<MenuItem[]>([]);
  const [hasDbMenus, setHasDbMenus] = useState(false);
  const [menusReady, setMenusReady] = useState(false);

  const [dbPages, setDbPages] = useState<CmsPage[]>([]);
  const [hasDbPages, setHasDbPages] = useState(false);
  const [pagesReady, setPagesReady] = useState(false);

  const [selectedCard, setSelectedCard] = useState<PageBlockSubItem | null>(null);

  useEffect(() => {
    const onPopState = () => {
      const next = getInitialRoute();
      setViewMode(next.mode);
      setActiveSlug(next.slug);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeAuthState(async (currentUser) => {
      setUser(currentUser);
      if (currentUser && currentUser.emailVerified) {
        try {
          const registered = await checkIsRegisteredAdmin(currentUser.uid, currentUser.email);
          setIsAuthorizedAdmin(registered);
        } catch {
          setIsAuthorizedAdmin(false);
        }
      } else {
        setIsAuthorizedAdmin(false);
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const unsubSettings = subscribePublicSettings(
      (data, existsInDb) => {
        setSettings(data);
        setSettingsReady(true);
        if (existsInDb) {
          writeCachedPalette(data);
          setCachedPalette({
            primaryColor: data.primaryColor,
            secondaryColor: data.secondaryColor,
            accentColor: data.accentColor,
            tealColor: data.tealColor,
            creamColor: data.creamColor,
          });
        }
      },
      () => setSettingsReady(true)
    );
    const unsubMenus = subscribePublicMenus(
      (items, hasDb) => {
        setDbMenus(items);
        setHasDbMenus(hasDb);
        setMenusReady(true);
      },
      () => setMenusReady(true)
    );
    const unsubPages = subscribePublicPages(
      (items, hasDb) => {
        setDbPages(items);
        setHasDbPages(hasDb);
        setPagesReady(true);
      },
      () => setPagesReady(true)
    );

    const safetyTimeout = window.setTimeout(() => {
      setSettingsReady(true);
      setMenusReady(true);
      setPagesReady(true);
    }, 5000);

    return () => {
      window.clearTimeout(safetyTimeout);
      unsubSettings();
      unsubMenus();
      unsubPages();
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--brand-primary', settings.primaryColor);
    root.style.setProperty('--brand-secondary', settings.secondaryColor);
    root.style.setProperty('--brand-accent', settings.accentColor);
    root.style.setProperty('--brand-teal', settings.tealColor);
    root.style.setProperty('--brand-cream', settings.creamColor);
    document.title = `${settings.siteName} — ${settings.tagline || settings.subtitle}`;

    const iconHref = settings.faviconUrl?.trim();
    if (iconHref && (iconHref.startsWith('/') || iconHref.startsWith('https://') || iconHref.startsWith('http://'))) {
      let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = iconHref;
    }
  }, [settings]);

  useEffect(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const resetScroll = () => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };
    resetScroll();
    const rafId = requestAnimationFrame(resetScroll);
    const timerId = window.setTimeout(resetScroll, 60);
    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, [activeSlug, viewMode]);

  const activeMenus = hasDbMenus ? dbMenus : DEFAULT_MENUS;
  const activePages = hasDbPages ? dbPages : DEFAULT_PAGES;

  const navigateToPage = (slug: string) => {
    const clean = slug.replace(/^\/+|\/+$/g, '') || 'home';
    setViewMode('public');
    setActiveSlug(clean);
    const nextUrl = clean === 'home' ? '/' : `/${clean}`;
    window.history.pushState({}, '', nextUrl);
  };

  const openAdmin = () => {
    setViewMode('admin');
    window.history.pushState({}, '', '/admin');
  };

  if (viewMode === 'admin') {
    return (
      <AdminDashboard
        user={user}
        authReady={authReady}
        isAuthorizedAdmin={isAuthorizedAdmin}
        settings={settings}
        onBackToSite={() => navigateToPage(activeSlug)}
        onPreviewSlug={(slug) => navigateToPage(slug)}
      />
    );
  }

  const isPublicReady = settingsReady && menusReady && pagesReady;
  if (!isPublicReady) {
    const loaderPalette: LoaderPalette | null = settingsReady
      ? {
          primaryColor: settings.primaryColor,
          secondaryColor: settings.secondaryColor,
          accentColor: settings.accentColor,
          tealColor: settings.tealColor,
          creamColor: settings.creamColor,
        }
      : cachedPalette;

    return <SiteLoadingScreen palette={loaderPalette} />;
  }

  const currentPage =
    activePages.find((p) => p.slug === activeSlug) ||
    activePages.find((p) => p.slug === 'home') ||
    activePages[0];

  const rawSiteBg = (settings.siteBackgroundUrl || '').trim();
  const allowBlobBg = import.meta.env.DEV && !isSupabaseConfigured;
  const safeSiteBg =
    rawSiteBg &&
    (/^https?:\/\//i.test(rawSiteBg) ||
      rawSiteBg.startsWith('/') ||
      (allowBlobBg && rawSiteBg.startsWith('blob:')))
      ? encodeURI(rawSiteBg).replace(/"/g, '%22')
      : '';

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#1C1917]">
      <PublicHeader
        settings={settings}
        menus={activeMenus}
        activeSlug={currentPage?.slug || 'home'}
        onNavigatePage={navigateToPage}
      />

      <main className="relative flex-1 isolate">
        {safeSiteBg && (
          <div
            aria-hidden="true"
            className="pointer-events-none fixed top-0 left-0 w-full min-h-screen h-[100lvh] -z-10 bg-cover bg-center"
            style={{
              backgroundImage: `url("${safeSiteBg}")`,
              transform: 'translate3d(0, 0, 0)',
              backfaceVisibility: 'hidden',
            }}
          />
        )}
        {currentPage ? (
          <PageBlockRenderer
            page={currentPage}
            settings={settings}
            onNavigatePage={navigateToPage}
            onSelectCard={setSelectedCard}
          />
        ) : (
          <div className="max-w-3xl mx-auto px-6 py-24 text-center space-y-4">
            <h1 className="text-2xl font-bold text-stone-900">Página não encontrada</h1>
            <button
              type="button"
              onClick={() => navigateToPage('home')}
              className="px-5 py-2.5 text-sm font-semibold text-white rounded-lg"
              style={{ backgroundColor: settings.primaryColor }}
            >
              Voltar ao Início
            </button>
          </div>
        )}
      </main>

      <PublicFooter
        settings={settings}
        menus={activeMenus}
        onNavigatePage={navigateToPage}
        onOpenAdmin={openAdmin}
      />

      <CardDetailModal
        item={selectedCard}
        settings={settings}
        onClose={() => setSelectedCard(null)}
        onNavigatePage={navigateToPage}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
