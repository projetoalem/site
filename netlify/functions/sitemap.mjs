const readEnv = (key) => {
  const netlifyEnv = globalThis.Netlify?.env;
  if (netlifyEnv && typeof netlifyEnv.get === 'function') {
    const val = netlifyEnv.get(key);
    if (val) return val;
  }
  return globalThis.process?.env?.[key] || '';
};

const escapeXml = (str) =>
  String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const resolveOrigin = (request) => {
  try {
    const rawProto = (request.headers.get('x-forwarded-proto') || '').split(',')[0].trim().toLowerCase();
    const proto = rawProto === 'http' || rawProto === 'https' ? rawProto : 'https';
    const rawHost = (request.headers.get('x-forwarded-host') || request.headers.get('host') || '')
      .split(',')[0]
      .trim()
      .replace(/\/+$/, '');
    if (rawHost && !rawHost.includes('/') && !rawHost.includes('..')) {
      return `${proto}://${rawHost}`;
    }
    const reqUrl = new URL(request.url);
    if (reqUrl.protocol === 'http:' || reqUrl.protocol === 'https:') {
      return reqUrl.origin.replace(/\/+$/, '');
    }
  } catch {
    // fallback below
  }
  const configuredSiteUrl = (readEnv('URL') || readEnv('DEPLOY_PRIME_URL')).trim().replace(/\/+$/, '');
  if (configuredSiteUrl && /^https?:\/\//i.test(configuredSiteUrl)) {
    return configuredSiteUrl;
  }
  return 'https://example.org';
};

const formatLastMod = (rawDate) => {
  if (!rawDate) return '';
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString().slice(0, 10);
};

export default async (request) => {
  const origin = resolveOrigin(request);
  const supabaseUrl = (readEnv('VITE_SUPABASE_URL') || readEnv('SUPABASE_URL'))
    .trim()
    .replace(/\/+$/, '');
  const supabaseAnonKey = (
    readEnv('VITE_SUPABASE_ANON_KEY') || readEnv('SUPABASE_ANON_KEY')
  ).trim();

  let pages = [
    { slug: 'home', updated_at: '' },
    { slug: 'sobre', updated_at: '' },
    { slug: 'contato', updated_at: '' },
  ];

  if (supabaseUrl && supabaseAnonKey) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 7000);
    try {
      const endpoint = `${supabaseUrl}/rest/v1/pages?status=eq.published&show_in_sitemap=eq.true&select=slug,updated_at&order=slug.asc`;
      const response = await fetch(endpoint, {
        method: 'GET',
        headers: {
          apikey: supabaseAnonKey,
          Authorization: `Bearer ${supabaseAnonKey}`,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      if (response.ok) {
        const rows = await response.json();
        if (Array.isArray(rows) && rows.length > 0) {
          pages = rows.filter((r) => typeof r?.slug === 'string' && r.slug.trim());
        }
      }
    } catch (error) {
      console.warn('[sitemap] Fallback para rotas padrão:', error);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  const seenPaths = new Set();
  const entries = [];

  const sortedPages = [...pages].sort((a, b) => {
    if (a.slug === 'home') return -1;
    if (b.slug === 'home') return 1;
    return String(a.slug).localeCompare(String(b.slug));
  });

  for (const page of sortedPages) {
    const cleanSlug = String(page.slug || '').replace(/^\/+|\/+$/g, '');
    if (!cleanSlug || cleanSlug === 'admin') continue;
    const encodedPath =
      cleanSlug === 'home'
        ? '/'
        : `/${cleanSlug
            .split('/')
            .filter(Boolean)
            .map((segment) => encodeURIComponent(segment))
            .join('/')}`;
    if (seenPaths.has(encodedPath)) continue;
    seenPaths.add(encodedPath);

    try {
      const fullLoc = new URL(encodedPath, `${origin}/`).toString();
      entries.push({
        loc: fullLoc,
        lastmod: formatLastMod(page.updated_at),
        changefreq: cleanSlug === 'home' ? 'weekly' : 'monthly',
        priority: cleanSlug === 'home' ? '1.0' : '0.8',
      });
    } catch {
      // skip invalid path
    }
  }

  if (!seenPaths.has('/mapa-do-site')) {
    entries.push({
      loc: new URL('/mapa-do-site', `${origin}/`).toString(),
      lastmod: '',
      changefreq: 'monthly',
      priority: '0.4',
    });
  }

  const xmlBody = entries
    .map((entry) => {
      const lastmodTag = entry.lastmod ? `\n    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : '';
      return `  <url>\n    <loc>${escapeXml(entry.loc)}</loc>${lastmodTag}\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority}</priority>\n  </url>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${xmlBody}\n</urlset>\n`;

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300, s-maxage=900',
    },
  });
};
