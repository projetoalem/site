import React, { useEffect, useState } from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';
import { MenuItem, SiteSettings } from '../types/cms';

interface PublicFooterProps {
  settings: SiteSettings;
  menus: MenuItem[];
  onNavigatePage: (slug: string) => void;
  onOpenAdmin: () => void;
}

function isLightHex(hex: string): boolean {
  const clean = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return true;
  const rgb = [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  const lum = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  return lum > 0.36;
}

export const PublicFooter: React.FC<PublicFooterProps> = ({
  settings,
  menus,
  onNavigatePage,
  onOpenAdmin,
}) => {
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    setLogoError(false);
  }, [settings.logoVerticalUrl]);
  const footerItems = menus
    .filter((m) => m.location === 'footer' && m.visible)
    .sort((a, b) => a.order - b.order);

  const handleLinkClick = (item: MenuItem) => {
    if (item.linkType === 'external') {
      const targetUrl = item.target.trim();
      if (/^https?:\/\//i.test(targetUrl)) {
        window.open(targetUrl, item.openInNewTab ? '_blank' : '_self', 'noopener,noreferrer');
      }
    } else {
      onNavigatePage(item.target.replace(/^\//, '') || 'home');
    }
  };

  const footerBg = settings.footerColor || '#FFFFFF';
  const footerIsLight = isLightHex(footerBg);

  return (
    <footer
      className={`relative z-10 border-t ${
        footerIsLight ? 'border-stone-200' : 'border-white/15'
      }`}
      style={{ backgroundColor: footerBg }}
    >
      <div className="max-w-5xl mx-auto px-6 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
        <div className="md:col-span-5 space-y-4">
          {!logoError && settings.logoVerticalUrl ? (
            <img
              src={settings.logoVerticalUrl}
              alt={settings.siteName}
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="h-20 w-auto object-contain"
            />
          ) : (
            <span
              className="font-brush text-3xl font-bold block"
              style={{ color: footerIsLight ? settings.primaryColor : '#FFFFFF' }}
            >
              {settings.siteName}
            </span>
          )}
          <p
            className={`text-sm leading-relaxed max-w-md ${
              footerIsLight ? 'text-stone-600' : 'text-white/85'
            }`}
          >
            {settings.description}
          </p>
          <p
            className="text-xs font-semibold tracking-widest uppercase"
            style={{ color: footerIsLight ? settings.secondaryColor : settings.creamColor }}
          >
            {settings.tagline}
          </p>
        </div>

        <div className="md:col-span-3 space-y-3">
          <h3
            className={`text-xs font-semibold uppercase tracking-widest ${
              footerIsLight ? 'text-stone-400' : 'text-white/60'
            }`}
          >
            Navegação
          </h3>
          <ul className="space-y-2.5">
            {footerItems.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => handleLinkClick(item)}
                  className={`text-sm hover:underline transition-colors text-left ${
                    footerIsLight
                      ? 'text-stone-700 hover:text-stone-900'
                      : 'text-white/90 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="md:col-span-4 space-y-3">
          <h3
            className={`text-xs font-semibold uppercase tracking-widest ${
              footerIsLight ? 'text-stone-400' : 'text-white/60'
            }`}
          >
            Contato & Território
          </h3>
          <div
            className={`space-y-2.5 text-sm ${
              footerIsLight ? 'text-stone-600' : 'text-white/85'
            }`}
          >
            {settings.contactEmail && (
              <div className="flex items-center gap-2.5">
                <Mail
                  className="w-4 h-4 shrink-0"
                  style={{ color: footerIsLight ? settings.tealColor : settings.creamColor }}
                />
                <span>{settings.contactEmail}</span>
              </div>
            )}
            {settings.contactPhone && (
              <div className="flex items-center gap-2.5">
                <Phone
                  className="w-4 h-4 shrink-0"
                  style={{ color: footerIsLight ? settings.accentColor : settings.creamColor }}
                />
                <span className="tabular-nums">{settings.contactPhone}</span>
              </div>
            )}
            {settings.locationText && (
              <div className="flex items-start gap-2.5">
                <MapPin
                  className="w-4 h-4 shrink-0 mt-0.5"
                  style={{ color: footerIsLight ? settings.secondaryColor : settings.creamColor }}
                />
                <span>{settings.locationText}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div
        className={`border-t ${
          footerIsLight ? 'border-stone-200/80 bg-black/[0.03]' : 'border-white/15 bg-black/15'
        }`}
      >
        <div
          className={`max-w-5xl mx-auto px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs ${
            footerIsLight ? 'text-stone-500' : 'text-white/75'
          }`}
        >
          <span>
            © {new Date().getFullYear()} {settings.footerText || settings.siteName}
          </span>
          <button
            type="button"
            onClick={onOpenAdmin}
            className={`text-[11px] transition-colors ${
              footerIsLight
                ? 'text-stone-400 hover:text-stone-600'
                : 'text-white/65 hover:text-white'
            }`}
          >
            Área Administrativa
          </button>
        </div>
      </div>
    </footer>
  );
};
