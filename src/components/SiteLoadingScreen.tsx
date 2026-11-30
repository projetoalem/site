import React from 'react';

export interface LoaderPalette {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  tealColor: string;
  creamColor: string;
}

interface SiteLoadingScreenProps {
  palette: LoaderPalette | null;
  forceMotion?: boolean;
}

interface GeometricBandSpec {
  colorIndex: 0 | 1 | 2 | 3;
  alpha: number;
  direction: 'ltr' | 'rtl';
  durationSec: number;
  delaySec: number;
  positionClass: string;
  reducedX: string;
}

const NEUTRAL_PALETTE = ['#57534E', '#78716C', '#A8A29E', '#44403C'] as const;

// Composição assimétrica em parallax: painéis espaçados por toda a tela desde o 1º instante em sobreposição translúcida
const GEOMETRIC_BANDS: ReadonlyArray<GeometricBandSpec> = [
  {
    colorIndex: 0,
    alpha: 0.24,
    direction: 'ltr',
    durationSec: 8.4,
    delaySec: -2.3,
    positionClass: 'top-[4%] h-[34vh] w-[78vw] sm:w-[62vw] rounded-3xl',
    reducedX: '-10vw',
  },
  {
    colorIndex: 3,
    alpha: 0.22,
    direction: 'rtl',
    durationSec: 9.4,
    delaySec: -2.6,
    positionClass: 'bottom-[4%] h-[36vh] w-[82vw] sm:w-[66vw] rounded-3xl',
    reducedX: '48vw',
  },
  {
    colorIndex: 1,
    alpha: 0.45,
    direction: 'ltr',
    durationSec: 5.8,
    delaySec: -3.7,
    positionClass: 'top-[22%] h-[28vh] w-[66vw] sm:w-[52vw] rounded-2xl',
    reducedX: '44vw',
  },
  {
    colorIndex: 2,
    alpha: 0.42,
    direction: 'rtl',
    durationSec: 5.2,
    delaySec: -3.3,
    positionClass: 'top-[46%] h-[26vh] w-[62vw] sm:w-[48vw] rounded-2xl',
    reducedX: '4vw',
  },
  {
    colorIndex: 0,
    alpha: 0.5,
    direction: 'ltr',
    durationSec: 4.2,
    delaySec: -1.7,
    positionClass: 'top-[36%] h-[18vh] w-[52vw] sm:w-[38vw] rounded-2xl',
    reducedX: '20vw',
  },
  {
    colorIndex: 3,
    alpha: 0.46,
    direction: 'rtl',
    durationSec: 4.6,
    delaySec: -0.95,
    positionClass: 'bottom-[18%] h-[16vh] w-[56vw] sm:w-[42vw] rounded-2xl',
    reducedX: '58vw',
  },
];

function hexToRgbaSafe(hex: string, alpha: number): string {
  const clean = (hex || '').trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const SiteLoadingScreen: React.FC<SiteLoadingScreenProps> = ({
  palette,
  forceMotion = false,
}) => {
  const colors = palette
    ? [palette.primaryColor, palette.secondaryColor, palette.accentColor, palette.tealColor]
    : NEUTRAL_PALETTE;

  const backgroundColor = palette ? palette.creamColor || '#FAF8F5' : '#FAF8F5';

  return (
    <div
      className="relative min-h-screen w-full overflow-hidden flex items-center justify-center transition-colors duration-300"
      style={{ backgroundColor }}
      role="status"
      aria-live="polite"
      aria-label="Carregando conteúdo do site"
    >
      <div className="absolute inset-0 pointer-events-none select-none" aria-hidden="true">
        {GEOMETRIC_BANDS.map((band, idx) => {
          const baseColor = colors[band.colorIndex] || NEUTRAL_PALETTE[band.colorIndex];
          return (
            <div
              key={idx}
              className={`absolute left-0 ${band.positionClass} ${
                band.direction === 'ltr' ? 'cms-band-ltr' : 'cms-band-rtl'
              } ${forceMotion ? 'cms-band-force' : ''}`}
              style={
                {
                  backgroundColor: hexToRgbaSafe(baseColor, band.alpha),
                  animationDuration: `${band.durationSec}s`,
                  animationDelay: `${band.delaySec}s`,
                  '--reduced-x': band.reducedX,
                } as React.CSSProperties
              }
            />
          );
        })}
      </div>
      <span className="sr-only">Carregando...</span>
    </div>
  );
};
