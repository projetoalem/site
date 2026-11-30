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
}

const NEUTRAL_SQUARES = ['#78716C', '#A8A29E', '#D6D3D1', '#57534E'] as const;
const CLOCKWISE_DELAYS_MS = [0, 180, 540, 360] as const;

export const SiteLoadingScreen: React.FC<SiteLoadingScreenProps> = ({ palette }) => {
  const squares = palette
    ? [palette.primaryColor, palette.secondaryColor, palette.accentColor, palette.tealColor]
    : NEUTRAL_SQUARES;

  const backgroundColor = palette ? palette.creamColor || '#FAF8F5' : '#FAF8F5';

  return (
    <div
      className="min-h-screen w-full flex flex-col items-center justify-center p-6 transition-colors duration-300"
      style={{ backgroundColor }}
      role="status"
      aria-live="polite"
      aria-label="Carregando conteúdo do site"
    >
      <div className="grid grid-cols-2 gap-3" aria-hidden="true">
        {squares.map((color, idx) => (
          <span
            key={idx}
            className="block w-6 h-6 rounded-lg border border-black/15 transition-colors duration-300 cms-square-loader"
            style={{
              backgroundColor: color,
              animationDelay: `${CLOCKWISE_DELAYS_MS[idx]}ms`,
            }}
          />
        ))}
      </div>
      <span className="sr-only">Carregando...</span>
    </div>
  );
};
