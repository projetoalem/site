import React from 'react';
import { SocialLinkItem, SocialPlatformKey } from '../types/cms';

export interface SocialPlatformOption {
  key: SocialPlatformKey;
  label: string;
  defaultDisplayText: string;
  placeholderUrl: string;
}

export const SOCIAL_PLATFORM_OPTIONS: SocialPlatformOption[] = [
  {
    key: 'instagram',
    label: 'Instagram',
    defaultDisplayText: 'Instagram',
    placeholderUrl: 'https://instagram.com/suamarca',
  },
  {
    key: 'whatsapp',
    label: 'WhatsApp',
    defaultDisplayText: 'WhatsApp',
    placeholderUrl: 'https://wa.me/5511999999999',
  },
  {
    key: 'facebook',
    label: 'Facebook',
    defaultDisplayText: 'Facebook',
    placeholderUrl: 'https://facebook.com/suamarca',
  },
  {
    key: 'linkedin',
    label: 'LinkedIn',
    defaultDisplayText: 'LinkedIn',
    placeholderUrl: 'https://linkedin.com/company/suamarca',
  },
  {
    key: 'youtube',
    label: 'YouTube',
    defaultDisplayText: 'YouTube',
    placeholderUrl: 'https://youtube.com/@suamarca',
  },
  {
    key: 'tiktok',
    label: 'TikTok',
    defaultDisplayText: 'TikTok',
    placeholderUrl: 'https://tiktok.com/@suamarca',
  },
  {
    key: 'x',
    label: 'X (Twitter)',
    defaultDisplayText: 'X (Twitter)',
    placeholderUrl: 'https://x.com/suamarca',
  },
  {
    key: 'threads',
    label: 'Threads',
    defaultDisplayText: 'Threads',
    placeholderUrl: 'https://threads.net/@suamarca',
  },
  {
    key: 'github',
    label: 'GitHub',
    defaultDisplayText: 'GitHub',
    placeholderUrl: 'https://github.com/suamarca',
  },
  {
    key: 'website',
    label: 'Outro Site/Link',
    defaultDisplayText: 'Site',
    placeholderUrl: 'https://seusite.com.br',
  },
];

const VALID_PLATFORMS = new Set<SocialPlatformKey>(
  SOCIAL_PLATFORM_OPTIONS.map((p) => p.key)
);

export function getSocialPlatformMeta(platform: SocialPlatformKey): SocialPlatformOption {
  return (
    SOCIAL_PLATFORM_OPTIONS.find((p) => p.key === platform) ||
    SOCIAL_PLATFORM_OPTIONS[SOCIAL_PLATFORM_OPTIONS.length - 1]
  );
}

export function sanitizeSocialUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    if (!parsed.hostname || !parsed.hostname.includes('.')) return '';
    return parsed.toString().slice(0, 500);
  } catch {
    return '';
  }
}

export function isValidSocialUrl(raw: unknown): boolean {
  return Boolean(sanitizeSocialUrl(raw));
}

export function sanitizeSocialLinksForDb(raw: unknown): SocialLinkItem[] {
  if (!Array.isArray(raw)) return [];
  const items: SocialLinkItem[] = [];

  for (let i = 0; i < Math.min(raw.length, 20); i += 1) {
    const entry = raw[i];
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Partial<SocialLinkItem>;
    const platform: SocialPlatformKey =
      obj.platform && VALID_PLATFORMS.has(obj.platform) ? obj.platform : 'website';
    const cleanUrl = sanitizeSocialUrl(obj.url);
    const cleanLabel =
      typeof obj.label === 'string' ? obj.label.trim().slice(0, 60) : '';
    const rawId =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
        : '';

    items.push({
      id: rawId || `social-${platform}-${i + 1}`,
      platform,
      url: cleanUrl,
      ...(cleanLabel ? { label: cleanLabel } : {}),
      visible: Boolean(obj.visible),
    });
  }

  return items;
}

export function getVisibleSocialLinks(raw?: SocialLinkItem[]): Array<
  SocialLinkItem & { safeUrl: string; displayText: string }
> {
  if (!Array.isArray(raw)) return [];
  const result: Array<SocialLinkItem & { safeUrl: string; displayText: string }> = [];

  for (const item of raw) {
    if (!item || !item.visible) continue;
    const safeUrl = sanitizeSocialUrl(item.url);
    if (!safeUrl) continue;
    const meta = getSocialPlatformMeta(item.platform);
    const displayText = (item.label || '').trim() || meta.defaultDisplayText;
    result.push({
      ...item,
      safeUrl,
      displayText,
    });
  }

  return result;
}

