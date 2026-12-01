import React, { useEffect, useState } from 'react';
import { ImageIcon } from 'lucide-react';
import { SiteSettings } from '../types/cms';

interface BrandImageProps {
  src?: string;
  alt: string;
  className?: string;
  settings?: SiteSettings;
  accent?: 'purple' | 'magenta' | 'orange' | 'teal' | 'cream';
  titleFallback?: string;
  hideWhenEmpty?: boolean;
  loading?: 'lazy' | 'eager';
}

export const BrandImage: React.FC<BrandImageProps> = ({
  src,
  alt,
  className = '',
  titleFallback,
  hideWhenEmpty = false,
  loading = 'lazy',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const cleanSrc = (src || '').trim();

  if (!cleanSrc || failed) {
    if (hideWhenEmpty) return null;
    return (
      <div
        className={`w-full h-full overflow-hidden flex flex-col items-center justify-center p-4 bg-stone-100 text-stone-400 ${className}`}
        role="img"
        aria-label={alt}
      >
        <ImageIcon className="w-7 h-7 mb-1.5 opacity-60" aria-hidden="true" />
        <span className="text-xs font-medium text-stone-500 truncate max-w-[180px]">
          {titleFallback || 'Sem imagem'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={cleanSrc}
      alt={alt}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
