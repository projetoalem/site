import DOMPurify from 'dompurify';

const TRUSTED_IFRAME_HOSTS = new Set([
  'www.youtube.com',
  'youtube.com',
  'www.youtube-nocookie.com',
  'player.vimeo.com',
  'docs.google.com',
  'www.google.com',
  'open.spotify.com',
  'w.soundcloud.com',
  'codepen.io',
]);

let hookRegistered = false;

function ensurePurifyHook() {
  if (hookRegistered) return;
  hookRegistered = true;

  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A') {
      const href = node.getAttribute('href') || '';
      if (!isSafeNavigationUrl(href)) {
        node.removeAttribute('href');
      }
      if (node.getAttribute('target') === '_blank') {
        node.setAttribute('rel', 'noopener noreferrer');
      }
    }

    if (node.tagName === 'IFRAME') {
      const src = node.getAttribute('src') || '';
      try {
        const parsed = new URL(src);
        if (parsed.protocol !== 'https:' || !TRUSTED_IFRAME_HOSTS.has(parsed.hostname)) {
          node.parentNode?.removeChild(node);
          return;
        }
        node.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
        node.setAttribute('loading', 'lazy');
      } catch {
        node.parentNode?.removeChild(node);
      }
    }
  });
}

export function isSafeNavigationUrl(rawUrl: string): boolean {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) return true;
  if (!trimmed.includes(':')) return true; // Relative slug like "contato"
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:'
    );
  } catch {
    return false;
  }
}

export function sanitizeHtmlBlock(rawHtml: string): string {
  ensurePurifyHook();
  return DOMPurify.sanitize(rawHtml || '', {
    ALLOWED_TAGS: [
      'p',
      'br',
      'strong',
      'em',
      'b',
      'i',
      'u',
      's',
      'h1',
      'h2',
      'h3',
      'h4',
      'ul',
      'ol',
      'li',
      'blockquote',
      'pre',
      'code',
      'hr',
      'a',
      'img',
      'table',
      'thead',
      'tbody',
      'tr',
      'th',
      'td',
      'div',
      'span',
      'figure',
      'figcaption',
      'iframe',
    ],
    ALLOWED_ATTR: [
      'href',
      'target',
      'rel',
      'src',
      'alt',
      'title',
      'width',
      'height',
      'class',
      'allowfullscreen',
      'frameborder',
      'loading',
      'referrerpolicy',
      'allow',
    ],
    FORBID_TAGS: ['script', 'style', 'object', 'embed', 'form', 'input'],
  });
}

export interface ParsedVideoEmbed {
  provider: 'youtube' | 'vimeo';
  embedUrl: string;
}

export function parseVideoEmbedUrl(rawUrl: string): ParsedVideoEmbed | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;

    const host = url.hostname.replace(/^www\./, '').toLowerCase();

    // YouTube formats: watch?v=, youtu.be/, shorts/, embed/
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      let id = url.searchParams.get('v') || '';
      if (!id && url.pathname.startsWith('/embed/')) {
        id = url.pathname.split('/')[2] || '';
      } else if (!id && url.pathname.startsWith('/shorts/')) {
        id = url.pathname.split('/')[2] || '';
      }
      if (/^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
        return {
          provider: 'youtube',
          embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0`,
        };
      }
    }

    if (host === 'youtu.be') {
      const id = url.pathname.replace(/^\//, '').split('/')[0] || '';
      if (/^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
        return {
          provider: 'youtube',
          embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0`,
        };
      }
    }

    // Vimeo formats: vimeo.com/123456 or player.vimeo.com/video/123456
    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const segments = url.pathname.split('/').filter(Boolean);
      const numericId = segments.find((s) => /^\d{5,15}$/.test(s));
      if (numericId) {
        return {
          provider: 'vimeo',
          embedUrl: `https://player.vimeo.com/video/${numericId}`,
        };
      }
    }

    return null;
  } catch {
    return null;
  }
}
