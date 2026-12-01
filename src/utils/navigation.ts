export function isHttpUrl(rawUrl: string): boolean {
  return /^https?:\/\//i.test((rawUrl || '').trim());
}

export function isDirectSchemeUrl(rawUrl: string): boolean {
  return /^(mailto:|tel:)/i.test((rawUrl || '').trim());
}

export function isExternalHref(rawUrl: string): boolean {
  return isHttpUrl(rawUrl) || isDirectSchemeUrl(rawUrl);
}

export function resolveNavigationTarget(
  rawTarget: string,
  onNavigatePage: (slug: string) => void,
  openInNewTab = true
): void {
  const trimmed = (rawTarget || '').trim();
  if (!trimmed) return;

  if (isHttpUrl(trimmed)) {
    window.open(trimmed, openInNewTab ? '_blank' : '_self', 'noopener,noreferrer');
    return;
  }

  if (isDirectSchemeUrl(trimmed)) {
    window.location.href = trimmed;
    return;
  }

  if (trimmed.startsWith('#')) {
    const id = trimmed.slice(1);
    const el = id ? document.getElementById(id) : null;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
    return;
  }

  onNavigatePage(trimmed.replace(/^\/+|\/+$/g, '') || 'home');
}
