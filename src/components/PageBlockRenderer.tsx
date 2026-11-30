import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Expand,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  Send,
  Video,
} from 'lucide-react';
import { submitContactMessage } from '../services/cmsService';
import {
  BlockBackgroundKey,
  BrandAccentKey,
  CardBackgroundKey,
  CmsPage,
  ColorOverrideKey,
  PageBlock,
  PageBlockSubItem,
  resolveBlockBackgroundKey,
  RichTextImageSize,
  SiteSettings,
  TextAlignKey,
} from '../types/cms';
import {
  formatInlineRichText,
  parseVideoEmbedUrl,
  sanitizeCustomHtml,
} from '../utils/mediaAndSanitize';
import { BrandImage } from './BrandArtwork';
import { GalleryLightbox } from './GalleryLightbox';

interface PageBlockRendererProps {
  page: CmsPage;
  settings: SiteSettings;
  onNavigatePage: (slug: string) => void;
  onSelectCard: (item: PageBlockSubItem) => void;
}

interface BlockTheme {
  bgKey: BlockBackgroundKey;
  accentKey: BrandAccentKey;
  bgHex: string;
  isDarkBg: boolean;
  headingClass: string;
  bodyClass: string;
  proseClass: string;
  mutedClass: string;
  headingStyle?: React.CSSProperties;
  bodyStyle?: React.CSSProperties;
  proseStyle?: React.CSSProperties;
  mutedStyle?: React.CSSProperties;
  effectiveIsDarkTextBase: boolean;
  borderClass: string;
  barColor: string;
  kickerColor: string;
  accentRaw: string;
  cardAccentColor: string;
  buttonBg: string;
  buttonText: string;
  buttonBorderClass: string;
}

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function getRelativeLuminance(hex: string): number {
  const rgb = parseHexRgb(hex);
  if (!rgb) return 0.2;
  const channels = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function darkenHex(hex: string, factor = 0.56): string {
  const rgb = parseHexRgb(hex);
  if (!rgb) return hex;
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n * factor)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(rgb[0])}${toHex(rgb[1])}${toHex(rgb[2])}`;
}

function hexToRgba(hex: string, alpha: number): string {
  const rgb = parseHexRgb(hex);
  if (!rgb) return hex;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

function getContrastText(bgHex: string): string {
  return getRelativeLuminance(bgHex) > 0.38 ? '#1C1917' : '#FFFFFF';
}

function getTextAlignClass(align?: TextAlignKey): string {
  if (align === 'center') return 'text-center';
  if (align === 'right') return 'text-right';
  if (align === 'justify') return 'text-justify';
  return 'text-left';
}

function resolveOverrideHex(
  key: ColorOverrideKey | undefined,
  settings: SiteSettings
): string | null {
  if (!key || key === 'auto') return null;
  if (key === 'purple') return settings.primaryColor;
  if (key === 'magenta') return settings.secondaryColor;
  if (key === 'orange') return settings.accentColor;
  if (key === 'teal') return settings.tealColor;
  if (key === 'cream') return settings.creamColor;
  if (key === 'white') return '#FFFFFF';
  if (key === 'dark') return '#1C1917';
  return null;
}

function getBlockTheme(block: PageBlock, settings: SiteSettings): BlockTheme {
  const bgKey = resolveBlockBackgroundKey(block);
  const accentKey: BrandAccentKey = block.accent || 'purple';

  const hasSiteBgImage = Boolean(settings.siteBackgroundUrl?.trim());
  const solidBgMap: Record<BlockBackgroundKey, string> = {
    site_bg: '#FAF8F5',
    white: '#FFFFFF',
    neutral: '#FAF8F5',
    cream: settings.creamColor,
    purple: settings.primaryColor,
    magenta: settings.secondaryColor,
    orange: settings.accentColor,
    teal: settings.tealColor,
  };

  const accentMap: Record<BrandAccentKey, string> = {
    purple: settings.primaryColor,
    magenta: settings.secondaryColor,
    orange: settings.accentColor,
    teal: settings.tealColor,
    cream: settings.creamColor,
  };

  const solidBgHex = solidBgMap[bgKey] || '#FFFFFF';
  const transparency = Math.max(
    0,
    Math.min(100, Number(settings.siteBackgroundTransparency ?? 16))
  );
  const alpha = Number(((100 - transparency) / 100).toFixed(2));
  const bgHex = hasSiteBgImage
    ? bgKey === 'site_bg'
      ? `rgba(250, 248, 245, ${Math.min(alpha, 0.45)})`
      : hexToRgba(solidBgHex, alpha)
    : solidBgHex;
  const isDarkBg = bgKey === 'site_bg' ? false : getRelativeLuminance(solidBgHex) <= 0.38;
  const accentRaw = accentMap[accentKey] || settings.primaryColor;
  const sameColor = (bgKey as string) === (accentKey as string);

  const autoBarColor = sameColor
    ? isDarkBg
      ? settings.creamColor
      : settings.primaryColor
    : accentKey === 'cream' && !isDarkBg
      ? settings.accentColor
      : accentRaw;
  const barColor = resolveOverrideHex(block.barColorKey, settings) || autoBarColor;

  let autoKickerColor: string;
  if (isDarkBg) {
    autoKickerColor =
      !sameColor && getRelativeLuminance(accentRaw) > 0.18 ? accentRaw : settings.creamColor;
  } else if (accentKey === 'cream') {
    autoKickerColor = settings.primaryColor;
  } else if (bgKey === 'orange' && accentKey === 'orange') {
    autoKickerColor = '#1C1917';
  } else {
    autoKickerColor =
      getRelativeLuminance(accentRaw) > 0.34 ? darkenHex(accentRaw, 0.78) : accentRaw;
  }
  const kickerColor = resolveOverrideHex(block.kickerColorKey, settings) || autoKickerColor;

  const cardAccentColor =
    accentKey === 'cream'
      ? settings.primaryColor
      : getRelativeLuminance(accentRaw) > 0.38
        ? darkenHex(accentRaw, 0.72)
        : accentRaw;

  const buttonBg = resolveOverrideHex(block.buttonColorKey, settings) || accentRaw;
  const buttonText = getContrastText(buttonBg);
  const buttonSameAsBg = buttonBg.toLowerCase() === solidBgHex.toLowerCase();
  const buttonBorderClass = buttonSameAsBg
    ? 'border border-black/25 shadow-xs'
    : 'border border-black/15';

  const overrideTextHex = resolveOverrideHex(block.textColorKey, settings);
  const headingStyle = overrideTextHex ? { color: overrideTextHex } : undefined;
  const bodyStyle = overrideTextHex
    ? { color: hexToRgba(overrideTextHex, 0.92) }
    : undefined;
  const proseStyle = overrideTextHex
    ? { color: hexToRgba(overrideTextHex, 0.94) }
    : undefined;
  const mutedStyle = overrideTextHex
    ? { color: hexToRgba(overrideTextHex, 0.78) }
    : undefined;
  const effectiveIsDarkTextBase = overrideTextHex
    ? getRelativeLuminance(overrideTextHex) > 0.38
    : isDarkBg;

  return {
    bgKey,
    accentKey,
    bgHex,
    isDarkBg,
    headingClass: isDarkBg ? 'text-white' : 'text-stone-900',
    bodyClass: isDarkBg ? 'text-white/90' : 'text-stone-600',
    proseClass: isDarkBg ? 'text-white/90' : 'text-stone-700',
    mutedClass: isDarkBg ? 'text-white/75' : 'text-stone-500',
    headingStyle,
    bodyStyle,
    proseStyle,
    mutedStyle,
    effectiveIsDarkTextBase,
    borderClass: isDarkBg ? 'border-black/20' : 'border-stone-900/12',
    barColor,
    kickerColor,
    accentRaw,
    cardAccentColor,
    buttonBg,
    buttonText,
    buttonBorderClass,
  };
}

function getCardTheme(block: PageBlock, settings: SiteSettings, sectionIsDark = false) {
  const cardBgKey: CardBackgroundKey = block.cardBackground || 'white';
  const cardBgMap: Record<CardBackgroundKey, string> = {
    white: '#FFFFFF',
    neutral: '#FAF8F5',
    cream: settings.creamColor,
    purple: settings.primaryColor,
    magenta: settings.secondaryColor,
    orange: settings.accentColor,
    teal: settings.tealColor,
  };
  const solidBgHex = cardBgMap[cardBgKey] || '#FFFFFF';
  const cardTransparency = Math.max(
    0,
    Math.min(100, Number(block.cardTransparency ?? 0))
  );
  const cardAlpha = Number(((100 - cardTransparency) / 100).toFixed(2));
  const bgHex = cardTransparency > 0 ? hexToRgba(solidBgHex, cardAlpha) : solidBgHex;
  const isDark =
    cardTransparency >= 55 ? sectionIsDark : getRelativeLuminance(solidBgHex) <= 0.38;

  return {
    cardBgKey,
    cardTransparency,
    bgHex,
    isDark,
    surfaceClass: '',
    borderClass: cardTransparency >= 100 ? 'border-transparent' : 'border-stone-900/15',
    dividerClass: isDark ? 'border-black/20' : 'border-stone-900/10',
    titleClass: isDark ? 'text-white' : 'text-stone-900',
    bodyClass: isDark ? 'text-white/90' : 'text-stone-600',
    metaClass: isDark ? 'text-white/75' : 'text-stone-500',
  };
}

export const PageBlockRenderer: React.FC<PageBlockRendererProps> = ({
  page,
  settings,
  onNavigatePage,
  onSelectCard,
}) => {
  const resolveAction = (target: string) => {
    if (!target) return;
    if (target.startsWith('http://') || target.startsWith('https://')) {
      window.open(target, '_blank', 'noopener,noreferrer');
    } else {
      onNavigatePage(target.replace(/^\//, '') || 'home');
    }
  };

  const visibleBlocks = (page.blocks || []).filter((b) => !b.hidden);

  if (visibleBlocks.length === 0) {
    return (
      <section className="max-w-4xl mx-auto px-6 py-20 text-center space-y-4">
        <h1 className="text-3xl font-bold text-stone-900">{page.title}</h1>
        <p className="text-stone-600">
          Esta página ainda não possui blocos visíveis configurados no CMS.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-0">
      {visibleBlocks.map((block) => (
        <SingleBlock
          key={block.id}
          block={block}
          settings={settings}
          onAction={resolveAction}
          onSelectCard={onSelectCard}
        />
      ))}
    </div>
  );
};

interface SingleBlockProps {
  block: PageBlock;
  settings: SiteSettings;
  onAction: (target: string) => void;
  onSelectCard: (item: PageBlockSubItem) => void;
}

const SingleBlock: React.FC<SingleBlockProps> = ({
  block,
  settings,
  onAction,
  onSelectCard,
}) => {
  const [selectedMetaFilter, setSelectedMetaFilter] = useState<string>('all');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const theme = useMemo(() => getBlockTheme(block, settings), [block, settings]);

  const cardFilterGroups = useMemo(() => {
    if (block.type !== 'cards_grid') return [];
    const labels = new Set<string>();
    for (const item of block.items || []) {
      const prefix = (item.meta || '').split('·')[0]?.trim();
      if (prefix) labels.add(prefix);
    }
    return Array.from(labels);
  }, [block.type, block.items]);

  const sanitizedHtml = useMemo(() => {
    if (block.type !== 'html_embed') return '';
    return sanitizeCustomHtml(block.body || '');
  }, [block.type, block.body]);

  const sectionClass = 'border-b border-stone-900/12';
  const bodyAlignClass = getTextAlignClass(block.bodyAlign);

  if (block.type === 'hero') {
    const heroImage = (block.imageUrl || '').trim();
    return (
      <section className={sectionClass} style={{ backgroundColor: theme.bgHex }}>
        <div
          className={`max-w-5xl mx-auto px-6 py-12 sm:py-16 lg:py-20 ${
            heroImage
              ? 'grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center'
              : ''
          }`}
        >
          <div
            className={`${
              heroImage ? 'lg:col-span-7' : 'max-w-3xl'
            } flex flex-col justify-center space-y-6`}
          >
            <div
              className="h-1 w-12 rounded-full"
              style={{ backgroundColor: theme.barColor }}
              aria-hidden="true"
            />
            {block.subheading && (
              <p
                className="text-xs font-semibold uppercase tracking-[0.2em]"
                style={{ color: theme.kickerColor }}
              >
                {block.subheading}
              </p>
            )}
            <h1
              className={`text-3xl sm:text-4xl lg:text-5xl font-bold leading-[1.15] [text-wrap:balance] ${theme.headingClass}`}
              style={theme.headingStyle}
            >
              {block.heading}
            </h1>
            {block.body && (
              <p
                className={`text-base sm:text-lg leading-relaxed ${
                  block.bodyAlign && block.bodyAlign !== 'left' ? 'w-full' : 'max-w-2xl'
                } [&_a]:underline [&_a]:font-medium [&_a]:underline-offset-2 ${theme.bodyClass} ${bodyAlignClass}`}
                style={theme.bodyStyle}
                dangerouslySetInnerHTML={{ __html: formatInlineRichText(block.body) }}
              />
            )}
            {block.ctaLabel && (
              <div className="pt-2 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onAction(block.ctaUrl)}
                  className={`inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold rounded-xl transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 ${theme.buttonBorderClass}`}
                  style={{ backgroundColor: theme.buttonBg, color: theme.buttonText }}
                >
                  <span>{block.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
          {heroImage && (
            <HeroImageDisplay src={heroImage} alt={block.heading || settings.siteName} />
          )}
        </div>
      </section>
    );
  }

  if (block.type === 'pillars') {
    const items = block.items || [];
    const cardTheme = getCardTheme(block, settings, theme.effectiveIsDarkTextBase);
    const effectiveCols = block.columns || (items.length === 3 ? 3 : 4);
    const colClass =
      effectiveCols === 2
        ? 'sm:grid-cols-2'
        : effectiveCols === 3
          ? 'sm:grid-cols-2 lg:grid-cols-3'
          : effectiveCols === 5
            ? 'sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5'
            : effectiveCols === 6
              ? 'sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6'
              : 'sm:grid-cols-2 lg:grid-cols-4';
    return (
      <section className={sectionClass} style={{ backgroundColor: theme.bgHex }}>
        <div className="max-w-5xl mx-auto px-6 py-14 sm:py-18 space-y-10">
          <div className="max-w-2xl space-y-3">
            <div
              className="h-1 w-12 rounded-full"
              style={{ backgroundColor: theme.barColor }}
              aria-hidden="true"
            />
            {block.subheading && (
              <p
                className="text-xs font-semibold uppercase tracking-[0.2em]"
                style={{ color: theme.kickerColor }}
              >
                {block.subheading}
              </p>
            )}
            <h2
              className={`text-2xl sm:text-3xl font-bold [text-wrap:balance] ${theme.headingClass}`}
              style={theme.headingStyle}
            >
              {block.heading}
            </h2>
            {block.body && (
              <p
                className={`leading-relaxed [&_a]:underline [&_a]:font-medium [&_a]:underline-offset-2 ${theme.bodyClass} ${bodyAlignClass}`}
                style={theme.bodyStyle}
                dangerouslySetInnerHTML={{ __html: formatInlineRichText(block.body) }}
              />
            )}
          </div>

          <div className={`grid grid-cols-1 ${colClass} gap-5`}>
            {items.map((item, idx) => {
              const palette = [
                settings.primaryColor,
                settings.secondaryColor,
                settings.accentColor,
                settings.tealColor,
              ];
              const rawBarColor =
                theme.accentKey === 'cream' ? palette[idx % palette.length] : theme.accentRaw;
              const sameCardAndAccent =
                (cardTheme.cardBgKey as string) === (theme.accentKey as string);
              const topColor = sameCardAndAccent
                ? cardTheme.isDark
                  ? settings.creamColor
                  : settings.primaryColor
                : cardTheme.isDark && getRelativeLuminance(rawBarColor) < 0.22
                  ? settings.creamColor
                  : rawBarColor;
              const linkColor = cardTheme.isDark
                ? getRelativeLuminance(rawBarColor) > 0.38
                  ? rawBarColor
                  : settings.creamColor
                : sameCardAndAccent
                  ? settings.primaryColor
                  : theme.cardAccentColor;
              const rawLink = (item.linkUrl || '').trim();
              const isExternal = /^https?:\/\//i.test(rawLink);
              const actionLabel = (item.linkLabel || '').trim() || 'Saiba mais';
              return (
                <div
                  key={idx}
                  className={`border rounded-xl p-5 flex flex-col justify-between space-y-4 ${cardTheme.surfaceClass} ${cardTheme.borderClass}`}
                  style={{ backgroundColor: cardTheme.bgHex }}
                >
                  <div className="space-y-3">
                    <div
                      className="h-1 w-10 rounded-full"
                      style={{ backgroundColor: topColor }}
                    />
                    <h3 className={`text-lg font-semibold ${cardTheme.titleClass}`}>{item.title}</h3>
                    <p
                      className={`text-sm leading-relaxed [&_a]:underline [&_a]:font-medium ${cardTheme.bodyClass} ${getTextAlignClass(item.descriptionAlign)}`}
                      dangerouslySetInnerHTML={{ __html: formatInlineRichText(item.description) }}
                    />
                  </div>
                  {rawLink && (
                    <div className={`pt-3 border-t ${cardTheme.dividerClass}`}>
                      {isExternal ? (
                        <a
                          href={rawLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline underline-offset-4"
                          style={{ color: linkColor }}
                        >
                          <span>{actionLabel}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAction(rawLink)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline underline-offset-4"
                          style={{ color: linkColor }}
                        >
                          <span>{actionLabel}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {block.ctaLabel && (
            <div>
              <button
                type="button"
                onClick={() => onAction(block.ctaUrl)}
                className="inline-flex items-center gap-2 text-sm font-semibold hover:underline underline-offset-4"
                style={{ color: theme.kickerColor }}
              >
                <span>{block.ctaLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </section>
    );
  }

  if (block.type === 'cards_grid') {
    const allItems = block.items || [];
    const cardTheme = getCardTheme(block, settings, theme.effectiveIsDarkTextBase);
    const cardActionColor = cardTheme.isDark
      ? getRelativeLuminance(theme.accentRaw) > 0.38
        ? theme.accentRaw
        : settings.creamColor
      : (cardTheme.cardBgKey as string) === (theme.accentKey as string)
        ? settings.primaryColor
        : theme.cardAccentColor;
    const filtered =
      selectedMetaFilter === 'all'
        ? allItems
        : allItems.filter(
            (it) => (it.meta || '').split('·')[0]?.trim() === selectedMetaFilter
          );

    const colClass =
      block.columns === 2
        ? 'sm:grid-cols-2'
        : block.columns === 4
          ? 'sm:grid-cols-2 lg:grid-cols-4'
          : block.columns === 5
            ? 'sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5'
            : block.columns === 6
              ? 'sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6'
              : 'sm:grid-cols-2 lg:grid-cols-3';

    return (
      <section className={sectionClass} style={{ backgroundColor: theme.bgHex }}>
        <div className="max-w-5xl mx-auto px-6 py-14 sm:py-18 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <div
                className="h-1 w-12 rounded-full"
                style={{ backgroundColor: theme.barColor }}
                aria-hidden="true"
              />
              {block.subheading && (
                <p
                  className="text-xs font-semibold uppercase tracking-[0.2em]"
                  style={{ color: theme.kickerColor }}
                >
                  {block.subheading}
                </p>
              )}
              <h2
                className={`text-2xl sm:text-3xl font-bold [text-wrap:balance] ${theme.headingClass}`}
                style={theme.headingStyle}
              >
                {block.heading}
              </h2>
              {block.body && (
                <p
                  className={`leading-relaxed [&_a]:underline [&_a]:font-medium [&_a]:underline-offset-2 ${theme.bodyClass} ${bodyAlignClass}`}
                  style={theme.bodyStyle}
                  dangerouslySetInnerHTML={{ __html: formatInlineRichText(block.body) }}
                />
              )}
            </div>

            {cardFilterGroups.length > 1 && (
              <div
                className="flex flex-wrap items-center gap-1 p-1 bg-stone-200/80 rounded-xl self-start"
                role="tablist"
                aria-label="Filtrar destaques"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedMetaFilter === 'all'}
                  onClick={() => setSelectedMetaFilter('all')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    selectedMetaFilter === 'all'
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-700 hover:text-stone-900'
                  }`}
                  style={
                    selectedMetaFilter === 'all' ? { color: theme.cardAccentColor } : undefined
                  }
                >
                  Todas
                </button>
                {cardFilterGroups.map((group) => {
                  const active = selectedMetaFilter === group;
                  return (
                    <button
                      key={group}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedMetaFilter(group)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-white text-stone-900 shadow-xs'
                          : 'text-stone-700 hover:text-stone-900'
                      }`}
                      style={active ? { color: theme.cardAccentColor } : undefined}
                    >
                      {group}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {filtered.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-xl p-10 text-center text-stone-500 text-sm">
              Nenhum cartão configurado nesta seção ainda.
            </div>
          ) : (
            <div className={`grid grid-cols-1 ${colClass} gap-6`}>
              {filtered.map((item, idx) => {
                const useContain =
                  block.imageFit === 'contain' ||
                  (!block.imageFit && /\/assets\/aistudio\/logo_/i.test(item.imageUrl || ''));
                const rawLink = (item.linkUrl || '').trim();
                const hasFullText = Boolean((item.fullText || '').trim());
                const isExternal = /^https?:\/\//i.test(rawLink);
                const isExpandable = hasFullText || (item.description || '').length > 160;
                const isInteractive = isExpandable || Boolean(rawLink);
                const actionLabel =
                  (item.linkLabel || '').trim() || (hasFullText ? 'Ler mais' : 'Saiba mais');

                return (
                  <article
                    key={idx}
                    onClick={() => {
                      if (!isInteractive) return;
                      if (rawLink && !hasFullText) {
                        onAction(rawLink);
                      } else {
                        onSelectCard(item);
                      }
                    }}
                    className={`group border ${cardTheme.surfaceClass} ${cardTheme.borderClass} rounded-xl overflow-hidden transition-colors flex flex-col ${
                      isInteractive ? 'cursor-pointer hover:opacity-95' : ''
                    }`}
                    style={{ backgroundColor: cardTheme.bgHex }}
                  >
                    {item.imageUrl?.trim() && (
                      <div
                        className={`relative aspect-[4/3] max-h-[280px] w-full overflow-hidden border-b ${cardTheme.dividerClass} bg-stone-950/5`}
                      >
                        <BrandImage
                          src={item.imageUrl}
                          alt={item.title}
                          hideWhenEmpty
                          className={`absolute inset-0 w-full h-full ${
                            useContain ? 'object-contain p-4' : 'object-cover'
                          } group-hover:scale-[1.02] transition-transform duration-300`}
                        />
                      </div>
                    )}
                    <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                      <div className="space-y-2.5">
                        {item.meta && (
                          <p className={`text-xs font-medium ${cardTheme.metaClass}`}>{item.meta}</p>
                        )}
                        <h3
                          className={`text-lg font-semibold leading-snug ${cardTheme.titleClass} ${
                            isInteractive ? 'group-hover:underline underline-offset-4' : ''
                          }`}
                        >
                          {item.title}
                        </h3>
                        <p
                          className={`text-sm leading-relaxed line-clamp-3 [&_a]:underline [&_a]:font-medium ${cardTheme.bodyClass} ${getTextAlignClass(item.descriptionAlign)}`}
                          dangerouslySetInnerHTML={{ __html: formatInlineRichText(item.description) }}
                        />
                      </div>
                      {isInteractive && (
                        <div className={`pt-3 border-t ${cardTheme.dividerClass} flex items-center justify-end text-xs`}>
                          {rawLink && !hasFullText && isExternal ? (
                            <a
                              href={rawLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="font-semibold inline-flex items-center gap-1.5 hover:underline underline-offset-4"
                              style={{ color: cardActionColor }}
                            >
                              <span>{actionLabel}</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          ) : (
                            <span
                              className="font-semibold inline-flex items-center gap-1.5"
                              style={{ color: cardActionColor }}
                            >
                              <span>{actionLabel}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {block.ctaLabel && (
            <div>
              <button
                type="button"
                onClick={() => onAction(block.ctaUrl)}
                className="inline-flex items-center gap-2 text-sm font-semibold hover:underline underline-offset-4"
                style={{ color: theme.kickerColor }}
              >
                <span>{block.ctaLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </section>
    );
  }

  if (block.type === 'rich_text') {
    const paragraphs = (block.body || '').split(/\n+/).filter(Boolean);
    const sectionImage = (block.imageUrl || '').trim();
    const imagePosition = block.imagePosition || 'right';
    const isSideBySide =
      Boolean(sectionImage) && (imagePosition === 'right' || imagePosition === 'left');
    const isStacked = Boolean(sectionImage) && !isSideBySide;
    const proseWidthClass =
      block.bodyAlign && block.bodyAlign !== 'left'
        ? 'w-full'
        : isStacked
          ? 'max-w-none'
          : 'max-w-prose';
    const splitIndex = paragraphs.length > 1 ? 1 : paragraphs.length;
    const leadParagraphs =
      imagePosition === 'middle' ? paragraphs.slice(0, splitIndex) : paragraphs;
    const tailParagraphs =
      imagePosition === 'middle' ? paragraphs.slice(splitIndex) : [];

    const renderSectionImage = (variant: 'side' | 'wide') => {
      if (!sectionImage) return null;
      return (
        <HeroImageDisplay
          src={sectionImage}
          alt={block.imageCaption || block.heading || settings.siteName}
          caption={block.imageCaption}
          variant={variant}
          imageSize={block.imageSize || 'auto'}
          onOpenImage={() => setLightboxIndex(0)}
          orderClass={imagePosition === 'left' ? 'lg:order-1' : undefined}
          mutedClass={theme.mutedClass}
          mutedStyle={theme.mutedStyle}
        />
      );
    };

    return (
      <section className={sectionClass} style={{ backgroundColor: theme.bgHex }}>
        <div
          className={`max-w-5xl mx-auto px-6 py-14 sm:py-18 ${
            isSideBySide ? 'grid grid-cols-1 lg:grid-cols-12 gap-10 items-center' : ''
          }`}
        >
          <div
            className={`${
              isSideBySide
                ? `lg:col-span-7 ${imagePosition === 'left' ? 'lg:order-2' : ''}`
                : 'max-w-3xl'
            } space-y-6`}
          >
            <div
              className="h-1 w-12 rounded-full"
              style={{ backgroundColor: theme.barColor }}
              aria-hidden="true"
            />
            {block.subheading && (
              <p
                className="text-xs font-semibold uppercase tracking-[0.2em]"
                style={{ color: theme.kickerColor }}
              >
                {block.subheading}
              </p>
            )}
            <h2
              className={`text-3xl sm:text-4xl font-bold leading-tight [text-wrap:balance] ${theme.headingClass}`}
              style={theme.headingStyle}
            >
              {block.heading}
            </h2>

            {isStacked && imagePosition === 'above' && renderSectionImage('wide')}

            {paragraphs.length > 0 && (
              <div
                className={`border-t ${theme.borderClass} pt-6 space-y-4 ${proseWidthClass} leading-[1.8] [&_a]:underline [&_a]:font-medium [&_a]:underline-offset-2 ${theme.proseClass} ${bodyAlignClass}`}
                style={theme.proseStyle}
              >
                {leadParagraphs.map((p, idx) => (
                  <p
                    key={idx}
                    dangerouslySetInnerHTML={{ __html: formatInlineRichText(p, false) }}
                  />
                ))}

                {isStacked && imagePosition === 'middle' && (
                  <div className="py-3">{renderSectionImage('wide')}</div>
                )}

                {tailParagraphs.map((p, idx) => (
                  <p
                    key={`tail-${idx}`}
                    dangerouslySetInnerHTML={{ __html: formatInlineRichText(p, false) }}
                  />
                ))}
              </div>
            )}

            {isStacked && imagePosition === 'below' && renderSectionImage('wide')}

            {block.ctaLabel && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onAction(block.ctaUrl)}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg hover:opacity-90 transition-opacity ${theme.buttonBorderClass}`}
                  style={{ backgroundColor: theme.buttonBg, color: theme.buttonText }}
                >
                  <span>{block.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {isSideBySide && renderSectionImage('side')}
        </div>

        {sectionImage && (
          <GalleryLightbox
            items={[
              {
                title: block.imageCaption ? '' : block.heading || '',
                description: block.imageCaption || '',
                meta: '',
                imageUrl: sectionImage,
              },
            ]}
            activeIndex={lightboxIndex}
            settings={settings}
            onChangeIndex={setLightboxIndex}
            onClose={() => setLightboxIndex(null)}
          />
        )}
      </section>
    );
  }

  if (block.type === 'gallery') {
    const items = block.items || [];
    const colClass =
      block.columns === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : block.columns === 4
          ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
          : block.columns === 5
            ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
            : block.columns === 6
              ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
              : 'grid-cols-2 lg:grid-cols-3';

    return (
      <section className={sectionClass} style={{ backgroundColor: theme.bgHex }}>
        <div className="max-w-5xl mx-auto px-6 py-14 sm:py-18 space-y-10">
          <div className="max-w-2xl space-y-3">
            <div
              className="h-1 w-12 rounded-full"
              style={{ backgroundColor: theme.barColor }}
              aria-hidden="true"
            />
            {block.subheading && (
              <p
                className="text-xs font-semibold uppercase tracking-[0.2em]"
                style={{ color: theme.kickerColor }}
              >
                {block.subheading}
              </p>
            )}
            <h2
              className={`text-2xl sm:text-3xl font-bold [text-wrap:balance] ${theme.headingClass}`}
              style={theme.headingStyle}
            >
              {block.heading}
            </h2>
            {block.body && (
              <p
                className={`leading-relaxed [&_a]:underline [&_a]:font-medium [&_a]:underline-offset-2 ${theme.bodyClass} ${bodyAlignClass}`}
                style={theme.bodyStyle}
                dangerouslySetInnerHTML={{ __html: formatInlineRichText(block.body) }}
              />
            )}
          </div>

          {items.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-xl p-10 text-center text-stone-500 text-sm">
              Nenhuma foto adicionada a esta galeria ainda.
            </div>
          ) : (
            <div className={`grid ${colClass} gap-4 sm:gap-5`}>
              {items.map((item, idx) => {
                const useContain =
                  block.imageFit === 'contain' ||
                  (!block.imageFit && /\/assets\/aistudio\/logo_/i.test(item.imageUrl || ''));
                const caption = (item.description || item.title || '').trim();
                return (
                  <figure
                    key={idx}
                    onClick={() => setLightboxIndex(idx)}
                    className="group relative rounded-xl overflow-hidden cursor-pointer border border-stone-900/15 transition-all hover:shadow-md bg-stone-900/10"
                  >
                    <div className="relative w-full aspect-[4/3] overflow-hidden bg-stone-950/5">
                      <BrandImage
                        src={item.imageUrl}
                        alt={caption || `Foto ${idx + 1}`}
                        settings={settings}
                        accent={theme.accentKey}
                        titleFallback={caption || `Foto ${idx + 1}`}
                        className={`absolute inset-0 w-full h-full ${
                          useContain ? 'object-contain p-4' : 'object-cover'
                        } group-hover:scale-[1.03] transition-transform duration-300`}
                      />
                      <span className="absolute right-3 top-3 p-2 rounded-lg bg-stone-900/70 text-white opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                        <Expand className="w-4 h-4" />
                      </span>
                      {caption && (
                        <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-stone-950/80 via-stone-950/40 to-transparent px-4 pt-8 pb-3 text-white">
                          <p className="text-xs sm:text-sm font-medium leading-snug line-clamp-2">
                            {caption}
                          </p>
                        </figcaption>
                      )}
                    </div>
                  </figure>
                );
              })}
            </div>
          )}
        </div>

        <GalleryLightbox
          items={items}
          activeIndex={lightboxIndex}
          settings={settings}
          onChangeIndex={setLightboxIndex}
          onClose={() => setLightboxIndex(null)}
        />
      </section>
    );
  }

  if (block.type === 'logo_strip') {
    const items = block.items || [];
    const effectiveCols = block.columns || 4;
    const colClass =
      effectiveCols === 2
        ? 'grid-cols-2'
        : effectiveCols === 3
          ? 'grid-cols-2 sm:grid-cols-3'
          : effectiveCols === 5
            ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
            : effectiveCols === 6
              ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
              : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4';

    const logoHeightClass =
      block.logoSize === 'sm'
        ? 'max-h-16 sm:max-h-20'
        : block.logoSize === 'lg'
          ? 'max-h-32 sm:max-h-36'
          : block.logoSize === 'xl'
            ? 'max-h-40 sm:max-h-48'
            : 'max-h-24 sm:max-h-28';

    return (
      <section className={sectionClass} style={{ backgroundColor: theme.bgHex }}>
        <div className="max-w-5xl mx-auto px-6 py-12 sm:py-16 space-y-10">
          {(block.subheading || block.heading || block.body) && (
            <div className="max-w-2xl space-y-3">
              <div
                className="h-1 w-12 rounded-full"
                style={{ backgroundColor: theme.barColor }}
                aria-hidden="true"
              />
              {block.subheading && (
                <p
                  className="text-xs font-semibold uppercase tracking-[0.2em]"
                  style={{ color: theme.kickerColor }}
                >
                  {block.subheading}
                </p>
              )}
              {block.heading && (
                <h2
                  className={`text-2xl sm:text-3xl font-bold [text-wrap:balance] ${theme.headingClass}`}
                  style={theme.headingStyle}
                >
                  {block.heading}
                </h2>
              )}
              {block.body && (
                <p
                  className={`leading-relaxed [&_a]:underline [&_a]:font-medium [&_a]:underline-offset-2 ${theme.bodyClass} ${bodyAlignClass}`}
                  style={theme.bodyStyle}
                  dangerouslySetInnerHTML={{ __html: formatInlineRichText(block.body) }}
                />
              )}
            </div>
          )}

          {items.length === 0 ? (
            <div
              className={`border ${theme.borderClass} rounded-xl p-8 text-center text-sm ${theme.mutedClass}`}
              style={theme.mutedStyle}
            >
              Nenhum logo ou apoiador adicionado nesta faixa ainda.
            </div>
          ) : (
            <div className={`grid ${colClass} items-center justify-items-center gap-8 sm:gap-10`}>
              {items.map((item, idx) => {
                const rawLink = (item.linkUrl || '').trim();
                const isExternal = /^https?:\/\//i.test(rawLink);
                const hasImage = Boolean((item.imageUrl || '').trim());
                const caption = (item.description || '').trim();
                const category = (item.meta || '').trim();

                const innerContent = (
                  <>
                    {category && (
                      <span
                        className={`text-[11px] font-semibold uppercase tracking-[0.16em] text-center ${theme.mutedClass}`}
                        style={theme.mutedStyle}
                      >
                        {category}
                      </span>
                    )}
                    <div className="w-full flex items-center justify-center">
                      {hasImage ? (
                        <BrandImage
                          src={item.imageUrl}
                          alt={item.title || `Parceiro ${idx + 1}`}
                          titleFallback={item.title || `Parceiro ${idx + 1}`}
                          className={`${logoHeightClass} w-auto max-w-full object-contain`}
                        />
                      ) : (
                        <span
                          className={`text-base font-semibold text-center leading-snug ${theme.headingClass}`}
                          style={theme.headingStyle}
                        >
                          {item.title || `Parceiro ${idx + 1}`}
                        </span>
                      )}
                    </div>
                    {caption && (
                      <span
                        className={`text-xs leading-snug text-center ${theme.bodyClass}`}
                        style={theme.bodyStyle}
                      >
                        {caption}
                      </span>
                    )}
                  </>
                );

                const itemClass =
                  'w-full flex flex-col items-center justify-center gap-2 transition-opacity';

                if (rawLink && isExternal) {
                  return (
                    <a
                      key={idx}
                      href={rawLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={item.title || rawLink}
                      className={`${itemClass} hover:opacity-80`}
                    >
                      {innerContent}
                    </a>
                  );
                }

                if (rawLink) {
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onAction(rawLink)}
                      title={item.title || rawLink}
                      className={`${itemClass} hover:opacity-80`}
                    >
                      {innerContent}
                    </button>
                  );
                }

                return (
                  <div
                    key={idx}
                    title={item.title || undefined}
                    className={itemClass}
                  >
                    {innerContent}
                  </div>
                );
              })}
            </div>
          )}

          {block.ctaLabel && (
            <div>
              <button
                type="button"
                onClick={() => onAction(block.ctaUrl)}
                className="inline-flex items-center gap-2 text-sm font-semibold hover:underline underline-offset-4"
                style={{ color: theme.kickerColor }}
              >
                <span>{block.ctaLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </section>
    );
  }

  if (block.type === 'video_embed') {
    const mainEmbed = block.videoUrl ? parseVideoEmbedUrl(block.videoUrl) : null;
    const extraVideos = (block.items || [])
      .map((item) => ({
        item,
        parsed: parseVideoEmbedUrl(item.linkUrl || item.imageUrl || ''),
      }))
      .filter((entry) => entry.parsed !== null);

    return (
      <section className={sectionClass} style={{ backgroundColor: theme.bgHex }}>
        <div className="max-w-5xl mx-auto px-6 py-14 sm:py-18 space-y-10">
          <div className="max-w-2xl space-y-3">
            <div
              className="h-1 w-12 rounded-full"
              style={{ backgroundColor: theme.barColor }}
              aria-hidden="true"
            />
            {block.subheading && (
              <p
                className="text-xs font-semibold uppercase tracking-[0.2em]"
                style={{ color: theme.kickerColor }}
              >
                {block.subheading}
              </p>
            )}
            <h2
              className={`text-2xl sm:text-3xl font-bold [text-wrap:balance] ${theme.headingClass}`}
              style={theme.headingStyle}
            >
              {block.heading}
            </h2>
            {block.body && (
              <p
                className={`leading-relaxed [&_a]:underline [&_a]:font-medium [&_a]:underline-offset-2 ${theme.bodyClass} ${bodyAlignClass}`}
                style={theme.bodyStyle}
                dangerouslySetInnerHTML={{ __html: formatInlineRichText(block.body) }}
              />
            )}
          </div>

          {mainEmbed && (
            <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden max-w-4xl">
              <div className="aspect-video w-full bg-stone-950">
                <iframe
                  src={mainEmbed.embedUrl}
                  title={block.heading || 'Vídeo incorporado'}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              </div>
            </div>
          )}

          {extraVideos.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {extraVideos.map(({ item, parsed }, idx) => (
                <div
                  key={idx}
                  className="bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col"
                >
                  <div className="aspect-video w-full bg-stone-950">
                    <iframe
                      src={parsed!.embedUrl}
                      title={item.title || `Vídeo ${idx + 1}`}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      loading="lazy"
                      referrerPolicy="strict-origin-when-cross-origin"
                    />
                  </div>
                  {(item.title || item.description || item.meta) && (
                    <div className="p-5 space-y-1.5">
                      {item.meta && (
                        <p className="text-xs font-medium" style={{ color: theme.cardAccentColor }}>
                          {item.meta}
                        </p>
                      )}
                      {item.title && (
                        <h3 className="text-base font-semibold text-stone-900">{item.title}</h3>
                      )}
                      {item.description && (
                        <p
                          className={`text-sm text-stone-600 leading-relaxed [&_a]:underline [&_a]:font-medium ${getTextAlignClass(item.descriptionAlign)}`}
                          dangerouslySetInnerHTML={{ __html: formatInlineRichText(item.description) }}
                        />
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {!mainEmbed && extraVideos.length === 0 && (
            <div className="bg-white border border-stone-200 rounded-xl p-10 text-center space-y-2 text-stone-500">
              <Video className="w-8 h-8 mx-auto text-stone-300" />
              <p className="text-sm">
                Cole um link válido do YouTube ou Vimeo no editor desta página para exibir o vídeo.
              </p>
            </div>
          )}
        </div>
      </section>
    );
  }

  if (block.type === 'html_embed') {
    return (
      <section className={sectionClass} style={{ backgroundColor: theme.bgHex }}>
        <div className="max-w-5xl mx-auto px-6 py-14 sm:py-18 space-y-6">
          {(block.subheading || block.heading) && (
            <div className="max-w-3xl space-y-3">
              <div
                className="h-1 w-12 rounded-full"
                style={{ backgroundColor: theme.barColor }}
                aria-hidden="true"
              />
              {block.subheading && (
                <p
                  className="text-xs font-semibold uppercase tracking-[0.2em]"
                  style={{ color: theme.kickerColor }}
                >
                  {block.subheading}
                </p>
              )}
              {block.heading && (
                <h2
                  className={`text-2xl sm:text-3xl font-bold [text-wrap:balance] ${theme.headingClass}`}
                  style={theme.headingStyle}
                >
                  {block.heading}
                </h2>
              )}
            </div>
          )}

          {sanitizedHtml ? (
            <div
              className="cms-html-content bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 text-stone-700 leading-relaxed space-y-4 [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:text-stone-900 [&_h4]:text-lg [&_h4]:font-semibold [&_a]:underline [&_a]:text-[var(--cms-accent)] [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-stone-200 [&_th]:bg-stone-50 [&_th]:p-2.5 [&_td]:border [&_td]:border-stone-200 [&_td]:p-2.5 [&_iframe]:w-full [&_iframe]:rounded-xl [&_iframe]:border [&_iframe]:border-stone-200"
              style={{ ['--cms-accent' as string]: theme.cardAccentColor }}
              dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
            />
          ) : (
            <div className="bg-white border border-stone-200 rounded-xl p-8 text-sm text-stone-500">
              Bloco HTML vazio. Edite esta página no Painel CMS para inserir seu conteúdo HTML.
            </div>
          )}
        </div>
      </section>
    );
  }

  if (block.type === 'cta_banner') {
    return (
      <section className={sectionClass} style={{ backgroundColor: theme.bgHex }}>
        <div className="max-w-5xl mx-auto px-6 py-14 sm:py-18">
          <div className="max-w-2xl space-y-4">
            <div
              className="h-1 w-12 rounded-full"
              style={{ backgroundColor: theme.barColor }}
              aria-hidden="true"
            />
            {block.subheading && (
              <p
                className="text-xs font-semibold uppercase tracking-[0.2em]"
                style={{ color: theme.kickerColor }}
              >
                {block.subheading}
              </p>
            )}
            <h2
              className={`text-2xl sm:text-3xl font-bold leading-tight [text-wrap:balance] ${theme.headingClass}`}
              style={theme.headingStyle}
            >
              {block.heading}
            </h2>
            {block.body && (
              <p
                className={`leading-relaxed [&_a]:underline [&_a]:font-medium [&_a]:underline-offset-2 ${theme.bodyClass} ${bodyAlignClass}`}
                style={theme.bodyStyle}
                dangerouslySetInnerHTML={{ __html: formatInlineRichText(block.body) }}
              />
            )}
            {block.ctaLabel && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onAction(block.ctaUrl)}
                  className={`inline-flex items-center gap-2.5 px-6 py-3.5 text-sm font-semibold rounded-xl transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 ${theme.buttonBorderClass}`}
                  style={{
                    backgroundColor: theme.buttonBg,
                    color: theme.buttonText,
                  }}
                >
                  <span>{block.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  if (block.type === 'contact_section') {
    return <ContactBlock block={block} settings={settings} theme={theme} />;
  }

  return null;
};

const HeroImageDisplay: React.FC<{
  src: string;
  alt: string;
  caption?: string;
  variant?: 'side' | 'wide';
  imageSize?: RichTextImageSize;
  onOpenImage?: () => void;
  orderClass?: string;
  mutedClass?: string;
  mutedStyle?: React.CSSProperties;
}> = ({
  src,
  alt,
  caption,
  variant = 'side',
  imageSize = 'auto',
  onOpenImage,
  orderClass = '',
  mutedClass = 'text-stone-500',
  mutedStyle,
}) => {
  const [failed, setFailed] = useState(false);

  React.useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed) return null;

  const cleanCaption = (caption || '').trim();

  const sizeClass =
    variant === 'wide'
      ? imageSize === 'sm'
        ? 'w-auto max-w-xs sm:max-w-sm max-h-[260px]'
        : imageSize === 'md'
          ? 'w-auto max-w-full sm:max-w-lg max-h-[380px]'
          : imageSize === 'original'
            ? 'w-auto h-auto max-w-full'
            : 'w-auto max-w-full max-h-[520px]'
      : imageSize === 'sm'
        ? 'w-auto max-w-[240px] max-h-[220px]'
        : imageSize === 'md'
          ? 'w-auto max-w-full max-h-[340px]'
          : imageSize === 'original'
            ? 'w-auto h-auto max-w-full'
            : 'w-full h-auto max-h-[440px]';

  const imgElement = (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} object-contain mx-auto rounded-2xl transition-transform duration-300 ${
        onOpenImage ? 'group-hover:scale-[1.015]' : ''
      }`}
    />
  );

  const imageWrapper = onOpenImage ? (
    <button
      type="button"
      onClick={onOpenImage}
      className="group relative inline-flex items-center justify-center max-w-full mx-auto rounded-2xl cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/40"
      aria-label={`Ampliar imagem: ${alt}`}
    >
      {imgElement}
      <span
        className="absolute right-3 top-3 p-2 rounded-lg bg-stone-900/70 text-white opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"
        aria-hidden="true"
      >
        <Expand className="w-4 h-4" />
      </span>
    </button>
  ) : (
    imgElement
  );

  if (variant === 'wide') {
    return (
      <figure className="w-full flex flex-col items-center space-y-2">
        {imageWrapper}
        {cleanCaption && (
          <figcaption
            className={`text-xs text-center leading-relaxed ${mutedClass}`}
            style={mutedStyle}
          >
            {cleanCaption}
          </figcaption>
        )}
      </figure>
    );
  }

  return (
    <figure className={`lg:col-span-5 flex flex-col items-center justify-center space-y-2 ${orderClass}`}>
      {imageWrapper}
      {cleanCaption && (
        <figcaption
          className={`text-xs text-center leading-relaxed ${mutedClass}`}
          style={mutedStyle}
        >
          {cleanCaption}
        </figcaption>
      )}
    </figure>
  );
};

const ContactBlock: React.FC<{
  block: PageBlock;
  settings: SiteSettings;
  theme: BlockTheme;
}> = ({ block, settings, theme }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (
      name.trim().length < 2 ||
      email.trim().length < 5 ||
      subject.trim().length < 2 ||
      message.trim().length < 10
    ) {
      setFeedback({
        type: 'error',
        text: 'Preencha todos os campos (a mensagem deve ter ao menos 10 caracteres).',
      });
      return;
    }

    setSubmitting(true);
    try {
      await submitContactMessage({ name, email, subject, message });
      setFeedback({
        type: 'success',
        text: 'Mensagem enviada com sucesso! Nossa equipe responderá em breve.',
      });
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch {
      setFeedback({
        type: 'error',
        text: 'Não foi possível enviar sua mensagem agora. Tente novamente em instantes.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const contactSectionClass = 'border-b border-stone-900/12';
  const bodyAlignClass = getTextAlignClass(block.bodyAlign);

  return (
    <section className={contactSectionClass} style={{ backgroundColor: theme.bgHex }}>
      <div className="max-w-5xl mx-auto px-6 py-14 sm:py-18 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-6">
          <div
            className="h-1 w-12 rounded-full"
            style={{ backgroundColor: theme.barColor }}
            aria-hidden="true"
          />
          {block.subheading && (
            <p
              className="text-xs font-semibold uppercase tracking-[0.2em]"
              style={{ color: theme.kickerColor }}
            >
              {block.subheading}
            </p>
          )}
          <h2
            className={`text-3xl font-bold [text-wrap:balance] ${theme.headingClass}`}
            style={theme.headingStyle}
          >
            {block.heading}
          </h2>
          {block.body && (
            <p
              className={`leading-relaxed [&_a]:underline [&_a]:font-medium [&_a]:underline-offset-2 ${theme.bodyClass} ${bodyAlignClass}`}
              style={theme.bodyStyle}
              dangerouslySetInnerHTML={{ __html: formatInlineRichText(block.body) }}
            />
          )}

          <div
            className={`border-t ${theme.borderClass} pt-6 space-y-4 text-sm ${theme.proseClass}`}
            style={theme.proseStyle}
          >
            {settings.contactEmail && (
              <div className="flex items-center gap-3">
                <Mail className="w-4 h-4 shrink-0" style={{ color: theme.kickerColor }} />
                <span>{settings.contactEmail}</span>
              </div>
            )}
            {settings.contactPhone && (
              <div className="flex items-center gap-3">
                <Phone className="w-4 h-4 shrink-0" style={{ color: theme.kickerColor }} />
                <span className="tabular-nums">{settings.contactPhone}</span>
              </div>
            )}
            {settings.locationText && (
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 shrink-0 mt-0.5" style={{ color: theme.kickerColor }} />
                <span>{settings.locationText}</span>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-6 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="contact-name" className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Seu nome
                </label>
                <input
                  id="contact-name"
                  type="text"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nome completo"
                  className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4A1D51]"
                />
              </div>
              <div>
                <label htmlFor="contact-email" className="block text-xs font-semibold text-stone-700 mb-1.5">
                  E-mail
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  maxLength={120}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@exemplo.org"
                  className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4A1D51]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="contact-subject" className="block text-xs font-semibold text-stone-700 mb-1.5">
                Assunto
              </label>
              <input
                id="contact-subject"
                type="text"
                required
                maxLength={140}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Parceria escolar, oficina, diálogo..."
                className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4A1D51]"
              />
            </div>

            <div>
              <label htmlFor="contact-message" className="block text-xs font-semibold text-stone-700 mb-1.5">
                Mensagem
              </label>
              <textarea
                id="contact-message"
                required
                rows={4}
                maxLength={2000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Conte como podemos colaborar..."
                className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4A1D51]"
              />
            </div>

            {feedback && (
              <div
                className={`flex items-start gap-2.5 p-3.5 rounded-lg text-sm border ${
                  feedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className={`inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-xl transition-opacity hover:opacity-90 disabled:opacity-50 ${theme.buttonBorderClass}`}
              style={{ backgroundColor: theme.buttonBg, color: theme.buttonText }}
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Enviando...' : 'Enviar Mensagem'}</span>
            </button>
          </form>
        </div>
      </div>
    </section>
  );
};
