/**
 * Onglet Appétence du tableau de bord, lu comme un départ de randonnée :
 *   - Leviers : les **cordées** à former (au moins deux personnes très motivées sur la même compétence, reliées par
 *     une corde) et les **sommets visés** (une ligne par personne : ce qu'elle a envie d'apprendre, à quelle altitude
 *     elle en est) ;
 *   - À surveiller : les **sentiers sans envie** (quelqu'un sait, personne n'a très envie d'apprendre) et la **relève
 *     à préparer** (une ligne par personne qui sait, mais n'en a plus vraiment envie).
 * Regrouper par personne plutôt qu'une carte par couple personne × compétence : 6 lignes au lieu de 40 cartes, et
 * chacun se retrouve d'un coup d'œil. Ordre alphabétique des personnes : jamais un classement.
 * Styles : css/dashboard-appetence.css.
 */

import { escapeHtml, SKILL_LEVELS } from '../utils/helpers.js?v=2026.12.11.2';
import { ICONS } from '../components/icons.js?v=2026.12.11.2';
import { personPillHtml, initialsOf } from '../components/person-pill.js?v=2026.12.11.2';
import { buildMatrixHash } from './matrix.js?v=2026.12.11.2';

const byName = (a, b) => a.name.localeCompare(b.name, 'fr');
const skillLink = (skill, cls) => `<a class="${cls} action-card__link" href="${buildMatrixHash('default', { search: skill })}">${escapeHtml(skill)}</a>`;

/** Corde entre deux personnes d'une cordée (une courbe qui pend, comme une vraie corde). */
const ROPE = '<svg class="cordee__rope" viewBox="0 0 28 14" aria-hidden="true" focusable="false"><path d="M1 4 C 9 13, 19 13, 27 4"/></svg>';

/**
 * Altitude d'un niveau : quatre marches, pleines jusqu'au niveau atteint (couleur du niveau).
 * @param {number} level - 0 à 4 (arrondi)
 */
function altitudeHtml(level) {
  const steps = [1, 2, 3, 4].map(n => `<span class="altitude__step${n <= level ? ` altitude__step--on altitude__step--l${level}` : ''}"></span>`).join('');
  return `<span class="altitude" aria-hidden="true">${steps}</span>`;
}

/** Une ligne par personne : pastille d'initiales, prénom, puis ses compétences. */
function personRowHtml(name, chips, kind) {
  return `<li class="appet-person appet-person--${kind}">
    <span class="appet-person__who"><span class="appet-person__avatar" aria-hidden="true">${escapeHtml(initialsOf(name))}</span>${escapeHtml(name)}</span>
    <ul class="appet-person__chips">${chips}</ul>
  </li>`;
}

/** Bloc titré d'une colonne (titre, compteur, phrase qui dit quoi en faire). */
function blockHtml(id, title, count, lead, body, empty) {
  return `<section class="appet-block" aria-labelledby="${id}">
    <h4 class="appet-block__title" id="${id}">${title}${count > 0 ? `<span class="appet-block__count">${count}</span>` : ''}</h4>
    <p class="appet-block__lead">${lead}</p>
    ${count > 0 ? body : `<p class="dash-empty">${empty}</p>`}
  </section>`;
}

/** Cordées : la compétence, puis les personnes très motivées reliées par une corde, et le niveau moyen. */
function cordeesHtml(strengths) {
  const rows = strengths.map((c) => {
    const people = c.motivated.slice().sort(byName).map(p => personPillHtml(p.name, 'learner', 'très envie')).join(ROPE);
    const avg = c.avgLevel.toFixed(1);
    return `<li class="cordee">
      ${skillLink(c.skill, 'cordee__skill')}
      <span class="cordee__party"><span class="sr-only">${c.count} personnes très motivées : </span>${people}</span>
      <span class="cordee__level" title="Niveau moyen de l’équipe : ${avg} sur 4">${altitudeHtml(Math.round(c.avgLevel))}<span>${avg}<span class="cordee__max">/4</span></span></span>
    </li>`;
  }).join('');
  return `<ol class="cordees">${rows}</ol>`;
}

/** Sommets visés : par personne, les compétences pas encore acquises (niveau ≤ 2) qui lui font envie (appétence ≥ 2). */
function summitsHtml(members, allSkills) {
  let total = 0;
  const rows = members.slice().sort(byName).map((m) => {
    const wants = allSkills
      .map(skill => ({ skill, ...m.skills[skill] }))
      .filter(e => e.level !== undefined && e.level <= 2 && e.appetence >= 2)
      .sort((a, b) => b.appetence - a.appetence || a.level - b.level || a.skill.localeCompare(b.skill, 'fr'));
    total += wants.length;
    if (wants.length === 0) return '';
    const chips = wants.map(e => `<li class="summit${e.appetence >= 3 ? ' summit--eager' : ''}" title="${escapeHtml(e.skill)} : ${SKILL_LEVELS[e.level].label} aujourd’hui, ${e.appetence >= 3 ? 'très envie' : 'envie'}">
        ${e.appetence >= 3 ? `<span class="summit__flame">${ICONS.flame}</span>` : ''}${skillLink(e.skill, 'summit__skill')}${altitudeHtml(e.level)}
        <span class="sr-only">${SKILL_LEVELS[e.level].label} aujourd’hui, ${e.appetence >= 3 ? 'très envie' : 'envie'}</span>
      </li>`).join('');
    return personRowHtml(m.name, chips, 'summit');
  }).join('');
  return { total, html: `<ul class="appet-people">${rows}</ul>` };
}

