/**
 * Singleton PocketBase client.
 * Importer getPb() partout où PocketBase est nécessaire.
 */

// SDK servi en local, version figée (js/vendor/LICENCES.md) : plus de dépendance à unpkg.
import PocketBase from '../vendor/pocketbase.es.js?v=2026.12.10.10';
import { PB_URL } from './pb-config.js?v=2026.12.10.10';

/** @type {PocketBase|null} */
let _pb = null;

/**
 * Retourne l'instance PocketBase (créée une seule fois).
 * @returns {PocketBase}
 */
export function getPb() {
    if (!_pb) _pb = new PocketBase(PB_URL);
    return _pb;
}

/**
 * Vérifie si PocketBase est accessible.
 * @returns {Promise<boolean>}
 */
export async function isPbAvailable() {
    try {
        const res = await fetch(`${PB_URL}/api/health`);
        return res.ok;
    } catch {
        return false;
    }
}
