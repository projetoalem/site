const readEnv = (key) => {
  const netlifyEnv = globalThis.Netlify?.env;
  if (netlifyEnv && typeof netlifyEnv.get === 'function') {
    const val = netlifyEnv.get(key);
    if (val) return val;
  }
  return globalThis.process?.env?.[key] || '';
};

const resolveOrigin = (request) => {
  const configuredSiteUrl = (readEnv('URL') || readEnv('DEPLOY_PRIME_URL')).trim().replace(/\/+$/, '');
  if (configuredSiteUrl && /^https?:\/\//i.test(configuredSiteUrl)) {
    return configuredSiteUrl;
  }
  try {
    const proto = request.headers.get('x-forwarded-proto') || 'https';
    const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
    if (host) return `${proto}://${host}`;
    return new URL(request.url).origin;
  } catch {
    return '';
  }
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
