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
import { SitemapPage } from './components/SitemapPage';
import { AdminDashboard } from './components/admin/AdminDashboard';
import {
  DEFAULT_MENUS,
  DEFAULT_PAGES,
  DEFAULT_SITE_SETTINGS,
} from './data/defaultAlemDoRecreio';
import { CmsAuthUser, subscribeAuthState } from './services/authService';
import {
  checkIsRegisteredAdmin,
  subscribeAdminPages,
  subscribePublicMenus,
  subscribePublicPages,
  subscribePublicSettings,
} from './services/cmsService';
import { isSupabaseConfigured } from './supabase';
import {
  BLUEPRINT_LIMITS,
  CmsPage,
  MenuItem,
  SelectedCardDetail,
  SiteSettings,
} from './types/cms';
import { getContrastText, hexToRgba, isDarkHex } from './utils/themeResolver';

const PALETTE_CACHE_KEY = 'cms_palette_cache_v1';

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  let tag = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.content = content;
}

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

  const [selectedCard, setSelectedCard] = useState<SelectedCardDetail | null>(null);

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

    const safetyTimeout = window.setTimeout(() => {
      setSettingsReady(true);
      setMenusReady(true);
    }, 5000);

    return () => {
      window.clearTimeout(safetyTimeout);
      unsubSettings();
      unsubMenus();
    };
  }, []);

  useEffect(() => {
    const canPreviewDrafts = Boolean(authReady && user && isAuthorizedAdmin);
    const unsubPages = canPreviewDrafts
      ? subscribeAdminPages((items) => {
          setDbPages(items);
          setHasDbPages(items.length > 0);
          setPagesReady(true);
        })
      : subscribePublicPages(
          (items, hasDb) => {
            setDbPages(items);
            setHasDbPages(hasDb);
            setPagesReady(true);
          },
          () => setPagesReady(true)
        );

    const safetyTimeout = window.setTimeout(() => {
      setPagesReady(true);
    }, 5000);

    return () => {
      window.clearTimeout(safetyTimeout);
      unsubPages();
    };
  }, [authReady, user, isAuthorizedAdmin]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--brand-primary', settings.primaryColor);
    root.style.setProperty('--brand-secondary', settings.secondaryColor);
    root.style.setProperty('--brand-accent', settings.accentColor);
    root.style.setProperty('--brand-teal', settings.tealColor);
    root.style.setProperty('--brand-cream', settings.creamColor);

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

  const normalizedSlug = activeSlug.replace(/^\/+|\/+$/g, '') || 'home';
  const exactMatchedPage = activePages.find((p) => p.slug === normalizedSlug);
  const isSitemapRoute = viewMode === 'public' && normalizedSlug === 'mapa-do-site' && !exactMatchedPage;
  const isHomeRoute = normalizedSlug === 'home';
  const resolvedPublicPage =
    exactMatchedPage ||
    (isHomeRoute ? activePages.find((p) => p.slug === 'home') || activePages[0] : undefined);
  const isNotFoundRoute = viewMode === 'public' && !isSitemapRoute && !resolvedPublicPage;

  useEffect(() => {
    const baseLabel = settings.tagline || settings.subtitle;
    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;

    if (viewMode === 'admin') {
      const adminTitle = `Painel CMS — ${settings.siteName}`;
      document.title = adminTitle;
      upsertMetaTag('name', 'robots', 'noindex, nofollow');
      upsertMetaTag('property', 'og:title', adminTitle);
      upsertMetaTag('property', 'og:url', canonicalUrl);
      return;
    }

    let nextTitle: string;
    if (isSitemapRoute) {
      nextTitle = `Mapa do Site — ${settings.siteName}`;
    } else if (isNotFoundRoute) {
      nextTitle = `Página não encontrada — ${settings.siteName}`;
    } else if (resolvedPublicPage && resolvedPublicPage.slug !== 'home') {
      nextTitle = `${resolvedPublicPage.title} — ${settings.siteName}`;
    } else {
      nextTitle = baseLabel ? `${settings.siteName} — ${baseLabel}` : settings.siteName;
    }
    document.title = nextTitle;

    const metaDesc = isSitemapRoute
      ? `Índice de páginas publicadas e navegação de ${settings.siteName}.`
      : isNotFoundRoute
        ? `A página solicitada não foi encontrada em ${settings.siteName}.`
        : resolvedPublicPage?.seoDescription?.trim() || settings.description;

    if (metaDesc) {
      upsertMetaTag('name', 'description', metaDesc);
      upsertMetaTag('property', 'og:description', metaDesc);
    }

    upsertMetaTag('property', 'og:title', nextTitle);
    upsertMetaTag('property', 'og:url', canonicalUrl);
    upsertMetaTag(
      'name',
      'robots',
      isNotFoundRoute || resolvedPublicPage?.status === 'draft'
        ? 'noindex, nofollow'
        : 'index, follow'
    );

    let canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.rel = 'canonical';
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.href = canonicalUrl;
  }, [viewMode, isSitemapRoute, isNotFoundRoute, resolvedPublicPage, settings]);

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

  const currentPage = resolvedPublicPage;

  const rawSiteBg = (settings.siteBackgroundUrl || '').trim();
  const allowBlobBg = import.meta.env.DEV && !isSupabaseConfigured;
  const safeSiteBg =
    rawSiteBg &&
    (/^https?:\/\//i.test(rawSiteBg) ||
      rawSiteBg.startsWith('/') ||
      (allowBlobBg && rawSiteBg.startsWith('blob:')))
      ? encodeURI(rawSiteBg).replace(/"/g, '%22')
      : '';

  const isDraftPreview = Boolean(isAuthorizedAdmin && currentPage?.status === 'draft');

  const notFoundTransparency = Math.max(
    0,
    Math.min(100, Number(settings.siteBackgroundTransparency ?? 16))
  );
  const notFoundAlpha = Math.max(Number(((100 - notFoundTransparency) / 100).toFixed(2)), 0.8);
  const notFoundOverlayBg = safeSiteBg
    ? hexToRgba(settings.creamColor || '#FAF8F5', notFoundAlpha)
    : settings.creamColor || '#FAF8F5';
  const notFoundKickerColor = isDarkHex(settings.secondaryColor)
    ? settings.secondaryColor
    : settings.primaryColor;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#1C1917]">
      {isDraftPreview && (
        <div className="bg-amber-950 text-amber-50 px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-2 z-50">
          <span>
            <strong>Modo Rascunho:</strong> a página &ldquo;{currentPage?.title}&rdquo; está oculta para visitantes comuns.
          </span>
          <button
            type="button"
            onClick={openAdmin}
            className="px-3 py-1 rounded bg-amber-200 text-amber-950 font-semibold hover:bg-amber-100 transition-colors"
          >
            Voltar ao Painel
          </button>
        </div>
      )}

      <PublicHeader
        settings={settings}
        menus={activeMenus}
        activeSlug={
          isSitemapRoute
            ? 'mapa-do-site'
            : currentPage
              ? currentPage.slug
              : normalizedSlug
        }
        onNavigatePage={navigateToPage}
      />

      <main className="relative flex-1 isolate flex flex-col">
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
        {isSitemapRoute ? (
          <SitemapPage
            pages={activePages}
            menus={activeMenus}
            settings={settings}
            onNavigatePage={navigateToPage}
          />
        ) : currentPage ? (
          <PageBlockRenderer
            page={currentPage}
            settings={settings}
            onNavigatePage={navigateToPage}
            onSelectCard={setSelectedCard}
          />
        ) : (
          <section
            className="flex-1 flex items-center justify-center px-6 py-16 sm:py-24 border-b border-stone-900/12"
            style={{ backgroundColor: notFoundOverlayBg }}
          >
            <div className="max-w-xl w-full bg-white/95 backdrop-blur-xs border border-stone-900/12 rounded-2xl p-8 sm:p-12 text-center shadow-sm space-y-5">
              <div
                className="h-1 w-12 rounded-full mx-auto"
                style={{ backgroundColor: settings.primaryColor }}
                aria-hidden="true"
              />
              <p
                className="font-mono-tabular text-xs font-semibold uppercase tracking-[0.22em]"
                style={{ color: notFoundKickerColor }}
              >
                Erro 404
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold text-stone-900 [text-wrap:balance]">
                Página não encontrada
              </h1>
              <p className="text-sm sm:text-base text-stone-600 leading-relaxed">
                O endereço{' '}
                <span className="inline-block px-2 py-0.5 rounded bg-stone-100 border border-stone-200 font-mono-tabular text-stone-800 text-xs sm:text-sm">
                  /{normalizedSlug}
                </span>{' '}
                não corresponde a nenhuma página publicada no momento.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigateToPage('home')}
                  className="px-5 py-2.5 text-sm font-semibold rounded-lg border border-black/10 hover:opacity-90 transition-opacity"
                  style={{
                    backgroundColor: settings.primaryColor,
                    color: getContrastText(settings.primaryColor),
                  }}
                >
                  Voltar ao Início
                </button>
                <button
                  type="button"
                  onClick={() => navigateToPage('mapa-do-site')}
                  className="px-5 py-2.5 text-sm font-semibold text-stone-800 bg-white border border-stone-300 rounded-lg hover:bg-stone-50 transition-colors"
                >
                  Ver Mapa do Site
                </button>
              </div>
            </div>
          </section>
        )}
      </main>

      <PublicFooter
        settings={settings}
        menus={activeMenus}
        onNavigatePage={navigateToPage}
        onOpenAdmin={openAdmin}
      />

      <CardDetailModal
        selection={selectedCard}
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
