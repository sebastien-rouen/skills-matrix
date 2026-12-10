/**
 * Tableau des actions du tableau de bord : une ligne par compétence en alerte, rangée sous l'une de deux lames.
 *   - Transmettre : quelqu'un sait déjà (une seule personne, ou moins que le seuil) → qui il peut former ;
 *   - Former : personne ne sait → qui a envie d'apprendre, sinon une formation externe.
 * Les lignes « Transmettre » qui ont des motivés passent en tête : ce sont les binômes à lancer.
 * Remplace les cartes d'action qui répétaient « Urgente · 0 couvert · formation externe » sur chaque compétence.
 */

import { escapeHtml } from '../utils/helpers.js?v=2026.12.10.13';
import { buildMatrixHash } from './matrix.js?v=2026.12.10.13';
import { personPillHtml } from '../components/person-pill.js?v=2026.12.10.13';

/** Le passage de relais : un bout de sentier pointillé qui finit en flèche (dessin, pas un caractère). */
const RELAY = `<svg class="action-row__relay" viewBox="0 0 40 12" aria-hidden="true" focusable="false">
  <path d="M1 6 H32" stroke-dasharray="3 3"/><path d="M30 1.5 L37 6 L30 10.5"/></svg><span class="sr-only">peut former</span>`;

const pills = (people, kind) => people.map(p => personPillHtml(p.name, kind)).join('');

/** Ligne « Transmettre » : compétence · qui sait → qui a envie. */
function transmitRowHtml(item) {
  const holders = pills([...item.experts, ...item.confirmed], 'holder');
  const next = item.learners.length > 0
    ? `${RELAY}<span class="action-row__group">${pills(item.learners, 'learner')}</span>`
    : '<span class="action-row__none">personne de motivé pour l’instant</span>';
  return `<li class="action-row">
    <a class="action-row__skill action-card__link" href="${buildMatrixHash('default', { search: item.skill })}">${escapeHtml(item.skill)}</a>
    <span class="action-row__who"><span class="action-row__group">${holders}</span>${next}</span>
  </li>`;
}

/** Ligne « Former » : compétence · qui a envie (sinon formation externe). */
function trainRowHtml(item) {
  const who = item.learners.length > 0
    ? `<span class="sr-only">motivés :</span><span class="action-row__group">${pills(item.learners, 'learner')}</span>`
    : '<span class="action-row__none">aucun motivé : formation externe ou recrutement</span>';
  return `<li class="action-row">
    <a class="action-row__skill action-card__link" href="${buildMatrixHash('default', { search: item.skill })}">${escapeHtml(item.skill)}</a>
    <span class="action-row__who">${who}</span>
  </li>`;
}

/** Une lame (en-tête de groupe) et ses lignes ; rien si le groupe est vide. */
function groupHtml(id, kind, title, hint, rows, total) {
  if (total === 0) return '';
  return `<section class="action-group action-group--${kind}" aria-labelledby="${id}">
    <h4 class="action-group__lame" id="${id}">
      <span class="action-group__title">${title}</span>
      <span class="action-group__hint">${hint}</span>
      <span class="action-group__count">${total}</span>
    </h4>
    <ul class="action-group__rows">${rows}</ul>
  </section>`;
}

/**
 * Le tableau des actions, en deux lames.
 * @param {Object[]} items - computeActionItems (toutes les compétences en alerte)
 * @param {{perGroup?: number, idPrefix?: string}} [opts] - perGroup : lignes montrées par lame (vue d'ensemble)
 * @returns {string} HTML
 */
export function actionBoardHtml(items, { perGroup = Infinity, idPrefix = 'actions' } = {}) {
  const transmit = items.filter(i => i.hasMentors).sort((a, b) => b.learners.length - a.learners.length);
  const train = items.filter(i => !i.hasMentors);
  return `<div class="action-board">
    ${groupHtml(`${idPrefix}-transmit`, 'transmit', 'Transmettre', 'quelqu’un sait déjà : à qui le transmettre', transmit.slice(0, perGroup).map(transmitRowHtml).join(''), transmit.length)}
    ${groupHtml(`${idPrefix}-train`, 'train', 'Former', 'personne ne sait encore', train.slice(0, perGroup).map(trainRowHtml).join(''), train.length)}
  </div>`;
}
