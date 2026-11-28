import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMockApiServer } from './server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

/**
 * Crea un servidor estático que simula exactamente un bucket S3 / CloudFront
 * con cabeceras CORS y Cache-Control diferenciadas (hash inmutable vs TTL corto).
 */
function createStaticBucketServer(distDir, label, enableCors = false) {
  return http.createServer((req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
        'Access-Control-Allow-Headers': '*'
      });
      res.end();
      return;
    }

    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const cleanPath = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    const safePath = path.normalize(cleanPath).replace(/^(\.\.(\/|\\|$))+/, '');
    const fullPath = path.join(distDir, safePath);

    if (!fullPath.startsWith(distDir) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
      res.writeHead(404, {
        'Content-Type': 'application/json; charset=utf-8',
        ...(enableCors ? { 'Access-Control-Allow-Origin': '*' } : {})
      });
      res.end(JSON.stringify({ error: `[${label}] Objeto no encontrado: ${cleanPath}` }));
      return;
    }

    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const isHashedAsset = cleanPath.includes('/assets/');

    const headers = {
      'Content-Type': contentType,
      'Cache-Control': isHashedAsset
        ? 'public, max-age=31536000, immutable'
        : 'no-cache, max-age=0, must-revalidate'
    };

    if (enableCors) {
      headers['Access-Control-Allow-Origin'] = '*';
      headers['Access-Control-Allow-Methods'] = 'GET, HEAD';
    }

    res.writeHead(200, headers);
    fs.createReadStream(fullPath).pipe(res);
  });
}

const apiPort = Number(process.env.API_PORT || 4000);
const shellPort = Number(process.env.SHELL_PORT || 3000);
const editorPort = Number(process.env.EDITOR_PORT || 3001);
const viewerPort = Number(process.env.VIEWER_PORT || 3002);

createMockApiServer().listen(apiPort, () => {
  console.log(`  [API Parte 2]  http://localhost:${apiPort}/dev/todos`);
});

createStaticBucketServer(path.join(ROOT, 'mfe-editor', 'dist'), 'Cuenta B · MFE Editor', true).listen(editorPort, () => {
  console.log(`  [Cuenta AWS B] http://localhost:${editorPort}/todo-editor.js  (CORS + MIME text/javascript)`);
});

createStaticBucketServer(path.join(ROOT, 'mfe-viewer', 'dist'), 'Cuenta AWS C · MFE Viewer', true).listen(viewerPort, () => {
  console.log(`  [Cuenta AWS C] http://localhost:${viewerPort}/todo-viewer.js  (CORS + MIME text/javascript)`);
});

createStaticBucketServer(path.join(ROOT, 'shell', 'dist'), 'Cuenta AWS A · Shell', false).listen(shellPort, () => {
  console.log(`  [Cuenta AWS A] http://localhost:${shellPort}                 (Shell Anfitrión)\n`);
});
