/**
 * API du serveur Skills Matrix : liens de partage (jetons → bdd/shares.json) et écritures
 * que les règles PocketBase réservent au serveur (ordre des catégories, mise à jour d'un modèle).
 *
 * Aucune dépendance : node:http côté PocketBase, routes déclarées dans ROUTES.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PB_PORT = parseInt(process.env.PB_PORT || '8140', 10);
// Jetons de partage : à côté du serveur (bdd/), jamais dans un dossier servi.
const SHARES_FILE = process.env.SHARES_FILE || path.join(__dirname, 'shares.json');
// Même motif que le champ `slug` de skills_templates : rien d'autre n'entre dans un filtre PocketBase.
const SLUG_PATTERN = /^[a-z0-9-]{2,80}$/;

// ── Jetons de partage ─────────────────────────────────────────────────────────

function readShares() {
    try {
        return JSON.parse(fs.readFileSync(SHARES_FILE, 'utf8'));
    } catch {
        return {};
    }
}

function writeShares(shares) {
    fs.writeFileSync(SHARES_FILE, JSON.stringify(shares, null, 2));
}

// ── PocketBase ────────────────────────────────────────────────────────────────

/**
 * Call the local PocketBase REST API.
 * @param {string} pbPath - e.g. /api/collections/skills_templates/records
 * @param {{ method?: string, body?: Object }} [options]
 * @returns {Promise<{ status: number, body: Object }>}
 */
function pbRequest(pbPath, options = {}) {
    return new Promise((resolve, reject) => {
        const payload = options.body ? JSON.stringify(options.body) : null;
        const headers = { 'Content-Type': 'application/json' };
        if (process.env.PB_TOKEN) headers.Authorization = process.env.PB_TOKEN;
        if (payload) headers['Content-Length'] = Buffer.byteLength(payload);

        const req = http.request(
            { hostname: '127.0.0.1', port: PB_PORT, path: pbPath, method: options.method || 'GET', headers },
            (res) => {
                let data = '';
                res.on('data', (chunk) => { data += chunk; });
                res.on('end', () => {
                    try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
                    catch { resolve({ status: res.statusCode, body: {} }); }
                });
            },
        );
        req.on('error', reject);
        if (payload) req.write(payload);
        req.end();
    });
}

/**
 * Find a template record by slug (slug validated before reaching the PocketBase filter).
 * @param {string} slug
 * @returns {Promise<Object|null>}
 */
async function findTemplate(slug) {
    if (!SLUG_PATTERN.test(slug)) return null;
    const filter = encodeURIComponent(`slug="${slug}"`);
    const found = await pbRequest(`/api/collections/skills_templates/records?filter=${filter}&perPage=1`);
    return found.body.items?.[0] || null;
}

/**
 * Save the `data` JSON of a template record, bumping its version number.
 * `data.version` augmente à chaque écriture (propriétaire ou invité) : c'est elle que le propriétaire renvoie
 * (`ifVersion`) pour ne pas écraser une fiche enregistrée entre-temps. La collection n'a pas de champ `updated`.
 * @returns {Promise<{ status: number, body: Object, version: number }>}
 */
async function saveTemplateData(tpl, data) {
    const version = (Number(tpl.data?.version) || 0) + 1;
    const res = await pbRequest(`/api/collections/skills_templates/records/${tpl.id}`, {
        method: 'PATCH',
        body: { data: { ...data, version } },
    });
    return { ...res, version };
}

/** Reapply the explicit category order (PocketBase may reorder JSON keys). */
function orderCategories(categories, order) {
    if (!order.length) return categories;
    return Object.fromEntries([
        ...order.filter((k) => k in categories).map((k) => [k, categories[k]]),
        ...Object.entries(categories).filter(([k]) => !order.includes(k)),
    ]);
}

// ── Gestionnaires ─────────────────────────────────────────────────────────────
// Chaque gestionnaire reçoit { params, body } et rend [statut, objet JSON].

/** PATCH /api/categories/order — skills_categories.ordre selon l'ordre fourni. */
async function updateCategoryOrder({ body }) {
    const { order } = body;
    if (!Array.isArray(order) || order.length === 0) return [400, { error: 'order requis (array de noms)' }];
    const all = await pbRequest('/api/collections/skills_categories/records?perPage=200&sort=ordre');
    await Promise.all((all.body.items || []).map((cat) => {
        const idx = order.indexOf(cat.name);
        return pbRequest(`/api/collections/skills_categories/records/${cat.id}`, {
            method: 'PATCH',
            body: { ordre: idx >= 0 ? idx : 999 },
        });
    }));
    return [200, { success: true }];
}

/**
 * PATCH /api/templates/:slug — membres, catégories, ordre et objectifs d'un modèle.
 * `ifVersion` (version lue par le client) : si le modèle a changé depuis (un invité a enregistré sa fiche),
 * 409 plutôt que d'écraser son travail.
 */
