import React, { useEffect, useState } from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';
import { MenuItem, SiteSettings } from '../types/cms';

interface PublicFooterProps {
  settings: SiteSettings;
  menus: MenuItem[];
  onNavigatePage: (slug: string) => void;
  onOpenAdmin: () => void;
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

  return (
    <footer className="bg-white border-t border-stone-200 mt-16">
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
              style={{ color: settings.primaryColor }}
            >
              {settings.siteName}
            </span>
          )}
          <p className="text-sm text-stone-600 leading-relaxed max-w-md">
            {settings.description}
          </p>
          <p
            className="text-xs font-semibold tracking-widest uppercase"
            style={{ color: settings.secondaryColor }}
          >
            {settings.tagline}
          </p>
        </div>

        <div className="md:col-span-3 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-widest text-stone-400">
            Navegação
          </h3>
          <ul className="space-y-2.5">
            {footerItems.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => handleLinkClick(item)}
                  className="text-sm text-stone-700 hover:text-stone-900 hover:underline transition-colors text-left"
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="md:col-span-4 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-widest text-stone-400">
            Contato & Território
          </h3>
          <div className="space-y-2.5 text-sm text-stone-600">
            {settings.contactEmail && (
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 shrink-0" style={{ color: settings.tealColor }} />
                <span>{settings.contactEmail}</span>
              </div>
            )}
            {settings.contactPhone && (
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 shrink-0" style={{ color: settings.accentColor }} />
                <span className="tabular-nums">{settings.contactPhone}</span>
              </div>
            )}
            {settings.locationText && (
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 shrink-0 mt-0.5" style={{ color: settings.secondaryColor }} />
                <span>{settings.locationText}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="border-t border-stone-100 bg-[#FAF8F5]">
        <div className="max-w-5xl mx-auto px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-500">
          <span>
            © {new Date().getFullYear()} {settings.footerText || settings.siteName}
          </span>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="text-[11px] text-stone-400 hover:text-stone-600 transition-colors"
          >
            Área Administrativa
          </button>
        </div>
      </div>
    </footer>
  );
};