/** Sentiers sans envie : quelqu'un sait, personne n'a très envie ; le plus haut savoir d'abord (c'est lui qu'on perdrait). */
function fadingHtml(risks) {
  const chips = risks.slice().sort((a, b) => b.avgLevel - a.avgLevel || a.skill.localeCompare(b.skill, 'fr')).map((r) => {
    const avg = r.avgLevel.toFixed(1);
    return `<li class="fading" title="${escapeHtml(r.skill)} : niveau moyen ${avg} sur 4, couverture ${Math.round(r.coverage)} %">
      ${skillLink(r.skill, 'fading__skill')}${altitudeHtml(Math.round(r.avgLevel))}<span class="fading__avg">${avg}</span>
    </li>`;
  }).join('');
  return `<ul class="fadings">${chips}</ul>`;
}

/** Relève à préparer : par personne, ce qu'elle sait (Confirmé, Expert) sans en avoir vraiment envie (appétence ≤ 1). */
function reliefHtml(members, allSkills) {
  let total = 0;
  const rows = members.slice().sort(byName).map((m) => {
    const tired = allSkills
      .map(skill => ({ skill, ...m.skills[skill] }))
      .filter(e => e.level >= 3 && e.appetence <= 1)
      .sort((a, b) => b.level - a.level || a.appetence - b.appetence || a.skill.localeCompare(b.skill, 'fr'));
    total += tired.length;
    if (tired.length === 0) return '';
    const chips = tired.map(e => `<li class="relief relief--l${e.level}${e.appetence === 0 ? ' relief--none' : ''}" title="${escapeHtml(e.skill)} : ${SKILL_LEVELS[e.level].label}, ${e.appetence === 0 ? 'aucune envie' : 'peu d’envie'}">
        ${skillLink(e.skill, 'relief__skill')}<span class="relief__level">${SKILL_LEVELS[e.level].label}</span>
        <span class="sr-only">, ${e.appetence === 0 ? 'aucune envie' : 'peu d’envie'}</span>
      </li>`).join('');
    return personRowHtml(m.name, chips, 'relief');
  }).join('');
  return { total, html: `<ul class="appet-people">${rows}</ul>` };
}

/**
 * L'onglet Appétence : leviers d'un côté, ce qui est à surveiller de l'autre.
 * @param {Object[]} members
 * @param {string[]} allSkills
 * @param {{risks: Object[], strengths: Object[]}} appetence - calcul de dashboard.js (computeAppetence)
 * @returns {string} HTML
 */
export function appetencePanelHtml(members, allSkills, appetence) {
  const summits = summitsHtml(members, allSkills);
  const relief = reliefHtml(members, allSkills);
  return `<div class="dash-appetence" id="dash-appetence">
    <section class="card dash-appetence__col dash-appetence__col--levers" aria-labelledby="appet-levers">
      <div class="card__header"><h3 class="card__title" id="appet-levers">Leviers</h3></div>
      ${blockHtml('appet-cordees', 'Cordées à former', appetence.strengths.length,
        'Au moins deux personnes très motivées sur la même compétence : elles peuvent apprendre ensemble.',
        cordeesHtml(appetence.strengths), 'Aucune compétence ne réunit encore deux personnes très motivées.')}
      ${blockHtml('appet-summits', 'Sommets visés', summits.total,
        `Ce que chacun a envie d’apprendre et ne sait pas encore. Les marches disent l’altitude atteinte, la flamme une très forte envie.`,
        summits.html, 'Personne n’a encore dit vouloir apprendre une compétence qu’il ne maîtrise pas.')}
    </section>
    <section class="card dash-appetence__col dash-appetence__col--watch" aria-labelledby="appet-watch">
      <div class="card__header"><h3 class="card__title" id="appet-watch">À surveiller</h3></div>
      ${blockHtml('appet-fading', 'Sentiers sans envie', appetence.risks.length,
        'Quelqu’un sait, mais personne n’a très envie d’apprendre : ces savoirs peuvent s’effacer. Le plus haut niveau d’abord.',
        fadingHtml(appetence.risks), 'Chaque compétence connue donne envie à au moins une personne.')}
      ${blockHtml('appet-relief', 'Relève à préparer', relief.total,
        'Elles savent, mais n’en ont plus vraiment envie : une bonne occasion de transmettre. En pointillés, plus aucune envie.',
        relief.html, 'Chaque personne Confirmée ou Experte garde l’envie de ce qu’elle sait.')}
    </section>
  </div>`;
}
