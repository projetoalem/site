import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Expand,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  Video,
} from 'lucide-react';
import {
  CmsPage,
  PageBlock,
  RichTextImageSize,
  RichTextVideoSize,
  SelectedCardDetail,
  SiteSettings,
} from '../types/cms';
import {
  parseVideoEmbedUrl,
  sanitizeCustomHtml,
  splitRichTextLeadAndTail,
} from '../utils/mediaAndSanitize';
import { isExternalHref, isHttpUrl, resolveNavigationTarget } from '../utils/navigation';
import { getVisibleSocialLinks, SocialPlatformIcon } from '../utils/socialLinks';
import {
  BlockTheme,
  getBlockTheme,
  getCardTheme,
  getTextAlignClass,
  isDarkHex,
  resolveOverrideHex,
} from '../utils/themeResolver';
import { BrandImage } from './BrandArtwork';
import { GalleryLightbox } from './GalleryLightbox';
import { RichTextContent } from './RichTextContent';

interface PageBlockRendererProps {
  page: CmsPage;
  settings: SiteSettings;
  onNavigatePage: (slug: string) => void;
  onSelectCard: (selection: SelectedCardDetail) => void;
}

export const PageBlockRenderer: React.FC<PageBlockRendererProps> = ({
  page,
  settings,
  onNavigatePage,
  onSelectCard,
}) => {
  const resolveAction = (target: string) => {
    resolveNavigationTarget(target, onNavigatePage, true);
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
  onSelectCard: (selection: SelectedCardDetail) => void;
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
      const cat = (item.category || '').trim();
      if (cat) labels.add(cat);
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
              <RichTextContent
                text={block.body}
                className={`text-base sm:text-lg leading-relaxed ${
                  block.bodyAlign && block.bodyAlign !== 'left' ? 'w-full' : 'max-w-2xl'
                } ${theme.bodyClass} ${bodyAlignClass}`}
                style={theme.bodyStyle}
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
            <HeroImageDisplay
              src={heroImage}
              alt={block.heading || settings.siteName}
              loading="eager"
            />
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
              <RichTextContent
                text={block.body}
                className={`leading-relaxed ${theme.bodyClass} ${bodyAlignClass}`}
                style={theme.bodyStyle}
              />
            )}
          </div>

          <div className={`grid grid-cols-1 ${colClass} gap-5`}>
            {items.map((item, idx) => {
              const topColor = cardTheme.getBarColor(idx);
              const rawLink = (item.linkUrl || '').trim();
              const isExternal = isExternalHref(rawLink);
              const opensNewTab = isHttpUrl(rawLink);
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
                    <h3
                      className={`text-lg font-semibold ${cardTheme.titleClass}`}
                      style={cardTheme.titleStyle}
                    >
                      {item.title}
                    </h3>
                    <RichTextContent
                      text={item.description}
                      className={`text-sm leading-relaxed ${cardTheme.bodyClass} ${getTextAlignClass(item.descriptionAlign)}`}
                      style={cardTheme.bodyStyle}
                    />
                  </div>
                  {rawLink && (
                    <div className={`pt-3 border-t ${cardTheme.dividerClass}`}>
                      {isExternal ? (
                        <a
                          href={rawLink}
                          target={opensNewTab ? '_blank' : undefined}
                          rel={opensNewTab ? 'noopener noreferrer' : undefined}
                          className={
                            block.cardActionStyle === 'button'
                              ? `inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg hover:opacity-90 transition-opacity ${cardTheme.buttonBorderClass}`
                              : 'inline-flex items-center gap-1.5 text-xs font-semibold hover:underline underline-offset-4'
                          }
                          style={
                            block.cardActionStyle === 'button'
                              ? {
                                  backgroundColor: cardTheme.buttonBg,
                                  color: cardTheme.buttonText,
                                }
                              : { color: cardTheme.actionColor }
                          }
                        >
                          <span>{actionLabel}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAction(rawLink)}
                          className={
                            block.cardActionStyle === 'button'
                              ? `inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg hover:opacity-90 transition-opacity ${cardTheme.buttonBorderClass}`
                              : 'inline-flex items-center gap-1.5 text-xs font-semibold hover:underline underline-offset-4'
                          }
                          style={
                            block.cardActionStyle === 'button'
                              ? {
                                  backgroundColor: cardTheme.buttonBg,
                                  color: cardTheme.buttonText,
                                }
                              : { color: cardTheme.actionColor }
                          }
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
                style={{ color: theme.inlineButtonColor }}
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
    const activeFilter =
      !block.hideFilters && cardFilterGroups.includes(selectedMetaFilter)
        ? selectedMetaFilter
        : 'all';
    const filtered =
      activeFilter === 'all'
        ? allItems
        : allItems.filter((it) => (it.category || '').trim() === activeFilter);
    const showFilters = !block.hideFilters && cardFilterGroups.length > 1;
    const activeFilterIndicatorColor =
      resolveOverrideHex(block.barColorKey, settings) ||
      (theme.effectiveIsDarkTextBase && isDarkHex(theme.barColor)
        ? settings.creamColor
        : theme.barColor);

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
        <div className="max-w-5xl mx-auto px-6 py-14 sm:py-18 space-y-8">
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
              <RichTextContent
                text={block.body}
                className={`leading-relaxed ${theme.bodyClass} ${bodyAlignClass}`}
                style={theme.bodyStyle}
              />
            )}
          </div>

          {showFilters && (
            <div
              className={`flex flex-wrap items-center gap-x-6 gap-y-2 border-b ${
                theme.effectiveIsDarkTextBase ? 'border-white/20' : 'border-stone-900/12'
              }`}
              role="tablist"
              aria-label="Filtrar destaques por categoria"
            >
              {(['all', ...cardFilterGroups] as const).map((group) => {
                const isAll = group === 'all';
                const active = activeFilter === group;
                return (
                  <button
                    key={group}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedMetaFilter(group)}
                    className={`relative -mb-px pb-2.5 text-xs sm:text-sm font-semibold tracking-wide transition-opacity whitespace-nowrap shrink-0 border-b-2 ${
                      active
                        ? theme.headingClass
                        : `${theme.mutedClass} border-transparent opacity-80 hover:opacity-100`
                    }`}
                    style={
                      active
                        ? {
                            ...(theme.headingStyle || {}),
                            borderBottomColor: activeFilterIndicatorColor,
                          }
                        : theme.mutedStyle
                    }
                  >
                    {isAll ? 'Todas' : group}
                  </button>
                );
              })}
            </div>
          )}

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
                const isExternal = isExternalHref(rawLink);
                const opensNewTab = isHttpUrl(rawLink);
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
                        onSelectCard({ item, block });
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
                        {(item.category || item.meta) && (
                          <p
                            className={`text-xs font-medium ${cardTheme.metaClass}`}
                            style={cardTheme.metaStyle}
                          >
                            {item.category && item.meta
                              ? `${item.category} · ${item.meta}`
                              : item.category || item.meta}
                          </p>
                        )}
                        <h3
                          className={`text-lg font-semibold leading-snug ${cardTheme.titleClass}`}
                          style={cardTheme.titleStyle}
                        >
                          {item.title}
                        </h3>
                        <RichTextContent
                          text={item.description}
                          className={`text-sm leading-relaxed line-clamp-3 ${cardTheme.bodyClass} ${getTextAlignClass(item.descriptionAlign)}`}
                          style={cardTheme.bodyStyle}
                        />
                      </div>
                      {isInteractive && (
                        <div
                          className={`pt-3 border-t ${cardTheme.dividerClass} flex items-center ${
                            block.cardActionStyle === 'button' ? 'justify-start' : 'justify-end'
                          } text-xs`}
                        >
                          {rawLink && !hasFullText && isExternal ? (
                            <a
                              href={rawLink}
                              target={opensNewTab ? '_blank' : undefined}
                              rel={opensNewTab ? 'noopener noreferrer' : undefined}
                              onClick={(e) => e.stopPropagation()}
                              className={
                                block.cardActionStyle === 'button'
                                  ? `font-semibold inline-flex items-center gap-1.5 px-4 py-2 rounded-lg hover:opacity-90 transition-opacity ${cardTheme.buttonBorderClass}`
                                  : 'font-semibold inline-flex items-center gap-1.5 hover:underline underline-offset-4'
                              }
                              style={
                                block.cardActionStyle === 'button'
                                  ? {
                                      backgroundColor: cardTheme.buttonBg,
                                      color: cardTheme.buttonText,
                                    }
                                  : { color: cardTheme.actionColor }
                              }
                            >
                              <span>{actionLabel}</span>
                              <ExternalLink className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                            </a>
                          ) : (
                            <span
                              className={
                                block.cardActionStyle === 'button'
                                  ? `font-semibold inline-flex items-center gap-1.5 px-4 py-2 rounded-lg transition-opacity ${cardTheme.buttonBorderClass}`
                                  : 'font-semibold inline-flex items-center gap-1.5'
                              }
                              style={
                                block.cardActionStyle === 'button'
                                  ? {
                                      backgroundColor: cardTheme.buttonBg,
                                      color: cardTheme.buttonText,
                                    }
                                  : { color: cardTheme.actionColor }
                              }
                            >
                              <span>{actionLabel}</span>
                              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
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
                style={{ color: theme.inlineButtonColor }}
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
    const rawBody = (block.body || '').trim();
    const sectionImage = (block.imageUrl || '').trim();
    const imagePosition = block.imagePosition || 'right';
    const imageSize = block.imageSize || 'auto';
    const parsedVideo = block.videoUrl ? parseVideoEmbedUrl(block.videoUrl) : null;
    const videoPosition = block.videoPosition || 'right';
    const videoSize = block.videoSize || 'auto';

    type MediaSlot = 'left' | 'right' | 'above' | 'middle' | 'below';
    const slots: Record<MediaSlot, React.ReactNode[]> = {
      left: [],
      right: [],
      above: [],
      middle: [],
      below: [],
    };

    if (sectionImage) {
      const variant =
        imagePosition === 'left' || imagePosition === 'right' ? 'side' : 'wide';
      slots[imagePosition].push(
        <HeroImageDisplay
          key="rich-text-image"
          src={sectionImage}
          alt={block.imageCaption || block.heading || settings.siteName}
          caption={block.imageCaption}
          variant={variant}
          imageSize={imageSize}
          wrapInGridCol={false}
          onOpenImage={() => setLightboxIndex(0)}
          mutedClass={theme.mutedClass}
          mutedStyle={theme.mutedStyle}
        />
      );
    }

    if (parsedVideo) {
      const variant =
        videoPosition === 'left' || videoPosition === 'right' ? 'side' : 'wide';
      slots[videoPosition].push(
        <RichTextVideoDisplay
          key="rich-text-video"
          embedUrl={parsedVideo.embedUrl}
          title={block.videoCaption || block.heading || 'Vídeo incorporado'}
          caption={block.videoCaption}
          variant={variant}
          videoSize={videoSize}
          mutedClass={theme.mutedClass}
          mutedStyle={theme.mutedStyle}
        />
      );
    }

    const hasLeft = slots.left.length > 0;
    const hasRight = slots.right.length > 0;
    const isSideBySide = hasLeft || hasRight;

    const isLargeImageSide =
      Boolean(sectionImage) && (imageSize === 'lg' || imageSize === 'original');
    const isLargeVideoSide = Boolean(parsedVideo) && videoSize === 'lg';
    const leftIsLarge =
      (isLargeImageSide && imagePosition === 'left') ||
      (isLargeVideoSide && videoPosition === 'left');
    const rightIsLarge =
      (isLargeImageSide && imagePosition === 'right') ||
      (isLargeVideoSide && videoPosition === 'right');

    let leftColSpan = 'lg:col-span-5';
    let textColSpan = isSideBySide ? 'lg:col-span-7' : 'max-w-3xl';
    let rightColSpan = 'lg:col-span-5';

    if (hasLeft && hasRight) {
      if (leftIsLarge && rightIsLarge) {
        leftColSpan = 'lg:col-span-4';
        textColSpan = 'lg:col-span-4';
        rightColSpan = 'lg:col-span-4';
      } else if (leftIsLarge) {
        leftColSpan = 'lg:col-span-4';
        textColSpan = 'lg:col-span-5';
        rightColSpan = 'lg:col-span-3';
      } else if (rightIsLarge) {
        leftColSpan = 'lg:col-span-3';
        textColSpan = 'lg:col-span-5';
        rightColSpan = 'lg:col-span-4';
      } else {
        leftColSpan = 'lg:col-span-3';
        textColSpan = 'lg:col-span-6';
        rightColSpan = 'lg:col-span-3';
      }
    } else if (hasLeft) {
      leftColSpan = leftIsLarge ? 'lg:col-span-7' : 'lg:col-span-5';
      textColSpan = leftIsLarge ? 'lg:col-span-5' : 'lg:col-span-7';
    } else if (hasRight) {
      textColSpan = rightIsLarge ? 'lg:col-span-5' : 'lg:col-span-7';
      rightColSpan = rightIsLarge ? 'lg:col-span-7' : 'lg:col-span-5';
    }

    const proseWidthClass =
      block.bodyAlign && block.bodyAlign !== 'left'
        ? 'w-full'
        : !isSideBySide
          ? 'max-w-none'
          : 'max-w-prose';
    const splitBody =
      slots.middle.length > 0
        ? splitRichTextLeadAndTail(rawBody)
        : { lead: rawBody, tail: '' };

    return (
      <section className={sectionClass} style={{ backgroundColor: theme.bgHex }}>
        <div
          className={`max-w-5xl mx-auto px-6 py-14 sm:py-18 ${
            isSideBySide ? 'grid grid-cols-1 lg:grid-cols-12 gap-10 items-center' : ''
          }`}
        >
          <div
            className={`${textColSpan} ${hasLeft ? 'lg:order-2' : ''} space-y-6`}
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

            {slots.above.length > 0 && (
              <div className="space-y-6">{slots.above}</div>
            )}

            {rawBody && (
              <div
                className={`border-t ${theme.borderClass} pt-6 space-y-4 ${proseWidthClass} leading-[1.8] ${theme.proseClass} ${bodyAlignClass}`}
                style={theme.proseStyle}
              >
                <RichTextContent text={splitBody.lead} paragraphPerLine />

                {slots.middle.length > 0 && (
                  <div className="py-3 space-y-6">{slots.middle}</div>
                )}

                {splitBody.tail && (
                  <RichTextContent text={splitBody.tail} paragraphPerLine />
                )}
              </div>
            )}

            {!rawBody && slots.middle.length > 0 && (
              <div className="py-3 space-y-6">{slots.middle}</div>
            )}

            {slots.below.length > 0 && (
              <div className="space-y-6">{slots.below}</div>
            )}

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

          {hasLeft && (
            <div className={`${leftColSpan} lg:order-1 flex flex-col items-center justify-center space-y-6 w-full`}>
              {slots.left}
            </div>
          )}

          {hasRight && (
            <div
              className={`${rightColSpan} ${
                hasLeft ? 'lg:order-3' : 'lg:order-2'
              } flex flex-col items-center justify-center space-y-6 w-full`}
            >
              {slots.right}
            </div>
          )}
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
              <RichTextContent
                text={block.body}
                className={`leading-relaxed ${theme.bodyClass} ${bodyAlignClass}`}
                style={theme.bodyStyle}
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
                <RichTextContent
                  text={block.body}
                  className={`leading-relaxed ${theme.bodyClass} ${bodyAlignClass}`}
                  style={theme.bodyStyle}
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
                const isExternal = isExternalHref(rawLink);
                const opensNewTab = isHttpUrl(rawLink);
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
                      target={opensNewTab ? '_blank' : undefined}
                      rel={opensNewTab ? 'noopener noreferrer' : undefined}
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
                style={{ color: theme.inlineButtonColor }}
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
              <RichTextContent
                text={block.body}
                className={`leading-relaxed ${theme.bodyClass} ${bodyAlignClass}`}
                style={theme.bodyStyle}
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
                        <RichTextContent
                          text={item.description}
                          className={`text-sm text-stone-600 leading-relaxed ${getTextAlignClass(item.descriptionAlign)}`}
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
              <RichTextContent
                text={block.body}
                className={`leading-relaxed ${theme.bodyClass} ${bodyAlignClass}`}
                style={theme.bodyStyle}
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
  wrapInGridCol?: boolean;
  mutedClass?: string;
  mutedStyle?: React.CSSProperties;
  loading?: 'lazy' | 'eager';
}> = ({
  src,
  alt,
  caption,
  variant = 'side',
  imageSize = 'auto',
  onOpenImage,
  orderClass = '',
  wrapInGridCol = true,
  mutedClass = 'text-stone-500',
  mutedStyle,
  loading = 'lazy',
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
          : imageSize === 'lg'
            ? 'w-auto max-w-full sm:max-w-3xl max-h-[640px]'
            : imageSize === 'original'
              ? 'w-auto h-auto max-w-full'
              : 'w-auto max-w-full max-h-[520px]'
      : imageSize === 'sm'
        ? 'w-auto max-w-[240px] max-h-[220px]'
        : imageSize === 'md'
          ? 'w-auto max-w-full sm:max-w-sm max-h-[340px]'
          : imageSize === 'lg'
            ? 'w-full h-auto max-h-[600px]'
            : imageSize === 'original'
              ? 'w-auto h-auto max-w-full'
              : 'w-full h-auto max-h-[440px]';

  const imgElement = (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding="async"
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

  if (variant === 'wide' || !wrapInGridCol) {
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

const RichTextVideoDisplay: React.FC<{
  embedUrl: string;
  title: string;
  caption?: string;
  variant?: 'side' | 'wide';
  videoSize?: RichTextVideoSize;
  mutedClass?: string;
  mutedStyle?: React.CSSProperties;
}> = ({
  embedUrl,
  title,
  caption,
  variant = 'side',
  videoSize = 'auto',
  mutedClass = 'text-stone-500',
  mutedStyle,
}) => {
  const cleanCaption = (caption || '').trim();
  const widthClass =
    variant === 'wide'
      ? videoSize === 'sm'
        ? 'w-full max-w-xs sm:max-w-sm'
        : videoSize === 'md'
          ? 'w-full max-w-full sm:max-w-lg'
          : videoSize === 'lg'
            ? 'w-full max-w-4xl'
            : 'w-full max-w-2xl'
      : videoSize === 'sm'
        ? 'w-full max-w-[260px]'
        : videoSize === 'md'
          ? 'w-full max-w-sm'
          : 'w-full';

  return (
    <figure className="w-full flex flex-col items-center space-y-2">
      <div className={`${widthClass} rounded-2xl overflow-hidden bg-stone-950 shadow-sm aspect-video`}>
        <iframe
          src={embedUrl}
          title={title}
          className="w-full h-full border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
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
  const contactSectionClass = 'border-b border-stone-900/12';
  const bodyAlignClass = getTextAlignClass(block.bodyAlign);
  const visibleSocialLinks = getVisibleSocialLinks(settings.socialLinks);
  const hasContactChannels = Boolean(
    settings.contactEmail ||
      settings.contactPhone ||
      settings.locationText ||
      visibleSocialLinks.length > 0
  );
  const cleanTelHref = settings.contactPhone
    ? `tel:${settings.contactPhone.replace(/[^\d+]/g, '')}`
    : '';
  const surfaceClass = theme.effectiveIsDarkTextBase
    ? theme.isDarkBg
      ? 'bg-white/10 border-white/20'
      : 'bg-stone-950/75 border-white/20'
    : 'bg-white border-stone-200';

  return (
    <section className={contactSectionClass} style={{ backgroundColor: theme.bgHex }}>
      <div
        className={`max-w-5xl mx-auto px-6 py-14 sm:py-18 ${
          hasContactChannels ? 'grid grid-cols-1 lg:grid-cols-12 gap-10 items-start' : ''
        }`}
      >
        <div className={hasContactChannels ? 'lg:col-span-6 space-y-6' : 'max-w-3xl space-y-6'}>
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
            <RichTextContent
              text={block.body}
              className={`leading-relaxed ${theme.bodyClass} ${bodyAlignClass}`}
              style={theme.bodyStyle}
            />
          )}
        </div>

        {hasContactChannels && (
          <div className={`lg:col-span-6 border rounded-2xl p-6 sm:p-8 space-y-5 ${surfaceClass}`}>
            {settings.contactEmail && (
              <div className="flex items-start gap-3.5">
                <Mail className="w-5 h-5 shrink-0 mt-0.5" style={{ color: theme.kickerColor }} />
                <div className="space-y-0.5 min-w-0">
                  <p
                    className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${theme.mutedClass}`}
                    style={theme.mutedStyle}
                  >
                    E-mail
                  </p>
                  <a
                    href={`mailto:${settings.contactEmail.trim()}`}
                    className={`text-sm font-medium underline-offset-2 hover:underline break-all ${theme.headingClass}`}
                    style={theme.headingStyle}
                  >
                    {settings.contactEmail}
                  </a>
                </div>
              </div>
            )}

            {settings.contactPhone && (
              <div
                className={`flex items-start gap-3.5 ${
                  settings.contactEmail ? `border-t ${theme.borderClass} pt-5` : ''
                }`}
              >
                <Phone className="w-5 h-5 shrink-0 mt-0.5" style={{ color: theme.kickerColor }} />
                <div className="space-y-0.5">
                  <p
                    className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${theme.mutedClass}`}
                    style={theme.mutedStyle}
                  >
                    Telefone
                  </p>
                  <a
                    href={cleanTelHref}
                    className={`text-sm font-medium tabular-nums underline-offset-2 hover:underline ${theme.headingClass}`}
                    style={theme.headingStyle}
                  >
                    {settings.contactPhone}
                  </a>
                </div>
              </div>
            )}

            {settings.locationText && (
              <div
                className={`flex items-start gap-3.5 ${
                  settings.contactEmail || settings.contactPhone
                    ? `border-t ${theme.borderClass} pt-5`
                    : ''
                }`}
              >
                <MapPin className="w-5 h-5 shrink-0 mt-0.5" style={{ color: theme.kickerColor }} />
                <div className="space-y-0.5">
                  <p
                    className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${theme.mutedClass}`}
                    style={theme.mutedStyle}
                  >
                    Localização
                  </p>
                  <p className={`text-sm ${theme.proseClass}`} style={theme.proseStyle}>
                    {settings.locationText}
                  </p>
                </div>
              </div>
            )}

            {visibleSocialLinks.length > 0 && (
              <div
                className={`space-y-2.5 ${
                  settings.contactEmail || settings.contactPhone || settings.locationText
                    ? `border-t ${theme.borderClass} pt-5`
                    : ''
                }`}
              >
                <p
                  className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${theme.mutedClass}`}
                  style={theme.mutedStyle}
                >
                  Redes Sociais
                </p>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
                  {visibleSocialLinks.map((social) => (
                    <a
                      key={social.id}
                      href={social.safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-2 text-sm font-medium underline-offset-2 hover:underline transition-opacity hover:opacity-85 ${theme.headingClass}`}
                      style={theme.headingStyle}
                    >
                      <SocialPlatformIcon
                        platform={social.platform}
                        className="w-4 h-4 shrink-0"
                        style={{ color: theme.kickerColor }}
                      />
                      <span>{social.displayText}</span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
