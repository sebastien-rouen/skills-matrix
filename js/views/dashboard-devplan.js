/**
 * Onglet Plans : le plan de développement d'une personne, dessiné comme un sentier balisé.
 * Chaque étape = une borne numérotée (jaune balise si la priorité est haute) ; à côté : la compétence, la marche à monter
 * (quatre niveaux, l'objectif cerclé de balise), la raison, et avec qui (mentors), sinon une formation externe.
 * Le calcul reste dans dashboard.js (computeDevPlan) ; ici, le rendu seul.
 */

import { escapeHtml, SKILL_LEVELS, getSkillLabel } from '../utils/helpers.js?v=2026.12.10.13';
import { ICONS } from '../components/icons.js?v=2026.12.10.13';
import { personPillHtml, initialsOf } from '../components/person-pill.js?v=2026.12.10.13';
import { buildMatrixHash } from './matrix.js?v=2026.12.10.13';

const PRIORITY = {
  3: { label: 'Priorité haute', cls: 'high' },
  2: { label: 'Priorité moyenne', cls: 'mid' },
  1: { label: 'Quand il y aura le temps', cls: 'low' },
};

/** Noms abrégés des marches, montrés au téléphone seulement. */
const RUNG_SHORT = { 1: 'Déb.', 2: 'Inter.', 3: 'Conf.', 4: 'Expert' };

/** Les quatre marches (Débutant → Expert) : acquises en couleur de niveau, l'objectif cerclé de balise. */
function stepperHtml(current, target) {
  const steps = [1, 2, 3, 4].map((lvl) => {
    const state = lvl <= current ? `done dev-step__rung--l${lvl}` : lvl === target ? 'target' : 'todo';
    const goal = lvl === target ? '<span class="sr-only"> (objectif)</span>' : '';
    const label = `<span class="dev-step__rung-full">${SKILL_LEVELS[lvl].label}</span><span class="dev-step__rung-short" aria-hidden="true">${RUNG_SHORT[lvl]}</span>`;
    return `<li class="dev-step__rung dev-step__rung--${state}" title="${SKILL_LEVELS[lvl].label}${lvl === target ? ' (objectif)' : ''}">${label}${goal}</li>`;
  }).join('');
  return `<ol class="dev-step__ladder" aria-label="De ${getSkillLabel(current)} à ${getSkillLabel(target)}">${steps}</ol>`;
}

/** Une étape du sentier. */
function stepHtml(rec, idx) {
  const p = PRIORITY[rec.priority];
  const who = rec.mentors.length > 0
    ? `<span class="dev-step__with">Avec</span>${rec.mentors.map(mt => personPillHtml(mt.name, 'holder', mt.level === 4 ? 'Expert' : 'Confirmé')).join('')}`
    : '<span class="dev-step__external">Personne en interne : formation externe</span>';
  return `<li class="dev-step dev-step--${p.cls}">
    <span class="dev-step__marker" aria-hidden="true">${idx + 1}</span>
    <div class="dev-step__card">
      <div class="dev-step__head">
        <a class="dev-step__skill action-card__link" href="${buildMatrixHash('default', { search: rec.skill })}">${escapeHtml(rec.skill)}</a>
        <span class="dev-step__priority dev-step__priority--${p.cls}">${p.label}</span>
      </div>
      ${stepperHtml(rec.currentLevel, rec.targetLevel)}
      <p class="dev-step__reason">${escapeHtml(rec.reason)}</p>
      <div class="dev-step__who">${who}</div>
    </div>
  </li>`;
}

/** L'en-tête : la personne, ses repères, son niveau moyen. */
function profileHtml(m) {
  const entries = Object.values(m.skills);
  const avg = entries.length > 0 ? entries.reduce((s, e) => s + e.level, 0) / entries.length : 0;
  const count = (fn) => entries.filter(fn).length;
  const facts = [
    [count(e => e.level >= 4), 'Expert'],
    [count(e => e.level === 3), 'Confirmé'],
    [count(e => e.appetence >= 3), 'très motivé'],
  ].map(([n, l]) => `<li><strong>${n}</strong> ${l}${n > 1 ? 's' : ''}</li>`).join('');
  return `<div class="dev-profile">
    <span class="dev-profile__avatar" aria-hidden="true">${escapeHtml(initialsOf(m.name))}</span>
    <div class="dev-profile__id">
      <div class="dev-profile__name">${escapeHtml(m.name)}</div>
      <div class="dev-profile__role">${m.role ? escapeHtml(m.role) : 'Pas de rôle'}</div>
    </div>
    <ul class="dev-profile__facts">${facts}</ul>
    <div class="dev-profile__score"><strong>${avg.toFixed(1)}</strong><span>/4</span><small>niveau moyen</small></div>
  </div>`;
}

/**
 * Affiche le plan d'une personne.
 * @param {HTMLElement} container
 * @param {{member: Object, recommendations: Object[]}} plan
 */
export function renderDevPlanContent(container, plan) {
  const body = plan.recommendations.length > 0
    ? `<ol class="dev-trail">${plan.recommendations.map(stepHtml).join('')}</ol>`
    : `<div class="dev-plan-empty-state"><span class="dev-plan-empty-state__icon">${ICONS.check}</span>
        <p class="dev-plan-empty-state__text">${escapeHtml(plan.member.name)} n’a pas d’étape prioritaire : rien de critique ni de très attendu à travailler.</p></div>`;
  container.innerHTML = profileHtml(plan.member) + body;
}
