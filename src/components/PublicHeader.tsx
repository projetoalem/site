import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Menu, X } from 'lucide-react';
import { MenuItem, SiteSettings } from '../types/cms';
import { resolveNavigationTarget } from '../utils/navigation';
import { useModalA11y } from '../utils/useModalA11y';

interface PublicHeaderProps {
  settings: SiteSettings;
  menus: MenuItem[];
  activeSlug: string;
  onNavigatePage: (slug: string) => void;
}

const NAV_GAP_PX = 24; // matches gap-6 (1.5rem = 24px)

function isLightHex(hex: string): boolean {
  const clean = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return true;
  const rgb = [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  const lum = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  return lum > 0.36;
}

export const PublicHeader: React.FC<PublicHeaderProps> = ({
  settings,
  menus,
  activeSlug,
  onNavigatePage,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expandedMobileIds, setExpandedMobileIds] = useState<Record<string, boolean>>({});
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [selectedMenuId, setSelectedMenuId] = useState<string | null>(null);
  const [logoError, setLogoError] = useState(false);

  const navRef = useRef<HTMLElement | null>(null);
  const measureRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const moreMeasureRef = useRef<HTMLSpanElement | null>(null);
  const lastPointerTypeRef = useRef<string>('mouse');

  useEffect(() => {
    setLogoError(false);
  }, [settings.logoHeaderUrl]);

  const headerItems = useMemo(
    () =>
      menus
        .filter((m) => m.location === 'header' && m.visible)
        .sort((a, b) => a.order - b.order),
    [menus]
  );

  const topLevelItems = useMemo(
    () => headerItems.filter((m) => !m.parentId),
    [headerItems]
  );

  const [visibleCount, setVisibleCount] = useState<number>(topLevelItems.length);

  const getChildren = useCallback(
    (parentId: string) => headerItems.filter((m) => m.parentId === parentId),
    [headerItems]
  );

  const activeMenuId = useMemo(() => {
    const matchesSlug = (item: MenuItem) => {
      if (item.linkType !== 'page') return false;
      const normalized = item.target.replace(/^\//, '') || 'home';
      return normalized === activeSlug;
    };

    if (selectedMenuId) {
      const selected = headerItems.find((m) => m.id === selectedMenuId);
      if (selected && matchesSlug(selected)) {
        return selected.id;
      }
    }

    const firstMatch = headerItems.find(matchesSlug);
    return firstMatch ? firstMatch.id : null;
  }, [headerItems, activeSlug, selectedMenuId]);

  const recalcVisibleItems = useCallback(() => {
    const navEl = navRef.current;
    if (!navEl || topLevelItems.length === 0) {
      setVisibleCount(topLevelItems.length);
      return;
    }

    const available = navEl.clientWidth - 8;
    if (available <= 0) return;

    measureRefs.current.length = topLevelItems.length;
    const widths = topLevelItems.map((_, idx) => {
      const el = measureRefs.current[idx];
      return el ? Math.ceil(el.getBoundingClientRect().width) : 0;
    });

    const totalAll =
      widths.reduce((acc, w) => acc + w, 0) + Math.max(0, widths.length - 1) * NAV_GAP_PX;

    if (totalAll <= available) {
      setVisibleCount(topLevelItems.length);
      return;
    }

    const moreWidth = Math.ceil(moreMeasureRef.current?.getBoundingClientRect().width || 64);
    const budget = available - moreWidth - NAV_GAP_PX;

    let used = 0;
    let fitCount = 0;
    for (let i = 0; i < widths.length; i += 1) {
      const needed = (i === 0 ? 0 : NAV_GAP_PX) + widths[i];
      if (used + needed <= budget) {
        used += needed;
        fitCount = i + 1;
      } else {
        break;
      }
    }

    setVisibleCount(fitCount);
  }, [topLevelItems]);

  useLayoutEffect(() => {
    recalcVisibleItems();
  }, [recalcVisibleItems]);

  useEffect(() => {
    const navEl = navRef.current;
    if (!navEl) return;

    let rafId = 0;
    const scheduleRecalc = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(recalcVisibleItems);
    };

    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleRecalc) : null;
    observer?.observe(navEl);

    window.addEventListener('resize', scheduleRecalc);
    const onOrientationChange = () => {
      scheduleRecalc();
      window.setTimeout(scheduleRecalc, 150);
    };
    window.addEventListener('orientationchange', onOrientationChange);
    if (document.fonts?.ready) {
      document.fonts.ready.then(scheduleRecalc).catch(() => {});
    }

    return () => {
      cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', scheduleRecalc);
      window.removeEventListener('orientationchange', onOrientationChange);
    };
  }, [recalcVisibleItems]);

  useEffect(() => {
    if (!openDropdownId) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenDropdownId(null);
    };
    const handleClickOutside = (e: PointerEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdownId(null);
      }
    };
    window.addEventListener('keydown', handleKey);
    document.addEventListener('pointerdown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('pointerdown', handleClickOutside);
    };
  }, [openDropdownId]);

  const closeMobile = useCallback(() => setMobileOpen(false), []);
  useModalA11y(mobileOpen, closeMobile);

  const handleLinkClick = (item: MenuItem) => {
    setMobileOpen(false);
    setOpenDropdownId(null);
    setSelectedMenuId(item.id);
    if (item.linkType === 'external') {
      resolveNavigationTarget(item.target, onNavigatePage, item.openInNewTab);
    } else {
      onNavigatePage(item.target.replace(/^\/+|\/+$/g, '') || 'home');
    }
  };

  const isTopItemActive = (item: MenuItem): boolean => {
    if (!activeMenuId) return false;
    if (item.id === activeMenuId) return true;
    return getChildren(item.id).some((child) => child.id === activeMenuId);
  };

  const visibleItems = topLevelItems.slice(0, visibleCount);
  const overflowItems = topLevelItems.slice(visibleCount);
  const hasActiveOverflow = overflowItems.some(isTopItemActive);

  const headerBg = settings.headerColor || settings.creamColor || '#F5E7D9';
  const headerIsLight = isLightHex(headerBg);
  const navBaseClass = headerIsLight
    ? 'text-stone-800 hover:text-stone-950 border-transparent'
    : 'text-white/90 hover:text-white border-transparent';
  const activeBarColor = headerIsLight ? settings.primaryColor : '#FFFFFF';
  const activeTextColor = headerIsLight ? settings.primaryColor : '#FFFFFF';

  return (
    <header
      className={`sticky top-0 z-40 border-b ${
        headerIsLight ? 'border-stone-300/60' : 'border-white/15'
      }`}
      style={{ backgroundColor: headerBg }}
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between gap-4 sm:gap-6">
        {/* Zone 1: Single Brand Lockup */}
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            setOpenDropdownId(null);
            setSelectedMenuId(null);
            onNavigatePage('home');
          }}
          className="flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 rounded-md"
          style={{ ['--tw-ring-color' as string]: settings.primaryColor }}
          aria-label={settings.siteName}
        >
          {!logoError && settings.logoHeaderUrl ? (
            <img
              src={settings.logoHeaderUrl}
              alt={settings.siteName}
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="h-9 sm:h-11 w-auto object-contain"
            />
          ) : (
            <span
              className="font-brush text-2xl sm:text-3xl font-bold whitespace-nowrap shrink-0"
              style={{ color: headerIsLight ? settings.primaryColor : '#FFFFFF' }}
            >
              {settings.siteName}
            </span>
          )}
        </button>

        {/* Zone 2: Dynamic CMS Navigation Links with Automatic Priority+ Overflow */}
        <nav
          ref={navRef}
          className="relative hidden md:flex flex-1 min-w-0 items-center justify-center"
          aria-label="Navegação principal"
        >
          {/* Off-flow pixel-accurate measurement strip (clipped so it never widens the page) */}
          <div
            aria-hidden="true"
            className="pointer-events-none invisible absolute inset-0 overflow-hidden"
          >
            <div className="flex items-center gap-6 whitespace-nowrap w-max">
              {topLevelItems.map((item, idx) => {
                const hasChildren = getChildren(item.id).length > 0;
                return (
                  <span
                    key={item.id}
                    ref={(el) => {
                      measureRefs.current[idx] = el;
                    }}
                    className="inline-flex items-center gap-1 text-sm font-semibold py-1 border-b-2 border-transparent whitespace-nowrap shrink-0"
                  >
                    <span>{item.label}</span>
                    {hasChildren && <ChevronDown className="w-3.5 h-3.5" />}
                  </span>
                );
              })}
              <span
                ref={moreMeasureRef}
                className="inline-flex items-center gap-1 text-sm font-semibold py-1 border-b-2 border-transparent whitespace-nowrap shrink-0"
              >
                <span>Mais</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>

          <div className="flex items-center gap-6">
            {visibleItems.map((item) => {
              const children = getChildren(item.id);
              const isActive = isTopItemActive(item);

              if (children.length > 0) {
                const isOpen = openDropdownId === item.id;
                return (
                  <div
                    key={item.id}
                    className="relative"
                    onPointerEnter={(e) => {
                      if (e.pointerType === 'mouse') setOpenDropdownId(item.id);
                    }}
                    onPointerLeave={(e) => {
                      if (e.pointerType === 'mouse') setOpenDropdownId(null);
                    }}
                  >
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        lastPointerTypeRef.current = e.pointerType || 'mouse';
                      }}
                      onClick={() => {
                        if (lastPointerTypeRef.current !== 'mouse') {
                          setOpenDropdownId((prev) => (prev === item.id ? null : item.id));
                        } else {
                          handleLinkClick(item);
                        }
                      }}
                      aria-expanded={isOpen}
                      className={`inline-flex items-center gap-1 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                        isActive ? '' : navBaseClass
                      }`}
                      style={
                        isActive
                          ? { borderColor: activeBarColor, color: activeTextColor }
                          : undefined
                      }
                    >
                      <span>{item.label}</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-150 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="absolute left-0 top-full pt-2 w-60 z-50">
                        <div className="bg-white border border-stone-200 rounded-xl shadow-lg py-1.5 max-h-[70vh] overflow-y-auto">
                          <button
                            type="button"
                            onClick={() => handleLinkClick(item)}
                            className={`w-full text-left px-4 py-2 text-sm border-b border-stone-100 transition-colors ${
                              item.id === activeMenuId
                                ? 'font-semibold bg-stone-50'
                                : 'font-medium text-stone-800 hover:bg-stone-50 hover:text-stone-950'
                            }`}
                            style={
                              item.id === activeMenuId
                                ? { color: settings.primaryColor }
                                : undefined
                            }
                          >
                            {item.label}
                          </button>
                          {children.map((child) => {
                            const childActive = child.id === activeMenuId;
                            return (
                              <button
                                key={child.id}
                                type="button"
                                onClick={() => handleLinkClick(child)}
                                className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                                  childActive
                                    ? 'font-semibold bg-stone-50'
                                    : 'text-stone-700 hover:bg-stone-50 hover:text-stone-900'
                                }`}
                                style={childActive ? { color: settings.primaryColor } : undefined}
                              >
                                {child.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleLinkClick(item)}
                  className={`text-sm font-semibold transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                    isActive ? '' : navBaseClass
                  }`}
                  style={
                    isActive
                      ? { borderColor: activeBarColor, color: activeTextColor }
                      : undefined
                  }
                >
                  {item.label}
                </button>
              );
            })}

            {overflowItems.length > 0 && (
              <div
                className="relative"
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') setOpenDropdownId('__more__');
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType === 'mouse') setOpenDropdownId(null);
                }}
              >
                <button
                  type="button"
                  onClick={() =>
                    setOpenDropdownId((prev) => (prev === '__more__' ? null : '__more__'))
                  }
                  aria-expanded={openDropdownId === '__more__'}
                  className={`inline-flex items-center gap-1 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                    hasActiveOverflow ? '' : navBaseClass
                  }`}
                  style={
                    hasActiveOverflow
                      ? { borderColor: activeBarColor, color: activeTextColor }
                      : undefined
                  }
                >
                  <span>Mais</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      openDropdownId === '__more__' ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {openDropdownId === '__more__' && (
                  <div className="absolute right-0 top-full pt-2 w-60 z-50">
                    <div className="bg-white border border-stone-200 rounded-xl shadow-lg py-1.5 max-h-[70vh] overflow-y-auto">
                      {overflowItems.map((item) => {
                        const children = getChildren(item.id);
                        const isActive = item.id === activeMenuId;
                        return (
                          <div key={item.id}>
                            <button
                              type="button"
                              onClick={() => handleLinkClick(item)}
                              className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                                isActive
                                  ? 'font-semibold bg-stone-50'
                                  : 'text-stone-700 hover:bg-stone-50 hover:text-stone-900'
                              }`}
                              style={isActive ? { color: settings.primaryColor } : undefined}
                            >
                              {item.label}
                            </button>
                            {children.map((child) => {
                              const childActive = child.id === activeMenuId;
                              return (
                                <button
                                  key={child.id}
                                  type="button"
                                  onClick={() => handleLinkClick(child)}
                                  className={`w-full text-left pl-7 pr-4 py-1.5 text-xs transition-colors ${
                                    childActive
                                      ? 'font-semibold bg-stone-50'
                                      : 'text-stone-500 hover:bg-stone-50 hover:text-stone-900'
                                  }`}
                                  style={childActive ? { color: settings.primaryColor } : undefined}
                                >
                                  ↳ {child.label}
                                </button>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </nav>

        {/* Mobile Drawer Trigger */}
        <div className="flex items-center md:hidden shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen((prev) => {
                const next = !prev;
                if (next && activeMenuId) {
                  const activeItem = headerItems.find((m) => m.id === activeMenuId);
                  if (activeItem?.parentId) {
                    setExpandedMobileIds((curr) => ({
                      ...curr,
                      [activeItem.parentId]: true,
                    }));
                  } else if (activeItem && getChildren(activeItem.id).length > 0) {
                    setExpandedMobileIds((curr) => ({
                      ...curr,
                      [activeItem.id]: true,
                    }));
                  }
                }
                return next;
              });
            }}
            className={`p-2.5 rounded-lg border transition-colors ${
              headerIsLight
                ? 'border-stone-900/20 text-stone-900 bg-white/40 hover:bg-white/60'
                : 'border-black/25 text-white bg-black/15 hover:bg-black/25'
            }`}
            aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-stone-200 bg-white px-5 py-3 max-h-[calc(100vh-4rem)] overflow-y-auto">
          {(() => {
            const topIds = new Set(topLevelItems.map((t) => t.id));
            const orphanItems = headerItems.filter((m) => m.parentId && !topIds.has(m.parentId));

            return (
              <div className="divide-y divide-stone-100">
                {topLevelItems.map((item) => {
                  const children = getChildren(item.id);
                  const hasChildren = children.length > 0;
                  const isSelfActive = item.id === activeMenuId;
                  const hasActiveChild = children.some((c) => c.id === activeMenuId);
                  const isExpanded = Boolean(expandedMobileIds[item.id]);

                  return (
                    <div key={item.id} className="py-1">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleLinkClick(item)}
                          className={`flex-1 text-left py-2.5 px-1 text-sm font-medium transition-colors ${
                            isSelfActive || hasActiveChild
                              ? 'font-semibold'
                              : 'text-stone-800 hover:text-stone-950'
                          }`}
                          style={
                            isSelfActive || hasActiveChild
                              ? { color: settings.primaryColor }
                              : undefined
                          }
                        >
                          {item.label}
                        </button>

                        {hasChildren && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedMobileIds((prev) => ({
                                ...prev,
                                [item.id]: !prev[item.id],
                              }))
                            }
                            aria-expanded={isExpanded}
                            aria-label={
                              isExpanded
                                ? `Recolher submenus de ${item.label}`
                                : `Expandir submenus de ${item.label}`
                            }
                            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100 transition-colors shrink-0"
                          >
                            <ChevronDown
                              className={`w-4 h-4 transition-transform duration-200 ${
                                isExpanded ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                        )}
                      </div>

                      {hasChildren && isExpanded && (
                        <div
                          className="ml-2 pl-3 mb-2 border-l-2 space-y-0.5"
                          style={{ borderColor: `${settings.primaryColor}33` }}
                        >
                          {children.map((child) => {
                            const childActive = child.id === activeMenuId;
                            return (
                              <button
                                key={child.id}
                                type="button"
                                onClick={() => handleLinkClick(child)}
                                className={`flex items-center gap-2 w-full text-left py-2 px-2 rounded-lg text-sm transition-colors ${
                                  childActive
                                    ? 'font-semibold bg-stone-50'
                                    : 'text-stone-600 hover:text-stone-900 hover:bg-stone-50'
                                }`}
                                style={childActive ? { color: settings.primaryColor } : undefined}
                              >
                                <span aria-hidden="true" className="text-xs text-stone-400">
                                  ↳
                                </span>
                                <span>{child.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}

                {orphanItems.map((item) => {
                  const isActive = item.id === activeMenuId;
                  return (
                    <div key={item.id} className="py-1">
                      <button
                        type="button"
                        onClick={() => handleLinkClick(item)}
                        className={`block w-full text-left py-2.5 px-1 text-sm font-medium ${
                          isActive ? 'font-semibold' : 'text-stone-700 hover:text-stone-900'
                        }`}
                        style={isActive ? { color: settings.primaryColor } : undefined}
                      >
                        {item.label}
                      </button>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      )}
    </header>
  );
};
