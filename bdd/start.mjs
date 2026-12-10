/**
 * Lanceur Skills Matrix — une commande, sur Windows, macOS et Linux, sans aucune dépendance.
 *
 *   npm start                               télécharge PocketBase si besoin, le démarre, puis le serveur web
 *   npm run superuser -- <email> <mdp>      crée ou met à jour le compte d'administration de PocketBase
 *
 * Réglages (fichier .env à la racine, voir .env.example) : PORT, PB_PORT, HOST, PB_VERSION.
 */

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const BDD_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.join(BDD_DIR, '..');
const ENV_FILE = path.join(ROOT_DIR, '.env');
if (fs.existsSync(ENV_FILE) && process.loadEnvFile) process.loadEnvFile(ENV_FILE);

const PB_VERSION = process.env.PB_VERSION || '0.36.6';
const PB_PORT = process.env.PB_PORT || '8140';
const IS_WINDOWS = process.platform === 'win32';
const PB_BIN = path.join(BDD_DIR, IS_WINDOWS ? 'pocketbase.exe' : 'pocketbase');
const PB_ARGS = [`--dir=${path.join(BDD_DIR, 'pb_data')}`, `--migrationsDir=${path.join(BDD_DIR, 'pb_migrations')}`];

const say = (msg) => process.stdout.write(`${msg}\n`);
const fail = (msg) => { process.stderr.write(`❌ ${msg}\n`); process.exit(1); };

/** Name of the PocketBase release archive for this OS / CPU. */
function releaseName() {
    const os = { linux: 'linux', darwin: 'darwin', win32: 'windows' }[process.platform];
    const arch = { x64: 'amd64', arm64: 'arm64' }[process.arch];
    if (!os || !arch) fail(`Système non pris en charge : ${process.platform} / ${process.arch}`);
    return `pocketbase_${PB_VERSION}_${os}_${arch}.zip`;
}

/**
 * Extract one file from a ZIP buffer (central directory read; stored or deflate entries).
 * @param {Buffer} zip
 * @param {string} wanted - entry name, e.g. "pocketbase"
 * @returns {Buffer}
 */
function unzipEntry(zip, wanted) {
    const eocd = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
    if (eocd < 0) throw new Error('archive ZIP illisible');
    let offset = zip.readUInt32LE(eocd + 16);
    const count = zip.readUInt16LE(eocd + 10);
    for (let i = 0; i < count; i++) {
        const method = zip.readUInt16LE(offset + 10);
        const size = zip.readUInt32LE(offset + 20);
        const nameLen = zip.readUInt16LE(offset + 28);
        const extraLen = zip.readUInt16LE(offset + 30);
        const commentLen = zip.readUInt16LE(offset + 32);
        const local = zip.readUInt32LE(offset + 42);
        const name = zip.toString('utf8', offset + 46, offset + 46 + nameLen);
        if (name === wanted) {
            const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
            const data = zip.subarray(start, start + size);
            return method === 0 ? Buffer.from(data) : zlib.inflateRawSync(data);
        }
        offset += 46 + nameLen + extraLen + commentLen;
    }
    throw new Error(`${wanted} absent de l'archive`);
}

/** Download PocketBase into bdd/ when the binary is missing. */
async function ensurePocketBase() {
    if (fs.existsSync(PB_BIN)) return;
    const url = `https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/${releaseName()}`;
    say(`📥 PocketBase ${PB_VERSION} absent : téléchargement…\n   ${url}`);
    const res = await fetch(url);
    if (!res.ok) fail(`téléchargement refusé (HTTP ${res.status}). Téléchargez l'archive à la main et posez le binaire dans bdd/.`);
    const binary = unzipEntry(Buffer.from(await res.arrayBuffer()), path.basename(PB_BIN));
    fs.writeFileSync(PB_BIN, binary, { mode: 0o755 });
    say(`✅ PocketBase installé : ${path.relative(ROOT_DIR, PB_BIN)}`);
}

async function isPocketBaseUp() {
    try {
        return (await fetch(`http://127.0.0.1:${PB_PORT}/api/health`)).ok;
    } catch {
        return false;
    }
}

/** Start PocketBase (unless one already answers on PB_PORT) and wait until it is healthy. */
async function startPocketBase() {
    if (await isPocketBaseUp()) {
        say(`ℹ️  PocketBase répond déjà sur le port ${PB_PORT} : réutilisé.`);
        return null;
    }
    const child = spawn(PB_BIN, ['serve', `--http=127.0.0.1:${PB_PORT}`, '--dev=false', ...PB_ARGS], { stdio: ['ignore', 'inherit', 'inherit'] });
    child.on('exit', (code) => {
        if (code) fail(`PocketBase s'est arrêté (code ${code}). Le port ${PB_PORT} est-il déjà pris ? (réglage PB_PORT)`);
    });
    for (let i = 0; i < 60; i++) {
        if (await isPocketBaseUp()) return child;
        await new Promise((r) => setTimeout(r, 250));
    }
    child.kill();
    return fail('PocketBase ne répond pas après 15 s.');
}

async function main() {
    await ensurePocketBase();

    if (process.argv[2] === 'superuser') {
        const [email, password] = process.argv.slice(3);
        if (!email || !password) fail('Usage : npm run superuser -- <email> <mot-de-passe>');
        const run = spawnSync(PB_BIN, ['superuser', 'upsert', email, password, ...PB_ARGS], { stdio: 'inherit' });
        process.exit(run.status ?? 1);
    }

    const pb = await startPocketBase();
    const { server, PORT, HOST } = createRequire(import.meta.url)('./server.js');
    server.listen(PORT, HOST, () => {
        say('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        say(`  📊 Skills Matrix     http://localhost:${PORT}`);
        say(`  🗄️  Admin PocketBase  http://localhost:${PORT}/pb/_/`);
        say('  Premier lancement : npm run superuser -- <email> <mot-de-passe>');
        say('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    });
    server.on('error', (err) => {
        pb?.kill();
        fail(err.code === 'EADDRINUSE' ? `le port ${PORT} est déjà pris (réglage PORT dans .env)` : err.message);
    });

    const stop = () => {
        say('\n👋 Arrêt…');
        pb?.kill();
        server.close(() => process.exit(0));
        setTimeout(() => process.exit(0), 2000).unref();
    };
    process.on('SIGINT', stop);
    process.on('SIGTERM', stop);
}

main().catch((err) => fail(err.message));
