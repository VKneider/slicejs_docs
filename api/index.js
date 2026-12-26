// api/index.js — server entrypoint.
//
// The framework owns the mechanics (security, static files, bundles, SPA
// fallback, per-route SEO head, real 404). This app only provides the generated
// artifacts: `seo.json` and the sitemap the parser writes from markdown.
//
// Everything this app adds goes between createSliceServer() and start().

import fs from 'node:fs';
import path from 'node:path';

import { createSliceServer } from 'slicejs-web-framework/api/framework/server.js';

const production =
  process.env.NODE_ENV === 'production' || process.argv.includes('--production');
const mode = production ? 'production' : 'development';

const { app, start } = createSliceServer({
  mode,
  seo: {
    // Relative paths resolve inside the deployed public/ folder, so the same
    // config works for src/ in development and dist/ in production.
    manifest: 'seo.json',
    images: 'og/manifest.json'
  }
});

// Security headers (COOP, Permissions-Policy, and strict production CSP).
// Development omits script-src restriction so HMR live-reload injection works.
const PRODUCTION_CSP = [
  "default-src 'self'",
  "script-src 'self' https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://cloudflareinsights.com https://static.cloudflareinsights.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'"
].join('; ');

app.use((req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  if (production) {
    res.setHeader('Content-Security-Policy', PRODUCTION_CSP);
  }
  if (req.path.startsWith('/images/')) {
    res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
  }
  next();
});

// Preload llm.txt once at startup so AI crawlers requesting /llms.txt or /llm.txt
// get an instant in-memory response with zero per-request disk I/O.
let llmTxtContent = null;
try {
  llmTxtContent = fs.readFileSync(path.join(process.cwd(), 'llm.txt'), 'utf8');
} catch {
  // Optional generated artifact
}

app.get(['/llms.txt', '/llm.txt'], (req, res) => {
  if (!llmTxtContent) return res.status(404).type('text/plain').send('Not found');
  res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
  return res.type('text/plain; charset=utf-8').send(llmTxtContent);
});

// The client router matches paths case-insensitively; the SEO manifest is
// exact-match. Send a wrong-case URL to its canonical path instead of a 404.
const manifestPath = path.join(
  process.cwd(),
  production ? 'dist' : 'src',
  'public',
  'seo.json'
);
let canonicalByLower = new Map();
try {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  canonicalByLower = new Map(
    Object.keys(manifest.routes || {}).map((route) => [route.toLowerCase(), route])
  );
} catch {
  // The manifest is generated; a missing one is already reported by the server.
}

app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const target = canonicalByLower.get(req.path.toLowerCase());
  if (!target || target === req.path) return next();
  const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  return res.redirect(301, `${target}${query}`);
});

app.get('/api/status', (req, res) => {
  res.json({
    status: 'ok',
    mode,
    framework: 'Slice.js',
    timestamp: new Date().toISOString()
  });
});

await start();

export default app;
