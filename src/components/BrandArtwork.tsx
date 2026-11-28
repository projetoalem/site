import React, { useEffect, useState } from 'react';
import { Palette } from 'lucide-react';
import { SiteSettings } from '../types/cms';

interface BrandImageProps {
  src?: string;
  alt: string;
  className?: string;
  settings: SiteSettings;
  accent?: 'purple' | 'magenta' | 'orange' | 'teal' | 'cream';
  titleFallback?: string;
}

export const BrandImage: React.FC<BrandImageProps> = ({
  src,
  alt,
  className = '',
  settings,
  accent = 'purple',
  titleFallback,
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const colorMap: Record<string, string> = {
    purple: settings.primaryColor,
    magenta: settings.secondaryColor,
    orange: settings.accentColor,
    teal: settings.tealColor,
    cream: settings.primaryColor,
  };
  const strokeColor = colorMap[accent] || settings.primaryColor;

  if (!src || failed) {
    return (
      <div
        className={`w-full h-full overflow-hidden flex flex-col items-center justify-center p-4 ${className}`}
        style={{
          background: `linear-gradient(135deg, ${settings.creamColor} 0%, #FFFFFF 55%, ${strokeColor}18 100%)`,
        }}
        role="img"
        aria-label={alt}
      >
        <svg
          viewBox="0 0 240 160"
          className="w-28 h-20 opacity-85 shrink-0"
          aria-hidden="true"
        >
          <path
            d="M20 120 C60 40, 140 20, 215 70"
            fill="none"
            stroke={settings.accentColor}
            strokeWidth="8"
            strokeLinecap="round"
            opacity="0.85"
          />
          <path
            d="M35 135 C85 85, 160 115, 220 50"
            fill="none"
            stroke={settings.secondaryColor}
            strokeWidth="6"
            strokeLinecap="round"
            opacity="0.8"
          />
          <path
            d="M15 95 C70 135, 145 145, 205 110"
            fill="none"
            stroke={settings.tealColor}
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.75"
          />
          <circle cx="120" cy="76" r="24" fill={strokeColor} opacity="0.14" />
        </svg>
        <div className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-stone-600 max-w-full">
          <Palette className="w-3.5 h-3.5 shrink-0" style={{ color: strokeColor }} />
          <span className="truncate max-w-[180px]">{titleFallback || alt}</span>
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

export const HeroEditorialArtwork: React.FC<{
  settings: SiteSettings;
  accentColor?: string;
}> = ({ settings, accentColor }) => {
  const [logoError, setLogoError] = useState(false);
  const highlight = accentColor || settings.primaryColor;

  useEffect(() => {
    setLogoError(false);
  }, [settings.logoFooterUrl]);

  return (
    <div
      className="relative w-full h-full min-h-[340px] lg:min-h-[440px] rounded-2xl overflow-hidden border border-stone-200 flex items-center justify-center p-8 lg:p-12"
      style={{
        background: `radial-gradient(circle at 20% 20%, ${settings.creamColor} 0%, #FFFFFF 65%, ${highlight}18 100%)`,
      }}
    >
      <svg
        viewBox="0 0 500 420"
        className="absolute inset-0 w-full h-full pointer-events-none"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <path
          d="M-20 90 C120 10, 320 20, 480 140"
          fill="none"
          stroke={settings.accentColor}
          strokeWidth="12"
          strokeLinecap="round"
          opacity="0.24"
        />
        <path
          d="M40 360 C160 280, 340 380, 510 240"
          fill="none"
          stroke={highlight}
          strokeWidth="14"
          strokeLinecap="round"
          opacity="0.24"
        />
        <path
          d="M20 260 C140 190, 290 310, 460 190"
          fill="none"
          stroke={settings.secondaryColor}
          strokeWidth="8"
          strokeLinecap="round"
          opacity="0.18"
        />
      </svg>

      <div className="relative z-10 flex flex-col items-center text-center max-w-sm">
        {!logoError && settings.logoFooterUrl ? (
          <img
            src={settings.logoFooterUrl}
            alt={settings.siteName}
            referrerPolicy="no-referrer"
            onError={() => setLogoError(true)}
            className="w-64 sm:w-72 h-auto object-contain drop-shadow-sm"
          />
        ) : (
          <div className="p-8 rounded-full bg-white border border-stone-200">
            <span
              className="font-brush text-4xl font-bold block"
              style={{ color: highlight }}
            >
              {settings.siteName}
            </span>
          </div>
        )}
        <p
          className="mt-6 text-xs font-semibold tracking-[0.22em] uppercase"
          style={{ color: highlight }}
        >
          {settings.subtitle || 'Arte • Cultura • Educação • Diversidade'}
        </p>
      </div>
    </div>
  );
};
