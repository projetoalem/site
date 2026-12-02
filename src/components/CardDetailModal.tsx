import React from 'react';
import { ArrowRight, ExternalLink, X } from 'lucide-react';
import { SelectedCardDetail, SiteSettings, TextAlignKey } from '../types/cms';
import { isExternalHref, isHttpUrl } from '../utils/navigation';
import { getCardModalTheme } from '../utils/themeResolver';
import { useModalA11y } from '../utils/useModalA11y';
import { BrandImage } from './BrandArtwork';
import { RichTextContent } from './RichTextContent';

function getModalTextAlignClass(align?: TextAlignKey): string {
  if (align === 'center') return 'text-center';
  if (align === 'right') return 'text-right';
  if (align === 'justify') return 'text-justify';
  return 'text-left';
}

interface CardDetailModalProps {
  selection: SelectedCardDetail | null;
  settings: SiteSettings;
  onClose: () => void;
  onNavigatePage?: (slug: string) => void;
}

export const CardDetailModal: React.FC<CardDetailModalProps> = ({
  selection,
  settings,
  onClose,
  onNavigatePage,
}) => {
  useModalA11y(Boolean(selection), onClose);

  if (!selection) return null;

  const { item, block } = selection;
  const modalTheme = getCardModalTheme(block, settings);

  const text = item.fullText || item.description;
  const fullAlign = item.fullText ? item.fullTextAlign : item.descriptionAlign;
  const fullAlignClass = getModalTextAlignClass(fullAlign);
  const descAlignClass = getModalTextAlignClass(item.descriptionAlign);
  const rawLink = (item.linkUrl || '').trim();
  const isExternal = isExternalHref(rawLink);
  const opensNewTab = isHttpUrl(rawLink);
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
        className={`border ${modalTheme.borderClass} backdrop-blur-md rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl`}
        style={{ backgroundColor: modalTheme.bgHex }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`sticky top-0 z-10 backdrop-blur-md border-b ${modalTheme.dividerClass} px-6 py-4 flex items-center justify-between gap-4`}
          style={{ backgroundColor: modalTheme.headerBgHex }}
        >
          <div className="text-xs truncate">
            {item.category || item.meta ? (
              <span className="font-semibold" style={modalTheme.metaStyle}>
                {item.category && item.meta
                  ? `${item.category} · ${item.meta}`
                  : item.category || item.meta}
              </span>
            ) : (
              <span style={modalTheme.metaStyle}>{settings.siteName}</span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-2 rounded-lg border transition-colors shrink-0 ${modalTheme.closeBtnClass}`}
            aria-label="Fechar leitura"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 sm:p-10 space-y-6">
          {item.imageUrl?.trim() && (
            <div className={`aspect-video w-full rounded-xl overflow-hidden border ${modalTheme.dividerClass} bg-stone-950/5`}>
              <BrandImage
                src={item.imageUrl}
                alt={item.title}
                hideWhenEmpty
                loading="eager"
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <header className={`space-y-3 border-b ${modalTheme.dividerClass} pb-6`}>
            <h2
              id="card-modal-title"
              className="text-2xl sm:text-3xl font-bold leading-tight [text-wrap:balance]"
              style={modalTheme.titleStyle}
            >
              {item.title}
            </h2>
            {item.fullText && item.description && (
              <RichTextContent
                text={item.description}
                className={`text-base leading-relaxed ${descAlignClass}`}
                style={modalTheme.metaStyle}
              />
            )}
          </header>

          <RichTextContent
            text={text}
            paragraphPerLine
            className={`leading-[1.8] text-[15px] sm:text-base max-w-prose ${fullAlignClass}`}
            style={modalTheme.bodyStyle}
          />

          {rawLink && (
            <div className={`pt-4 border-t ${modalTheme.dividerClass}`}>
              {isExternal ? (
                <a
                  href={rawLink}
                  target={opensNewTab ? '_blank' : undefined}
                  rel={opensNewTab ? 'noopener noreferrer' : undefined}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl hover:opacity-90 transition-opacity ${modalTheme.buttonBorderClass}`}
                  style={{
                    backgroundColor: modalTheme.buttonBg,
                    color: modalTheme.buttonText,
                  }}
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
                  className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl hover:opacity-90 transition-opacity ${modalTheme.buttonBorderClass}`}
                  style={{
                    backgroundColor: modalTheme.buttonBg,
                    color: modalTheme.buttonText,
                  }}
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