async function updateTemplate({ params, body }) {
    const tpl = await findTemplate(params.slug);
    if (!tpl) return [404, { error: 'Template introuvable' }];
    const current = Number(tpl.data?.version) || 0;
    if (Number.isInteger(body.ifVersion) && body.ifVersion !== current) {
        return [409, { error: 'Le modèle a été modifié entre-temps', conflict: true, version: current }];
    }
    const old = tpl.data || {};
    const res = await saveTemplateData(tpl, {
        ...old,
        members: body.members ?? old.members,
        categories: body.categories ?? old.categories,
        categoryOrder: body.categoryOrder ?? old.categoryOrder ?? [],
        objectives: body.objectives ?? old.objectives ?? {},
    });
    if (res.status >= 400) return [502, { error: 'PocketBase a refusé la mise à jour', pbStatus: res.status }];
    return [200, { success: true, version: res.version }];
}

/** POST /api/share — créer un lien de partage pour un modèle. */
function createShare({ body }) {
    const { templateId } = body;
    if (!templateId || !SLUG_PATTERN.test(templateId)) return [400, { error: 'templateId requis' }];
    const token = crypto.randomBytes(24).toString('base64url');
    const shares = readShares();
    shares[token] = { templateId, createdAt: new Date().toISOString() };
    writeShares(shares);
    return [200, { success: true, token }];
}

/** GET /api/shares/:templateId — jetons actifs d'un modèle. */
function listShares({ params }) {
    const list = Object.entries(readShares())
        .filter(([, v]) => v.templateId === params.templateId)
        .map(([token, v]) => ({ token, createdAt: v.createdAt }));
    return [200, list];
}

/** Resolve a share token to its template, or an error tuple. */
async function sharedTemplate(token) {
    const shares = readShares();
    const share = Object.hasOwn(shares, token) ? shares[token] : null;
    if (!share) return { error: [404, { error: 'Token invalide ou révoqué' }] };
    const tpl = await findTemplate(share.templateId);
    if (!tpl) return { error: [404, { error: 'Template introuvable' }] };
    return { share, tpl, data: tpl.data || {} };
}

/** GET /api/share/:token — le modèle partagé, catégories dans leur ordre. */
async function getShare({ params }) {
    const found = await sharedTemplate(params.token);
    if (found.error) return found.error;
    const { share, tpl, data } = found;
    const order = data.categoryOrder || [];
    return [200, {
        success: true,
        templateId: share.templateId,
        title: tpl.title,
        members: data.members || [],
        categories: orderCategories(data.categories || {}, order),
        categoryOrder: order,
    }];
}

/** PUT /api/share/:token/skills — l'invité enregistre SA fiche. */
async function updateSharedSkills({ params, body }) {
    const found = await sharedTemplate(params.token);
    if (found.error) return found.error;
    const { memberName, skills } = body;
    if (!memberName) return [400, { error: 'memberName requis' }];
    const members = found.data.members || [];
    const member = members.find((m) => m.name === memberName);
    if (!member) return [404, { error: 'Membre introuvable' }];
    member.skills = { ...member.skills, ...skills };
    const res = await saveTemplateData(found.tpl, { ...found.data, members });
    if (res.status >= 400) return [502, { error: 'PocketBase a refusé la sauvegarde' }];
    return [200, { success: true }];
}

/** PUT /api/share/:token/categories — catégories (et membres) depuis un lien de partage. */
async function updateSharedCategories({ params, body }) {
    const { categories, members } = body;
    if (!categories || typeof categories !== 'object') return [400, { error: 'categories requis (objet)' }];
    const found = await sharedTemplate(params.token);
    if (found.error) return found.error;
    const patch = { ...found.data, categories };
    if (Array.isArray(members)) patch.members = members;
    const res = await saveTemplateData(found.tpl, patch);
    if (res.status >= 400) return [502, { error: 'PocketBase a refusé la sauvegarde' }];
    return [200, { success: true }];
}

/** DELETE /api/share/:token — révoquer un lien. */
function deleteShare({ params }) {
    const shares = readShares();
    if (!Object.hasOwn(shares, params.token)) return [404, { error: 'Token introuvable' }];
    delete shares[params.token];
    writeShares(shares);
    return [200, { success: true }];
}

/** Table des routes : [méthode, motif d'adresse, gestionnaire]. `:nom` = segment capturé. */
const ROUTES = [
    ['PATCH', '/api/categories/order', updateCategoryOrder],
    ['PATCH', '/api/templates/:slug', updateTemplate],
    ['POST', '/api/share', createShare],
    ['GET', '/api/shares/:templateId', listShares],
    ['GET', '/api/share/:token', getShare],
    ['PUT', '/api/share/:token/skills', updateSharedSkills],
    ['PUT', '/api/share/:token/categories', updateSharedCategories],
    ['DELETE', '/api/share/:token', deleteShare],
].map(([method, pattern, handler]) => {
    const names = [];
    const source = pattern.replace(/:(\w+)/g, (_, name) => { names.push(name); return '([^/]+)'; });
    return { method, regex: new RegExp(`^${source}$`), names, handler };
});

/**
 * Find the handler for a request.
 * @param {string} method
 * @param {string} pathname
 * @returns {{ handler: Function, params: Object }|null}
 */
function matchRoute(method, pathname) {
    for (const route of ROUTES) {
        const m = route.method === method && pathname.match(route.regex);
        if (!m) continue;
        const params = Object.fromEntries(route.names.map((n, i) => [n, decodeURIComponent(m[i + 1])]));
        return { handler: route.handler, params };
    }
    return null;
}

module.exports = { matchRoute };
