import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { PageBlockSubItem, SiteSettings } from '../types/cms';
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

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/90 backdrop-blur-xs flex flex-col justify-between p-4 sm:p-6 overflow-hidden"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Visualização ampliada da galeria"
    >
      <div
        className="flex items-center justify-between text-white max-w-5xl w-full mx-auto shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-xs text-stone-300 tabular-nums">
          <span>
            Foto {activeIndex + 1} de {items.length}
          </span>
          {current.meta && (
            <>
              <span className="mx-2" aria-hidden="true">
                ·
              </span>
              <span className="text-white font-medium">{current.meta}</span>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
          aria-label="Fechar galeria"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div
        className="flex-1 flex items-center justify-center gap-4 max-w-5xl w-full mx-auto my-4 min-h-0 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {items.length > 1 && (
          <button
            type="button"
            onClick={() => onChangeIndex((activeIndex - 1 + items.length) % items.length)}
            className="hidden sm:inline-flex p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors shrink-0"
            aria-label="Foto anterior"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}

        <div className="flex-1 h-full flex items-center justify-center min-w-0 min-h-0">
          <div className="relative w-full max-w-3xl h-[62vh] sm:h-[68vh] flex items-center justify-center rounded-xl overflow-hidden bg-stone-900 border border-white/10 p-3">
            <BrandImage
              src={current.imageUrl}
              alt={current.title}
              settings={settings}
              accent="purple"
              titleFallback={current.title}
              className="max-h-full max-w-full w-auto h-auto object-contain rounded"
            />
          </div>
        </div>

        {items.length > 1 && (
          <button
            type="button"
            onClick={() => onChangeIndex((activeIndex + 1) % items.length)}
            className="hidden sm:inline-flex p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors shrink-0"
            aria-label="Próxima foto"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}
      </div>

      <div
        className="max-w-3xl w-full mx-auto text-center text-white space-y-1 shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-base sm:text-lg font-semibold">{current.title}</h3>
        {current.description && (
          <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
            {current.description}
          </p>
        )}
        {items.length > 1 && (
          <div className="flex sm:hidden items-center justify-center gap-4 pt-2">
            <button
              type="button"
              onClick={() => onChangeIndex((activeIndex - 1 + items.length) % items.length)}
              className="px-4 py-2 rounded-lg bg-white/10 text-xs font-medium"
            >
              Anterior
            </button>
            <button
              type="button"
              onClick={() => onChangeIndex((activeIndex + 1) % items.length)}
              className="px-4 py-2 rounded-lg bg-white/10 text-xs font-medium"
            >
              Próxima
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
