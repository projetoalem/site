import React, { useEffect } from 'react';
import { ArrowRight, ExternalLink, X } from 'lucide-react';
import { PageBlockSubItem, SiteSettings, TextAlignKey } from '../types/cms';
import { formatInlineRichText } from '../utils/mediaAndSanitize';
import { BrandImage } from './BrandArtwork';

function getModalTextAlignClass(align?: TextAlignKey): string {
  if (align === 'center') return 'text-center';
  if (align === 'right') return 'text-right';
  if (align === 'justify') return 'text-justify';
  return 'text-left';
}

interface CardDetailModalProps {
  item: PageBlockSubItem | null;
  settings: SiteSettings;
  onClose: () => void;
  onNavigatePage?: (slug: string) => void;
}

export const CardDetailModal: React.FC<CardDetailModalProps> = ({
  item,
  settings,
  onClose,
  onNavigatePage,
}) => {
  useEffect(() => {
    if (!item) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [item, onClose]);

  if (!item) return null;

  const text = item.fullText || item.description;
  const paragraphs = text.split(/\n+/).filter(Boolean);
  const fullAlign = item.fullText ? item.fullTextAlign : item.descriptionAlign;
  const fullAlignClass = getModalTextAlignClass(fullAlign);
  const descAlignClass = getModalTextAlignClass(item.descriptionAlign);
  const useDropCapFirst = !fullAlign || fullAlign === 'left' || fullAlign === 'justify';
  const rawLink = (item.linkUrl || '').trim();
  const isExternal = /^https?:\/\//i.test(rawLink);
  const actionLabel = (item.linkLabel || '').trim() || 'Acessar';

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="card-modal-title"
    >
      <article
        className="bg-white border border-stone-200 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-xs border-b border-stone-100 px-6 py-4 flex items-center justify-between gap-4">
          <div className="text-xs text-stone-500 truncate">
            {item.meta ? (
              <span className="font-semibold text-stone-800">{item.meta}</span>
            ) : (
              <span>{settings.siteName}</span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-50 hover:text-stone-900 shrink-0"
            aria-label="Fechar leitura"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 sm:p-10 space-y-6">
          {item.imageUrl?.trim() && (
            <div className="aspect-video w-full rounded-xl overflow-hidden border border-stone-200 bg-stone-50">
              <BrandImage
                src={item.imageUrl}
                alt={item.title}
                hideWhenEmpty
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <header className="space-y-3 border-b border-stone-200 pb-6">
            <h2
              id="card-modal-title"
              className="text-2xl sm:text-3xl font-bold text-stone-900 leading-tight [text-wrap:balance]"
            >
              {item.title}
            </h2>
            {item.fullText && item.description && (
              <p
                className={`text-base text-stone-600 leading-relaxed [&_a]:underline [&_a]:font-medium [&_a]:underline-offset-2 ${descAlignClass}`}
                dangerouslySetInnerHTML={{ __html: formatInlineRichText(item.description) }}
              />
            )}
          </header>

          <div
            className={`space-y-4 text-stone-700 leading-[1.8] text-[15px] sm:text-base max-w-prose [&_a]:underline [&_a]:font-medium [&_a]:underline-offset-2 ${fullAlignClass}`}
          >
            {paragraphs.map((p, idx) => (
              <p
                key={idx}
                className={
                  idx === 0 && useDropCapFirst
                    ? 'first-letter:text-4xl first-letter:font-bold first-letter:float-left first-letter:mr-2.5 first-letter:leading-none'
                    : ''
                }
                dangerouslySetInnerHTML={{ __html: formatInlineRichText(p, false) }}
              />
            ))}
          </div>

          {rawLink && (
            <div className="pt-4 border-t border-stone-200">
              {isExternal ? (
                <a
                  href={rawLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white rounded-xl hover:opacity-90 transition-opacity"
                  style={{ backgroundColor: settings.primaryColor }}
                >
                  <span>{actionLabel}</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigatePage?.(rawLink.replace(/^\//, '') || 'home');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white rounded-xl hover:opacity-90 transition-opacity"
                  style={{ backgroundColor: settings.primaryColor }}
                >
                  <span>{actionLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
        </div>
      </article>
    </div>
  );
};
