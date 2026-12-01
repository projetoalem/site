import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { PageBlockSubItem, SiteSettings } from '../types/cms';
import { formatInlineRichText } from '../utils/mediaAndSanitize';
import { useModalA11y } from '../utils/useModalA11y';
import { BrandImage } from './BrandArtwork';

interface GalleryLightboxProps {
  items: PageBlockSubItem[];
  activeIndex: number | null;
  settings: SiteSettings;
  onChangeIndex: (index: number) => void;
  onClose: () => void;
}

export const GalleryLightbox: React.FC<GalleryLightboxProps> = ({
  items,
  activeIndex,
  settings,
  onChangeIndex,
  onClose,
}) => {
  const isOpen = activeIndex !== null && activeIndex >= 0 && activeIndex < items.length;
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  useModalA11y(isOpen);

  useEffect(() => {
    if (!isOpen || activeIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onChangeIndex((activeIndex + 1) % items.length);
      if (e.key === 'ArrowLeft') onChangeIndex((activeIndex - 1 + items.length) % items.length);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, activeIndex, items.length, onChangeIndex, onClose]);

  if (!isOpen || activeIndex === null) return null;

  const current = items[activeIndex];
  const caption = (current.description || current.title || '').trim();
  const hasSeparateTitle = Boolean(current.title?.trim() && current.description?.trim());

  const goPrev = () => onChangeIndex((activeIndex - 1 + items.length) % items.length);
  const goNext = () => onChangeIndex((activeIndex + 1) % items.length);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (items.length <= 1 || e.touches.length !== 1) return;
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (items.length <= 1 || touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  const lightboxNode = (
    <div
      className="fixed inset-0 z-[100] bg-white/30 backdrop-blur-[3px] flex flex-col justify-between p-4 pb-12 sm:p-8 overflow-hidden"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Visualização ampliada da galeria"
    >
      <div
        className="flex items-center justify-between max-w-5xl w-full mx-auto shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-3 py-1.5 rounded-full bg-white/90 border border-stone-900/15 shadow-xs text-xs font-medium text-stone-700 tabular-nums">
          <span>
            {items.length > 1
              ? `Foto ${activeIndex + 1} de ${items.length}`
              : 'Imagem ampliada'}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-full bg-white/90 hover:bg-white text-stone-700 border border-stone-900/15 shadow-xs transition-colors"
          aria-label={items.length > 1 ? 'Fechar galeria' : 'Fechar imagem'}
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div
        className="relative flex-1 flex items-center justify-center gap-3 sm:gap-6 max-w-6xl w-full mx-auto my-3 sm:my-4 min-h-0 overflow-hidden"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {items.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goPrev();
            }}
            className="hidden sm:inline-flex p-3 rounded-full bg-white/90 hover:bg-white text-stone-700 border border-stone-900/15 shadow-sm transition-colors shrink-0"
            aria-label="Foto anterior"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        <div
          className="relative flex-1 h-full flex flex-col items-center justify-center min-w-0 min-h-0"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <div className="w-full max-w-full flex flex-col items-center justify-center min-h-0">
            <BrandImage
              src={current.imageUrl}
              alt={caption || `Foto ${activeIndex + 1}`}
              settings={settings}
              titleFallback={caption || `Foto ${activeIndex + 1}`}
              loading="eager"
              className="max-h-[64vh] sm:max-h-[72vh] max-w-full w-auto h-auto object-contain rounded-xl shadow-2xl border border-stone-900/15 bg-stone-950/5"
            />
            {items.length > 1 && (
              <div
                className="flex sm:hidden items-center justify-between w-full max-w-sm pt-2.5 px-1"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={goPrev}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/90 active:bg-white text-stone-800 border border-stone-900/15 shadow-sm text-xs font-medium transition-colors"
                  aria-label="Foto anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Anterior</span>
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/90 active:bg-white text-stone-800 border border-stone-900/15 shadow-sm text-xs font-medium transition-colors"
                  aria-label="Próxima foto"
                >
                  <span>Próxima</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {items.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goNext();
            }}
            className="hidden sm:inline-flex p-3 rounded-full bg-white/90 hover:bg-white text-stone-700 border border-stone-900/15 shadow-sm transition-colors shrink-0"
            aria-label="Próxima foto"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      <div
        className="max-w-3xl w-full mx-auto text-center text-stone-800 space-y-2 shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        {(hasSeparateTitle || caption) && (
          <div className="inline-block px-4 py-2 rounded-xl bg-white/90 border border-stone-900/15 shadow-xs space-y-1">
            {hasSeparateTitle ? (
              <>
                <h3 className="text-base sm:text-lg font-semibold text-stone-900">
                  {current.title}
                </h3>
                <p
                  className="text-xs sm:text-sm text-stone-600 leading-relaxed [&_a]:underline [&_a]:font-medium"
                  dangerouslySetInnerHTML={{ __html: formatInlineRichText(current.description) }}
                />
              </>
            ) : (
              caption && (
                <p
                  className="text-sm sm:text-base text-stone-800 font-medium leading-relaxed [&_a]:underline [&_a]:font-medium"
                  dangerouslySetInnerHTML={{ __html: formatInlineRichText(caption) }}
                />
              )
            )}
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(lightboxNode, document.body) : lightboxNode;
};
