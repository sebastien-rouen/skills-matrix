/**
 * « Ma fiche » — la saisie d'un membre invité par lien de partage, pensée pour le téléphone.
 * Une compétence par ligne, niveau (0 à 4) et appétence (0 à 3) en boutons radio : utilisable au doigt, au clavier
 * (flèches dans chaque groupe) et au lecteur d'écran. Chaque choix passe par updateSkill, donc par l'enregistrement
 * du partage (share-bar.js, PUT /api/share/<jeton>/skills). Critique Impeccable F30.
 */

import { updateSkill } from '../state.js?v=2026.12.10.11';
import { SKILL_LEVELS, APPETENCE_LEVELS, escapeHtml } from '../utils/helpers.js?v=2026.12.10.11';

/** @type {string|null} Radio à reprendre au clavier après le re-rendu de la vue */
let focusAfterRender = null;

/** Skills grouped by category, uncategorized ones last. */
function groupedSkills(member, categories) {
  const seen = new Set();
  const groups = [];
  for (const [name, skills] of Object.entries(categories || {})) {
    const list = skills.filter((s) => s in member.skills && !seen.has(s));
    list.forEach((s) => seen.add(s));
    if (list.length) groups.push([name, list]);
  }
  const rest = Object.keys(member.skills).filter((s) => !seen.has(s));
  if (rest.length) groups.push(['Autres compétences', rest]);
  return groups;
}

/** One radio group (level or appetence) for a skill. */
function radioGroupHtml(kind, index, skill, options, current) {
  const legend = kind === 'level' ? 'Niveau' : 'Appétence';
  return `
    <fieldset class="my-sheet__choices my-sheet__choices--${kind}">
      <legend class="my-sheet__legend">${legend}</legend>
      ${options.map((o) => {
        const id = `sheet-${kind}-${index}-${o.value}`;
        return `
        <input class="my-sheet__radio" type="radio" id="${id}" name="sheet-${kind}-${index}" value="${o.value}"
               data-skill="${escapeHtml(skill)}" data-kind="${kind}" ${o.value === current ? 'checked' : ''}>
        <label class="my-sheet__option my-sheet__option--${kind}-${o.value}" for="${id}">
          <span class="my-sheet__option-value">${o.value}</span>
          <span class="my-sheet__option-label">${o.label}</span>
        </label>`;
      }).join('')}
    </fieldset>`;
}

/**
 * Markup of the "Ma fiche" section.
 * @param {Object} member
 * @param {Object} categories
 * @returns {string}
 */
export function mySheetSectionHtml(member, categories) {
  const groups = groupedSkills(member, categories);
  const total = Object.keys(member.skills).length;
  const filled = Object.values(member.skills).filter((e) => e.level > 0 || e.appetence > 0).length;
  let index = 0;
  return `
    <section class="my-sheet" aria-labelledby="my-sheet-title">
      <div class="my-sheet__header">
        <h2 class="my-sheet__title" id="my-sheet-title">Ma fiche</h2>
        <p class="my-sheet__progress">${filled} sur ${total} compétence${total > 1 ? 's' : ''} renseignée${filled > 1 ? 's' : ''} · enregistrement automatique</p>
      </div>
      <p class="my-sheet__help">Pour chaque compétence, choisissez votre <strong>niveau</strong> (0 = aucun, 4 = expert)
        et votre <strong>appétence</strong> : l'envie de la pratiquer davantage (0 = aucune, 3 = forte).</p>
      ${groups.map(([category, skills]) => `
        <h3 class="my-sheet__category">${escapeHtml(category)}</h3>
        <ul class="my-sheet__list">
          ${skills.map((skill) => {
            const entry = member.skills[skill] || { level: 0, appetence: 0 };
            const i = index++;
            return `
            <li class="my-sheet__row">
              <p class="my-sheet__skill" id="sheet-skill-${i}">${escapeHtml(skill)}</p>
              <div class="my-sheet__controls" role="group" aria-labelledby="sheet-skill-${i}">
                ${radioGroupHtml('level', i, skill, SKILL_LEVELS, entry.level)}
                ${radioGroupHtml('appetence', i, skill, APPETENCE_LEVELS, entry.appetence)}
              </div>
            </li>`;
          }).join('')}
        </ul>`).join('')}
    </section>`;
}

/**
 * Bind the radios: each choice is saved at once.
 * @param {HTMLElement} container
 * @param {Object} member
 */
export function wireMySheetSection(container, member) {
  container.querySelectorAll('.my-sheet__radio').forEach((radio) => {
    radio.addEventListener('change', () => {
      const skill = radio.dataset.skill;
      const entry = { level: 0, appetence: 0, ...member.skills[skill] };
      entry[radio.dataset.kind === 'level' ? 'level' : 'appetence'] = Number(radio.value);
      focusAfterRender = radio.id; // la vue se redessine : on rend le focus au même choix
      updateSkill(member.id, skill, entry);
    });
  });
  if (focusAfterRender) {
    container.querySelector(`#${focusAfterRender}`)?.focus({ preventScroll: true });
    focusAfterRender = null;
  }
}