export function buildPresetSocialLinks(): SocialLinkItem[] {
  const presets: SocialPlatformKey[] = ['instagram', 'whatsapp', 'facebook', 'youtube', 'linkedin'];
  return presets.map((platform, idx) => ({
    id: `social-${platform}-${Date.now()}-${idx}`,
    platform,
    url: '',
    label: '',
    visible: false,
  }));
}

export const SocialPlatformIcon: React.FC<{
  platform: SocialPlatformKey;
  className?: string;
  style?: React.CSSProperties;
}> = ({ platform, className = 'w-4 h-4 shrink-0', style }) => {
  const commonProps = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    style,
    'aria-hidden': true,
  };

  switch (platform) {
    case 'instagram':
      return (
        <svg {...commonProps}>
          <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="0.9" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'whatsapp':
      return (
        <svg {...commonProps}>
          <path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.7-1.2A9 9 0 1 0 12 3Z" />
          <path d="M9.3 8.8c.2-.4.4-.4.6-.4h.5c.2 0 .4.1.5.4l.7 1.6c.1.2.1.4-.1.6l-.5.6c-.1.1-.1.3 0 .5a6.3 6.3 0 0 0 2.7 2.7c.2.1.4.1.5 0l.6-.5c.2-.2.4-.2.6-.1l1.6.7c.3.1.4.3.4.5v.5c0 .3-.2.6-.5.8-.5.3-1.4.4-2.5 0a9.5 9.5 0 0 1-4.8-4.8c-.4-1.1-.3-2 0-2.5Z" />
        </svg>
      );
    case 'facebook':
      return (
        <svg {...commonProps}>
          <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
        </svg>
      );
    case 'linkedin':
      return (
        <svg {...commonProps}>
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <path d="M8 11v5" />
          <path d="M8 8v.01" />
          <path d="M12 16v-5" />
          <path d="M16 16v-3a2 2 0 0 0-4 0" />
        </svg>
      );
    case 'youtube':
      return (
        <svg {...commonProps}>
          <rect x="2.5" y="5" width="19" height="14" rx="4" />
          <polygon points="10,9 16,12 10,15" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg {...commonProps}>
          <path d="M14 4v10.2a3.8 3.8 0 1 1-3-3.7" />
          <path d="M14 4a4.8 4.8 0 0 0 4.5 4.2" />
        </svg>
      );
    case 'x':
      return (
        <svg {...commonProps} fill="currentColor" stroke="none">
          <path
            transform="translate(2.4 2.4) scale(0.8)"
            d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"
          />
        </svg>
      );
    case 'threads':
      return (
        <svg {...commonProps}>
          <path d="M19.2 10.6A7.5 7.5 0 1 0 12 19.5c2.2 0 3.9-.8 5-2" />
          <path d="M15.3 12c0-2.4-1.3-4-3.3-4-1.8 0-3 1.2-3 2.7 0 1.4 1 2.4 2.4 2.4 1.2 0 2.1-.7 2.5-1.7.4 2.2 1.6 3.1 3 3.1 1.6 0 2.6-1.4 2.6-3.4" />
        </svg>
      );
    case 'github':
      return (
        <svg {...commonProps}>
          <path d="M9 19c-4 1.2-4-2-6-2.5m12 4.5v-3.5a3 3 0 0 0-.9-2.3c3-.3 6.1-1.5 6.1-6.5a5 5 0 0 0-1.4-3.5 4.7 4.7 0 0 0-.1-3.5s-1.1-.3-3.6 1.3a12.4 12.4 0 0 0-6.4 0C6.2 1.4 5.1 1.7 5.1 1.7a4.7 4.7 0 0 0-.1 3.5A5 5 0 0 0 3.6 8.7c0 5 3.1 6.2 6.1 6.5a3 3 0 0 0-.9 2.3V21" />
        </svg>
      );
    case 'website':
    default:
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="12" r="9" />
          <path d="M3.6 9h16.8" />
          <path d="M3.6 15h16.8" />
          <path d="M12 3a13.5 13.5 0 0 1 0 18" />
          <path d="M12 3a13.5 13.5 0 0 0 0 18" />
        </svg>
      );
  }
};
