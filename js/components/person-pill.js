/**
 * Pastille de personne du tableau de bord : pastille d'initiales + prénom, en trois rôles.
 *   - holder  : sait déjà (Confirmé ou Expert) : fond sapin, texte blanc ;
 *   - learner : a envie d'apprendre : contour orange d'appétence, texte brun ;
 *   - neutral : simple membre (groupes, ressources).
 * Styles : css/dashboard.css (`.person-pill`).
 */

import { escapeHtml } from '../utils/helpers.js?v=2026.12.10.13';

/** Initiales (deux lettres au plus). */
export const initialsOf = (name) => name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);

/**
 * @param {string} name
 * @param {'holder'|'learner'|'neutral'} [kind]
 * @param {string} [title] - complément de l'infobulle (niveau, rôle…), après le nom
 * @returns {string} HTML
 */
export function personPillHtml(name, kind = 'neutral', title = '') {
  // Le nom entier dans l'infobulle : il peut être coupé en « … » sur une ligne étroite
  const tip = ` title="${escapeHtml(title ? `${name} · ${title}` : name)}"`;
  return `<span class="person-pill person-pill--${kind}"${tip}><span class="person-pill__avatar" aria-hidden="true">${escapeHtml(initialsOf(name))}</span><span class="person-pill__name">${escapeHtml(name)}</span></span>`;
}
