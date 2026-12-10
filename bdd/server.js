/**
 * Serveur Skills Matrix — aucune dépendance (node:http).
 * - Sert index.html, css/ et js/ (liste blanche : rien d'autre de la racine n'est public)
 * - Relaie /pb/* vers PocketBase (temps réel SSE compris), ce qui évite tout souci de CORS
 * - Routes /api/* : liens de partage et écritures réservées au serveur (voir api.js)
 *
 * Lancement : `npm start` (bdd/start.mjs démarre PocketBase puis ce serveur), ou `node bdd/server.js`
 * si PocketBase tourne déjà. Variables : PORT (5500), PB_PORT (8140), HOST (0.0.0.0), PB_TOKEN, SHARES_FILE.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { matchRoute } = require('./api');

const PORT = parseInt(process.env.PORT || '5500', 10);
const PB_PORT = parseInt(process.env.PB_PORT || '8140', 10);
const HOST = process.env.HOST || '0.0.0.0';
const ROOT_DIR = path.join(__dirname, '..');
const MAX_BODY = 2 * 1024 * 1024; // un modèle d'équipe complet tient largement en 2 Mo

// Liste blanche : servir la racine exposerait bdd/shares.json (jetons), le code du serveur et les
// modèles d'équipe locaux (templates/*.local.json). Un nouveau dossier public s'ajoute ici, exprès.
const PUBLIC_DIRS = ['css', 'js'];

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.md': 'text/markdown; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2',
};

function sendJson(res, status, payload) {
    const body = JSON.stringify(payload);
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) });
    res.end(body);
}

/**
 * Stream a file, with Last-Modified / 304 support.
 * @returns {boolean} false when the file does not exist
 */
function sendFile(req, res, filePath) {
    let stat;
    try { stat = fs.statSync(filePath); } catch { return false; }
    if (!stat.isFile()) return false;

    const lastModified = stat.mtime.toUTCString();
    if (req.headers['if-modified-since'] === lastModified) {
        res.writeHead(304);
        res.end();
        return true;
    }
    res.writeHead(200, {
        'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
        'Content-Length': stat.size,
        'Last-Modified': lastModified,
        'Cache-Control': 'public, max-age=0',
        'X-Content-Type-Options': 'nosniff',
    });
    if (req.method === 'HEAD') res.end();
    else fs.createReadStream(filePath).pipe(res);
    return true;
}

/** Static files from the whitelist, then the SPA fallback (hash navigation). */
function serveStatic(req, res, pathname) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 404, { error: 'Introuvable' });

    const [, top] = pathname.split('/');
    if (PUBLIC_DIRS.includes(top)) {
        const base = path.join(ROOT_DIR, top);
        const filePath = path.normalize(path.join(ROOT_DIR, pathname));
        // Garde contre ../ : le fichier doit rester DANS le dossier public
        if (filePath.startsWith(base + path.sep) && sendFile(req, res, filePath)) return undefined;
        res.writeHead(404);
        return res.end();
    }
    // Une adresse de fichier inconnue répond 404 ; le reste est l'application (index.html)
    if (path.extname(pathname)) {
        res.writeHead(404);
        return res.end();
    }
    if (!sendFile(req, res, path.join(ROOT_DIR, 'index.html'))) sendJson(res, 500, { error: 'index.html introuvable' });
    return undefined;
}

/** Transparent proxy /pb/* → PocketBase (headers kept, so the realtime SSE stream works). */
function proxyToPocketBase(req, res) {
    const proxy = http.request(
        {
            hostname: '127.0.0.1',
            port: PB_PORT,
            path: req.url.slice('/pb'.length) || '/',
            method: req.method,
            headers: { ...req.headers, host: `127.0.0.1:${PB_PORT}` },
        },
        (pbRes) => {
            res.writeHead(pbRes.statusCode, pbRes.headers);
            pbRes.pipe(res);
        },
    );
    proxy.on('error', () => {
        if (!res.headersSent) sendJson(res, 502, { error: 'PocketBase inaccessible. Lancez l\'application avec « npm start ».' });
    });
    req.pipe(proxy);
}

/** Read and parse a JSON request body (empty body = {}). */
function readJsonBody(req) {
    return new Promise((resolve, reject) => {
        let size = 0;
        const chunks = [];
        req.on('data', (chunk) => {
            size += chunk.length;
            if (size > MAX_BODY) {
                reject(Object.assign(new Error('Corps trop volumineux'), { status: 413 }));
                req.destroy();
                return;
            }
            chunks.push(chunk);
        });
        req.on('end', () => {
            const raw = Buffer.concat(chunks).toString('utf8').trim();
            if (!raw) return resolve({});
            try {
                const parsed = JSON.parse(raw);
                resolve(parsed && typeof parsed === 'object' ? parsed : {});
            } catch {
                reject(Object.assign(new Error('JSON invalide'), { status: 400 }));
            }
        });
        req.on('error', reject);
    });
}

async function handleApi(req, res, pathname) {
    const route = matchRoute(req.method, pathname);
    if (!route) return sendJson(res, 404, { error: 'Route inconnue' });
    try {
        const body = await readJsonBody(req);
        const [status, payload] = await route.handler({ params: route.params, body });
        return sendJson(res, status, payload);
    } catch (err) {
        if (err.status) return sendJson(res, err.status, { error: err.message });
        process.stderr.write(`[api] ${req.method} ${pathname} : ${err.message}\n`);
        return sendJson(res, 500, { error: 'Erreur serveur' });
    }
}

const server = http.createServer((req, res) => {
    let pathname;
    try {
        pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    } catch {
        res.writeHead(400);
        return res.end();
    }
    if (pathname === '/pb' || pathname.startsWith('/pb/')) return proxyToPocketBase(req, res);
    if (pathname.startsWith('/api/')) return handleApi(req, res, new URL(req.url, 'http://localhost').pathname);
    return serveStatic(req, res, pathname);
});

// Lancé directement (`node bdd/server.js`, pm2) ou importé par bdd/start.mjs
if (require.main === module) {
    server.listen(PORT, HOST, () => {
        process.stdout.write(`Skills Matrix : http://localhost:${PORT}  (PocketBase relayé sur /pb → port ${PB_PORT})\n`);
    });
}

module.exports = { server, PORT, HOST };
