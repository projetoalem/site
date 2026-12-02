import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      {
        name: 'dev-sitemap-and-robots',
        apply: 'serve',
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            const urlPath = (req.url || '').split('?')[0];
            if (urlPath !== '/sitemap.xml' && urlPath !== '/robots.txt') {
              return next();
            }
            try {
              const protoHeader = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
              const proto = protoHeader === 'https' || protoHeader === 'http' ? protoHeader : 'http';
              const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000')
                .split(',')[0]
                .trim();
              const requestUrl = `${proto}://${hostHeader}${urlPath}`;
              const headers = new Headers();
              Object.entries(req.headers).forEach(([k, v]) => {
                if (typeof v === 'string') headers.set(k, v);
              });
              const webReq = new Request(requestUrl, {method: req.method || 'GET', headers});
              const modPath =
                urlPath === '/sitemap.xml'
                  ? './netlify/functions/sitemap.mjs'
                  : './netlify/functions/robots.mjs';
              const mod = await import(/* @vite-ignore */ modPath);
              const webRes: Response = await mod.default(webReq);
              res.statusCode = webRes.status;
              webRes.headers.forEach((value, key) => res.setHeader(key, value));
              res.end(await webRes.text());
            } catch {
              next();
            }
          });
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
