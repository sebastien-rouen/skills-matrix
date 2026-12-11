/**
 * Onglet Répartition du tableau de bord : une ligne par compétence, une case par personne, sur un axe commun.
 *   - à gauche du trait central, ceux qui ne savent pas encore (Intermédiaire contre le trait, puis Débutant, Aucun) ;
 *   - à droite, ceux qui savent (Confirmé, puis Expert) ;
 *   - une balise jaune marque le seuil (« N Confirmés ou Experts ») : tant que la barre ne l'atteint pas, les places
 *     manquantes se dessinent en pointillés. « Il en manque une » se voit sans lire de badge.
 * Toutes les lignes ont la même échelle : deux compétences se comparent d'un coup d'œil, ce que les tuiles ne
 * permettaient pas. Dans une catégorie, de la plus sûre à la plus fragile (la droite décroît comme un profil de
 * montagne). Styles : css/dashboard-breakdown.css.
 */

import { getSkillStats } from '../models/data.js?v=2026.12.11.2';
import { escapeHtml, SKILL_LEVELS } from '../utils/helpers.js?v=2026.12.11.2';
import { ICONS } from '../components/icons.js?v=2026.12.11.2';
import { buildMatrixHash } from './matrix.js?v=2026.12.11.2';

/** Niveaux de chaque côté du trait, du plus proche au plus loin. */
const NOT_YET = [2, 1, 0];
const KNOWS = [3, 4];

const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;

/** Cases d'un côté : une par personne, couleur de son niveau. */
const cellsHtml = (levels, order) => order
  .flatMap(lvl => Array.from({ length: levels[lvl] }, () => `<span class="spread__cell spread__cell--l${lvl}"></span>`))
  .join('');

/** Ce que la ligne dit, pour un lecteur d'écran et l'infobulle. */
function sentence(skill, levels, missing) {
  const detail = (order) => order.filter(l => levels[l] > 0).map(l => `${levels[l]} ${SKILL_LEVELS[l].label}`).join(', ');
  const knows = levels[3] + levels[4];
  const notYet = levels[0] + levels[1] + levels[2];
  return `${skill} : ${knows} ${knows > 1 ? 'savent' : 'sait'}${knows ? ` (${detail(KNOWS)})` : ''}, ${notYet} pas encore${notYet ? ` (${detail(NOT_YET)})` : ''}.`
    + (missing > 0 ? ` Il en manque ${missing} pour atteindre le seuil.` : '');
}

/** Une compétence : nom, barres de part et d'autre du trait, verdict. */
function rowHtml(r, n, threshold) {
  const reach = Math.min(threshold, n);
  const missing = Math.max(0, reach - r.knows);
  const gaps = Array.from({ length: missing }, () => '<span class="spread__cell spread__cell--gap"></span>').join('');
  const text = sentence(r.skill, r.levels, missing);
  const verdict = missing > 0
    ? `<span class="spread__verdict spread__verdict--gap">${ICONS.alert}il en manque ${missing}</span>`
    : `<span class="spread__verdict">${r.knows} ${r.knows > 1 ? 'savent' : 'sait'}</span>`;
  return `<li class="spread__row${missing > 0 ? ' spread__row--gap' : ''}" title="${escapeHtml(text)}">
    <a class="spread__skill action-card__link" href="${buildMatrixHash('default', { search: r.skill })}">${escapeHtml(r.skill)}</a>
    <span class="spread__bars" aria-hidden="true">
      <span class="spread__side spread__side--left">${cellsHtml(r.levels, NOT_YET)}</span>
      <span class="spread__side spread__side--right">${cellsHtml(r.levels, KNOWS)}${gaps}<span class="spread__balise"></span></span>
    </span>
    ${verdict}
    <span class="sr-only">${escapeHtml(text)}</span>
  </li>`;
}

/** Une catégorie : son nom, combien sont sous le seuil, puis ses lignes de la plus sûre à la plus fragile. */
function categoryHtml(name, skills, members, threshold) {
  const rows = skills.map((skill) => {
    const { levels, avgLevel } = getSkillStats(members, skill);
    return { skill, levels, avgLevel, knows: levels[3] + levels[4] };
  }).sort((a, b) => b.knows - a.knows || b.avgLevel - a.avgLevel || a.skill.localeCompare(b.skill, 'fr'));
  const under = rows.filter(r => r.knows < Math.min(threshold, members.length)).length;
  return `<section class="spread__category">
    <h4 class="spread__category-title">${escapeHtml(name)}<span class="spread__category-meta">${plural(rows.length, 'compétence')}${under > 0 ? ` · <strong>${under} sous le seuil</strong>` : ''}</span></h4>
    <ol class="spread__rows">${rows.map(r => rowHtml(r, members.length, threshold)).join('')}</ol>
  </section>`;
}

/**
 * L'onglet Répartition.
 * @param {Object[]} members
 * @param {string[]} allSkills
 * @param {Object} categories - { categoryName: skillName[] }
 * @param {number} threshold - Confirmés ou Experts attendus par compétence
 * @returns {string} HTML
 */
export function breakdownPanelHtml(members, allSkills, categories, threshold) {
  const n = Math.max(members.length, 1);
  const categorized = new Set(Object.values(categories || {}).flat());
  const groups = [
    ...Object.entries(categories || {}).map(([name, skills]) => [name, skills.filter(s => allSkills.includes(s))]),
    [Object.keys(categories || {}).length > 0 ? 'Non catégorisées' : 'Compétences', allSkills.filter(s => !categorized.has(s))],
  ].filter(([, skills]) => skills.length > 0);

  const swatch = (lvl) => `<li><span class="spread__cell spread__cell--l${lvl}" aria-hidden="true"></span>${SKILL_LEVELS[lvl].label}</li>`;
  const legend = `<div class="spread__legend">
    <ul class="spread__legend-side"><li class="spread__legend-head">Pas encore</li>${NOT_YET.slice().reverse().map(swatch).join('')}</ul>
    <ul class="spread__legend-side"><li class="spread__legend-head">Savent</li>${KNOWS.map(swatch).join('')}</ul>
    <ul class="spread__legend-side">
      <li><span class="spread__cell spread__cell--gap" aria-hidden="true"></span>place à pourvoir</li>
      <li><span class="spread__legend-balise" aria-hidden="true"></span>seuil : ${plural(threshold, 'Confirmé')} ou Expert${threshold > 1 ? 's' : ''}</li>
    </ul>
  </div>`;

  const body = groups.length > 0
    ? `<div class="spread" style="--n: ${n}; --seuil: ${Math.min(threshold, n)};">${groups.map(([name, skills]) => categoryHtml(name, skills, members, threshold)).join('')}</div>`
    : '<p class="dash-empty">Aucune compétence à répartir pour l’instant.</p>';

  return `<div class="card" id="dash-breakdown">
    <div class="card__header"><h3 class="card__title">Répartition par compétence</h3></div>
    <p class="spread__lead">Une case par personne. À droite du trait, celles qui savent ; à gauche, celles qui ne savent pas encore.</p>
    ${legend}
    ${body}
  </div>`;
}
