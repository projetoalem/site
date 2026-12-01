import React, { useMemo } from 'react';
import { ArrowRight, ExternalLink, FileText } from 'lucide-react';
import { CmsPage, MenuItem, SiteSettings } from '../types/cms';
import { resolveNavigationTarget } from '../utils/navigation';

interface SitemapPageProps {
  pages: CmsPage[];
  menus: MenuItem[];
  settings: SiteSettings;
  onNavigatePage: (slug: string) => void;
}

export const SitemapPage: React.FC<SitemapPageProps> = ({
  pages,
  menus,
  settings,
  onNavigatePage,
}) => {
  const listedPages = useMemo(() => {
    const visible = pages.filter((p) => p.status === 'published' && p.showInSitemap !== false);
    return [...visible].sort((a, b) => {
      if (a.slug === 'home') return -1;
      if (b.slug === 'home') return 1;
      return a.title.localeCompare(b.title, 'pt-BR');
    });
  }, [pages]);

  const headerMenus = useMemo(
    () =>
      menus
        .filter((m) => m.location === 'header' && m.visible)
        .sort((a, b) => a.order - b.order),
    [menus]
  );

  const footerMenus = useMemo(
    () =>
      menus
        .filter((m) => m.location === 'footer' && m.visible)
        .sort((a, b) => a.order - b.order),
    [menus]
  );

  const handleMenuAction = (item: MenuItem) => {
    if (item.linkType === 'external') {
      resolveNavigationTarget(item.target, onNavigatePage, item.openInNewTab);
      return;
    }
    onNavigatePage(item.target.replace(/^\/+|\/+$/g, '') || 'home');
  };

  return (
    <section className="border-b border-stone-900/12 bg-white/90">
      <div className="max-w-5xl mx-auto px-6 py-14 sm:py-18 space-y-12">
        <div className="max-w-2xl space-y-3">
          <div
            className="h-1 w-12 rounded-full"
            style={{ backgroundColor: settings.primaryColor }}
            aria-hidden="true"
          />
          <p
            className="text-xs font-semibold uppercase tracking-[0.2em]"
            style={{ color: settings.secondaryColor }}
          >
            Navegação Estrutural
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-stone-900 [text-wrap:balance]">
            Mapa do Site
          </h1>
          <p className="text-base text-stone-600 leading-relaxed">
            Índice completo das páginas publicadas e atalhos de navegação de{' '}
            <span className="font-medium text-stone-800">{settings.siteName}</span>.
          </p>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4 border-b border-stone-200 pb-2.5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-800">
              Páginas Publicadas
            </h2>
            <span className="text-xs text-stone-500 tabular-nums">
              {listedPages.length} {listedPages.length === 1 ? 'página' : 'páginas'}
            </span>
          </div>

          {listedPages.length === 0 ? (
            <p className="text-sm text-stone-500 py-4">
              Nenhuma página publicada marcada para exibição no mapa do site.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {listedPages.map((page) => {
                const path = page.slug === 'home' ? '/' : `/${page.slug}`;
                return (
                  <button
                    key={page.id}
                    type="button"
                    onClick={() => onNavigatePage(page.slug)}
                    className="group text-left bg-white border border-stone-200 hover:border-stone-400 rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono-tabular text-stone-400 truncate">
                          {path}
                        </span>
                        <FileText
                          className="w-4 h-4 shrink-0 text-stone-400 group-hover:text-stone-700 transition-colors"
                          aria-hidden="true"
                        />
                      </div>
                      <h3 className="text-base font-semibold text-stone-900 group-hover:underline underline-offset-4">
                        {page.title}
                      </h3>
                      {page.seoDescription && (
                        <p className="text-xs text-stone-600 leading-relaxed line-clamp-2">
                          {page.seoDescription}
                        </p>
                      )}
                    </div>
                    <div
                      className="inline-flex items-center gap-1.5 text-xs font-semibold"
                      style={{ color: settings.primaryColor }}
                    >
                      <span>Acessar página</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-2">
          <div className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-800 border-b border-stone-200 pb-2">
              Menu Principal (Cabeçalho)
            </h2>
            {headerMenus.length === 0 ? (
              <p className="text-xs text-stone-500">Nenhum link visível no cabeçalho.</p>
            ) : (
              <ul className="divide-y divide-stone-100">
                {headerMenus.map((item) => (
                  <li key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => handleMenuAction(item)}
                      className="text-sm font-medium text-stone-800 hover:underline underline-offset-4 text-left inline-flex items-center gap-1.5"
                    >
                      <span>{item.parentId ? `↳ ${item.label}` : item.label}</span>
                      {item.linkType === 'external' && (
                        <ExternalLink className="w-3.5 h-3.5 text-stone-400" aria-hidden="true" />
                      )}
                    </button>
                    <span className="text-xs font-mono-tabular text-stone-400 truncate max-w-[180px]">
                      {item.linkType === 'external'
                        ? item.target
                        : item.target === 'home'
                          ? '/'
                          : `/${item.target}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-800 border-b border-stone-200 pb-2">
              Links do Rodapé & Indexação
            </h2>
            <ul className="divide-y divide-stone-100">
              {footerMenus.map((item) => (
                <li key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => handleMenuAction(item)}
                    className="text-sm font-medium text-stone-800 hover:underline underline-offset-4 text-left inline-flex items-center gap-1.5"
                  >
                    <span>{item.label}</span>
                    {item.linkType === 'external' && (
                      <ExternalLink className="w-3.5 h-3.5 text-stone-400" aria-hidden="true" />
                    )}
                  </button>
                  <span className="text-xs font-mono-tabular text-stone-400 truncate max-w-[180px]">
                    {item.linkType === 'external'
                      ? item.target
                      : item.target === 'home'
                        ? '/'
                        : `/${item.target}`}
                  </span>
                </li>
              ))}
              <li className="py-2.5 flex items-center justify-between gap-3">
                <a
                  href="/sitemap.xml"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium text-stone-700 hover:text-stone-950 hover:underline underline-offset-4 inline-flex items-center gap-1.5"
                >
                  <span>Sitemap XML (Buscadores)</span>
                  <ExternalLink className="w-3.5 h-3.5 text-stone-400" aria-hidden="true" />
                </a>
                <span className="text-xs font-mono-tabular text-stone-400">/sitemap.xml</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};
