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

function buildInlineHtml(rawSegment: string): string {
  let insideAnchor = false;
  const parts = rawSegment.split(/(<[^>]+>)/g);
  return parts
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
      return next;
    })
    .join('');
}

export function formatRichTextHtml(
  rawText: string,
  options: { paragraphPerLine?: boolean } = {}
): string {
  if (!rawText) return '';
  ensurePurifyHooks();

  const { paragraphPerLine = false } = options;
  const lines = rawText.replace(/\r\n/g, '\n').split('\n');
  const htmlChunks: string[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // Skip empty lines between blocks
    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Bullet list lines: "- item", "* item", "• item" with optional leading spaces (2 spaces per level)
    const bulletMatch = line.match(/^([ ]*)([-*•])\s+(.*)$/);
    if (bulletMatch) {
      const listItems: Array<{ level: number; content: string }> = [];
      while (i < lines.length) {
        const m = lines[i].match(/^([ ]*)([-*•])\s+(.*)$/);
        if (!m) break;
        const level = Math.min(2, Math.floor(m[1].length / 2));
        listItems.push({ level, content: buildInlineHtml(m[3]) });
        i += 1;
      }

      // Build nested <ul> structure cleanly
      let listHtml = '';
      let currentLevel = -1;
      for (let idx = 0; idx < listItems.length; idx += 1) {
        const { level, content } = listItems[idx];
        while (currentLevel < level) {
          listHtml += '<ul>';
          currentLevel += 1;
        }
        while (currentLevel > level) {
          listHtml += '</li></ul>';
          currentLevel -= 1;
        }
        if (idx > 0 && listItems[idx - 1].level >= level) {
          listHtml += '</li>';
        }
        listHtml += `<li>${content}`;
      }
      while (currentLevel >= 0) {
        listHtml += '</li></ul>';
        currentLevel -= 1;
      }
      htmlChunks.push(listHtml);
      continue;
    }

    // Indented block lines: "> text", ">> text", ">>> text"
    const indentMatch = line.match(/^(>{1,3})\s*(.*)$/);
    if (indentMatch) {
      const level = indentMatch[1].length;
      const indentedLines: string[] = [];
      while (i < lines.length) {
        const m = lines[i].match(/^(>{1,3})\s*(.*)$/);
        if (!m || m[1].length !== level) break;
        if (m[2].trim()) {
          indentedLines.push(buildInlineHtml(m[2]));
        }
        i += 1;
      }
      if (indentedLines.length > 0) {
        const inner = paragraphPerLine
          ? indentedLines.map((l) => `<p>${l}</p>`).join('')
          : `<p>${indentedLines.join('<br />')}</p>`;
        const open = '<blockquote>'.repeat(level);
        const close = '</blockquote>'.repeat(level);
        htmlChunks.push(`${open}${inner}${close}`);
      }
      continue;
    }

    // Regular text lines
    const plainLines: string[] = [];
    while (i < lines.length) {
      const current = lines[i];
      if (
        !current.trim() ||
        /^([ ]*)([-*•])\s+/.test(current) ||
        /^(>{1,3})\s*/.test(current)
      ) {
        break;
      }
      plainLines.push(buildInlineHtml(current));
      i += 1;
    }

    if (plainLines.length > 0) {
      if (paragraphPerLine) {
        plainLines.forEach((l) => htmlChunks.push(`<p>${l}</p>`));
      } else {
        htmlChunks.push(`<p>${plainLines.join('<br />')}</p>`);
      }
    }
  }

  return DOMPurify.sanitize(htmlChunks.join(''), {
    ALLOWED_TAGS: ['p', 'ul', 'li', 'blockquote', 'b', 'strong', 'i', 'em', 'u', 'br', 'a'],
    ALLOWED_ATTR: ['href', 'target', 'rel'],
  });
}

export function splitRichTextLeadAndTail(rawText: string): { lead: string; tail: string } {
  const lines = (rawText || '').replace(/\r\n/g, '\n').split('\n');
  let firstContentEnd = -1;
  let i = 0;
  while (i < lines.length) {
    if (lines[i].trim()) {
      const isBullet = /^([ ]*)([-*•])\s+/.test(lines[i]);
      if (isBullet) {
        while (i < lines.length && /^([ ]*)([-*•])\s+/.test(lines[i])) {
          i += 1;
        }
        firstContentEnd = i;
      } else {
        firstContentEnd = i + 1;
      }
      break;
    }
    i += 1;
  }
  if (firstContentEnd === -1) {
    return { lead: rawText, tail: '' };
  }
  return {
    lead: lines.slice(0, firstContentEnd).join('\n'),
    tail: lines.slice(firstContentEnd).join('\n'),
  };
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
