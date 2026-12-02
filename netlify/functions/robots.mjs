const readEnv = (key) => {
  const netlifyEnv = globalThis.Netlify?.env;
  if (netlifyEnv && typeof netlifyEnv.get === 'function') {
    const val = netlifyEnv.get(key);
    if (val) return val;
  }
  return globalThis.process?.env?.[key] || '';
};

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
  return '';
};

export default async (request) => {
  const origin = resolveOrigin(request);
  const sitemapLine = origin ? `\nSitemap: ${origin}/sitemap.xml\n` : '\nSitemap: /sitemap.xml\n';

  const body = `User-agent: *\nAllow: /\nDisallow: /admin${sitemapLine}`;

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
