import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Mail, MapPin, Phone, X } from 'lucide-react';
import { MenuItem, SiteSettings } from '../types/cms';
import { resolveNavigationTarget } from '../utils/navigation';
import { getVisibleSocialLinks, SocialPlatformIcon } from '../utils/socialLinks';
import { useModalA11y } from '../utils/useModalA11y';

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

const DEVELOPER_EMAIL = 'hugo.cmoreira@hotmail.com';

export const PublicFooter: React.FC<PublicFooterProps> = ({
  settings,
  menus,
  onNavigatePage,
  onOpenAdmin,
}) => {
  const [logoError, setLogoError] = useState(false);
  const [devModalOpen, setDevModalOpen] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    setLogoError(false);
  }, [settings.logoVerticalUrl]);

  const closeDevModal = useCallback(() => setDevModalOpen(false), []);
  useModalA11y(devModalOpen, closeDevModal);

  const footerItems = menus
    .filter((m) => m.location === 'footer' && m.visible)
    .sort((a, b) => a.order - b.order);

  const handleLinkClick = (item: MenuItem) => {
    if (item.linkType === 'external') {
      resolveNavigationTarget(item.target, onNavigatePage, item.openInNewTab);
    } else {
      onNavigatePage(item.target.replace(/^\/+|\/+$/g, '') || 'home');
    }
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(DEVELOPER_EMAIL);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2200);
    } catch {
      // Clipboard API may be unavailable in restricted contexts; mailto link remains available.
    }
  };

  const footerBg = settings.footerColor || '#FFFFFF';
  const footerIsLight = isLightHex(footerBg);
  const surfaceBg = settings.creamColor || '#F5E7D9';
  const surfaceIsLight = isLightHex(surfaceBg);
  const visibleSocialLinks = getVisibleSocialLinks(settings.socialLinks);

  const devModal = devModalOpen ? (
    <div
      className="fixed inset-0 z-[100] bg-stone-950/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={() => setDevModalOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-labelledby="dev-credit-title"
    >
      <div
        className={`relative max-w-sm w-full rounded-2xl shadow-2xl p-6 space-y-4 border ${
          surfaceIsLight ? 'border-stone-900/15 text-stone-900' : 'border-white/20 text-white'
        }`}
        style={{ backgroundColor: surfaceBg }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div
            className="h-1 w-10 rounded-full mt-2"
            style={{ backgroundColor: surfaceIsLight ? settings.primaryColor : '#FFFFFF' }}
            aria-hidden="true"
          />
          <button
            type="button"
            onClick={() => setDevModalOpen(false)}
            className={`p-1.5 rounded-lg border transition-colors ${
              surfaceIsLight
                ? 'border-stone-900/15 text-stone-700 hover:bg-black/5'
                : 'border-white/20 text-white/90 hover:bg-white/10'
            }`}
            aria-label="Fechar caixa de contato"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          <h3 id="dev-credit-title" className="text-base font-bold leading-snug">
            Precisa de um site para apresentar seu projeto, iniciativa ou empresa?
          </h3>
          <p
            className={`text-sm leading-relaxed ${
              surfaceIsLight ? 'text-stone-700' : 'text-white/90'
            }`}
          >
            Entre em contato comigo e faremos acontecer!
          </p>
        </div>

        <div
          className={`pt-3 border-t space-y-2 ${
            surfaceIsLight ? 'border-stone-900/12' : 'border-white/15'
          }`}
        >
          <p className="text-sm font-semibold">Hugo Moreira</p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <a
              href={`mailto:${DEVELOPER_EMAIL}`}
              className="inline-flex items-center gap-1.5 text-xs font-medium underline underline-offset-2 hover:opacity-80 transition-opacity"
              style={{ color: surfaceIsLight ? settings.primaryColor : '#FFFFFF' }}
            >
              <Mail className="w-3.5 h-3.5 shrink-0" />
              <span>{DEVELOPER_EMAIL}</span>
            </a>
            <button
              type="button"
              onClick={handleCopyEmail}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors ${
                surfaceIsLight
                  ? 'border-stone-900/15 text-stone-700 hover:bg-black/5'
                  : 'border-white/20 text-white/90 hover:bg-white/10'
              }`}
            >
              {copiedEmail ? (
                <>
                  <Check className="w-3 h-3" />
                  <span>Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Copiar</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  ) : null;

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
                <a
                  href={`mailto:${settings.contactEmail.trim()}`}
                  className="underline-offset-2 hover:underline break-all"
                >
                  {settings.contactEmail}
                </a>
              </div>
            )}
            {settings.contactPhone && (
              <div className="flex items-center gap-2.5">
                <Phone
                  className="w-4 h-4 shrink-0"
                  style={{ color: footerIsLight ? settings.accentColor : settings.creamColor }}
                />
                <a
                  href={`tel:${settings.contactPhone.replace(/[^\d+]/g, '')}`}
                  className="tabular-nums underline-offset-2 hover:underline"
                >
                  {settings.contactPhone}
                </a>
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
            {visibleSocialLinks.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1.5">
                {visibleSocialLinks.map((social) => (
                  <a
                    key={social.id}
                    href={social.safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm hover:underline underline-offset-2 transition-opacity hover:opacity-80"
                  >
                    <SocialPlatformIcon
                      platform={social.platform}
                      className="w-4 h-4 shrink-0"
                      style={{ color: footerIsLight ? settings.primaryColor : settings.creamColor }}
                    />
                    <span>{social.displayText}</span>
                  </a>
                ))}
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
          className={`max-w-5xl mx-auto px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-3 text-xs ${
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

        <div
          className={`border-t ${
            footerIsLight ? 'border-stone-900/10' : 'border-white/10'
          }`}
        >
          <div
            className={`max-w-5xl mx-auto px-6 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11px] ${
              footerIsLight ? 'text-stone-500' : 'text-white/70'
            }`}
          >
            <div>
              <span>Desenvolvido por </span>
              <button
                type="button"
                onClick={() => setDevModalOpen(true)}
                className={`underline underline-offset-2 font-medium transition-colors ${
                  footerIsLight
                    ? 'text-stone-600 hover:text-stone-900'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                Hugo Moreira
              </button>
            </div>
            <button
              type="button"
              onClick={() => onNavigatePage('mapa-do-site')}
              className={`ml-auto transition-colors ${
                footerIsLight
                  ? 'text-stone-400 hover:text-stone-600'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              Mapa do Site
            </button>
          </div>
        </div>
      </div>

      {typeof document !== 'undefined' && devModal ? createPortal(devModal, document.body) : devModal}
    </footer>
  );
};
