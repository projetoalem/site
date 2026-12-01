import DOMPurify from 'dompurify';

export interface ParsedVideoEmbed {
  provider: 'youtube' | 'vimeo';
  id: string;
  embedUrl: string;
}

const TRUSTED_IFRAME_HOSTS = new Set([
  'www.youtube.com',
  'youtube.com',
  'www.youtube-nocookie.com',
  'player.vimeo.com',
  'docs.google.com',
  'www.google.com',
  'maps.google.com',
  'open.spotify.com',
  'w.soundcloud.com',
  'padlet.com',
  'miro.com',
]);

let hooksRegistered = false;

function ensurePurifyHooks() {
  if (hooksRegistered) return;
  hooksRegistered = true;

  DOMPurify.addHook('uponSanitizeElement', (node, data) => {
    if (data.tagName === 'iframe' && node instanceof Element) {
      const src = node.getAttribute('src') || '';
      try {
        const parsed = new URL(src);
        if (parsed.protocol !== 'https:' || !TRUSTED_IFRAME_HOSTS.has(parsed.hostname)) {
          node.parentNode?.removeChild(node);
          return;
        }
      } catch {
        node.parentNode?.removeChild(node);
        return;
      }
      node.removeAttribute('srcdoc');
      node.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      node.setAttribute('loading', 'lazy');
    }
  });

  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node instanceof Element && node.tagName === 'A') {
      const href = node.getAttribute('href') || '';
      if (href && !/^https?:\/\/|^mailto:|^tel:|^\/|^#/i.test(href.trim())) {
        node.removeAttribute('href');
      }
      if (node.getAttribute('target') === '_blank') {
        node.setAttribute('rel', 'noopener noreferrer');
      }
    }
  });
}

export function sanitizeCustomHtml(rawHtml: string): string {
  if (!rawHtml) return '';
  ensurePurifyHooks();
  return DOMPurify.sanitize(rawHtml, {
    ADD_TAGS: ['iframe'],
    ADD_ATTR: [
      'allow',
      'allowfullscreen',
      'frameborder',
      'scrolling',
      'loading',
      'title',
      'target',
      'rel',
      'referrerpolicy',
    ],
    FORBID_TAGS: ['script', 'style', 'object', 'embed', 'form', 'input', 'textarea'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'srcdoc'],
  });
}

export function formatInlineRichText(rawText: string, preserveLineBreaks = true): string {
  if (!rawText) return '';
  ensurePurifyHooks();

  // Transforma atalhos ***negrito+itálico***, **negrito** e *itálico* e e-mails apenas fora de tags HTML (preservando URLs em href)
  let insideAnchor = false;
  const parts = rawText.split(/(<[^>]+>)/g);
  const transformed = parts
    .map((segment, index) => {
      if (index % 2 === 1) {
        if (/^<a(\s|>)/i.test(segment)) insideAnchor = true;
        else if (/^<\/a>/i.test(segment)) insideAnchor = false;
        return segment;
      }
      let next = segment
        .replace(/\*\*\*([^*\n]+?)\*\*\*/g, '<strong><em>$1</em></strong>')
        .replace(/(^|[^*])\*\*([^*\n]+?)\*\*/g, '$1<strong>$2</strong>')
        .replace(
          /(^|[\s(>*])\*([^\s*\n](?:[^*\n]*?[^\s*\n])?)\*(?=$|[\s.,;:!?)<*])/g,
          '$1<em>$2</em>'
        )
        .replace(/\*\*\*([^*\n]+?)\*\*\*/g, '<strong><em>$1</em></strong>')
        .replace(/(^|[^*])\*\*([^*\n]+?)\*\*/g, '$1<strong>$2</strong>');
      if (!insideAnchor) {
        next = next.replace(
          /\b([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b/g,
          '<a href="mailto:$1">$1</a>'
        );
      }
      if (preserveLineBreaks) {
        next = next.replace(/\r?\n/g, '<br />');
      }
      return next;
    })
    .join('');

  return DOMPurify.sanitize(transformed, {
    ALLOWED_TAGS: ['b', 'strong', 'i', 'em', 'u', 'br', 'a'],
    ALLOWED_ATTR: ['href', 'target', 'rel'],
  });
}

export function parseVideoEmbedUrl(rawUrl: string): ParsedVideoEmbed | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

  // YouTube formats: youtube.com/watch?v=ID, youtu.be/ID, youtube.com/shorts/ID, youtube.com/embed/ID
  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    let videoId = '';
    if (parsed.pathname === '/watch') {
      videoId = parsed.searchParams.get('v') || '';
    } else if (parsed.pathname.startsWith('/embed/')) {
      videoId = parsed.pathname.split('/')[2] || '';
    } else if (parsed.pathname.startsWith('/shorts/')) {
      videoId = parsed.pathname.split('/')[2] || '';
    }
    if (/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return {
        provider: 'youtube',
        id: videoId,
        embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
      };
    }
  }

  if (host === 'youtu.be') {
    const videoId = parsed.pathname.replace(/^\/+/, '').split('/')[0] || '';
    if (/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return {
        provider: 'youtube',
        id: videoId,
        embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
      };
    }
  }

  // Vimeo formats: vimeo.com/12345678, player.vimeo.com/video/12345678
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const segments = parsed.pathname.split('/').filter(Boolean);
    const candidate = host === 'player.vimeo.com' && segments[0] === 'video' ? segments[1] : segments[0];
    if (candidate && /^[0-9]{5,15}$/.test(candidate)) {
      return {
        provider: 'vimeo',
        id: candidate,
        embedUrl: `https://player.vimeo.com/video/${candidate}`,
      };
    }
  }

  return null;
}
