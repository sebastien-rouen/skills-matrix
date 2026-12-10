/**
 * Onglet Groupes du tableau de bord : un tableau comparatif, et sous chaque ligne un détail qui se déplie au clic
 * (membres, répartition des niveaux, points forts, compétences à risque, lien vers la matrice du groupe).
 */

import { getSkillStats, isSkillCritical } from '../models/data.js?v=2026.12.10.13';
import { escapeHtml, SKILL_LEVELS } from '../utils/helpers.js?v=2026.12.10.13';
import { buildMatrixHash } from './matrix.js?v=2026.12.10.13';
import { personPillHtml } from '../components/person-pill.js?v=2026.12.10.13';

const RISKS_SHOWN = 8;

/** Statistiques d'un groupe (une seule passe par compétence). */
function groupStats(name, gMembers, allSkills, threshold) {
  const levels = [0, 0, 0, 0, 0];
  let totalLevel = 0;
  let entries = 0;
  const perSkill = allSkills.map((skill) => {
    for (const m of gMembers) {
      const lvl = m.skills[skill]?.level ?? 0;
      levels[lvl]++;
      if (m.skills[skill]) { totalLevel += lvl; entries++; }
    }
    const stats = getSkillStats(gMembers, skill);
    return { skill, ce: stats.levels[3] + stats.levels[4], avg: stats.avgLevel, coverage: stats.coverage,
      critical: isSkillCritical(gMembers, skill, threshold) };
  });
  const strengths = perSkill.filter(s => s.ce > 0).sort((a, b) => b.ce - a.ce || b.avg - a.avg).slice(0, 3);
  const risks = perSkill.filter(s => s.critical).sort((a, b) => a.ce - b.ce || a.avg - b.avg);
  return {
    name, members: gMembers, levels, strengths, risks,
    avgLevel: entries > 0 ? totalLevel / entries : 0,
    coverage: perSkill.length > 0 ? perSkill.reduce((sum, s) => sum + s.coverage, 0) / perSkill.length : 0,
    experts: levels[4],
  };
}

/** La répartition des niveaux du groupe, en une barre empilée lisible (le nombre reste écrit dans la légende). */
function levelsBarHtml(levels) {
  const total = levels.reduce((a, b) => a + b, 0) || 1;
  const segments = levels.map((n, i) => n === 0 ? '' :
    `<span class="group-detail__seg group-detail__seg--l${i}" style="flex-grow: ${n};" title="${SKILL_LEVELS[i].label} : ${n}"></span>`).join('');
  const legend = levels.map((n, i) => `<li><span class="group-detail__swatch group-detail__seg--l${i}" aria-hidden="true"></span>${SKILL_LEVELS[i].label} <strong>${n}</strong> <span class="group-detail__pct">${Math.round((n / total) * 100)} %</span></li>`).join('');
  return `<div class="group-detail__bar" aria-hidden="true">${segments}</div><ul class="group-detail__legend">${legend}</ul>`;
}

/** Le détail déplié d'un groupe. */
function groupDetailHtml(gs) {
  const people = gs.members.map(m => personPillHtml(m.name, 'neutral', m.role || '')).join('');
  const strengths = gs.strengths.length > 0
    ? `<ol class="group-detail__list">${gs.strengths.map(s => `<li><a class="action-card__link" href="${buildMatrixHash('default', { search: s.skill })}">${escapeHtml(s.skill)}</a><span>${s.ce} confirmé${s.ce > 1 ? 's' : ''} ou expert${s.ce > 1 ? 's' : ''}</span></li>`).join('')}</ol>`
    : '<p class="dash-empty">Pas encore de Confirmé ni d’Expert.</p>';
  // Deux lignes nommées, jamais la couleur seule : personne ne sait / trop peu de personnes savent
  const riskLine = (list, label, mod) => {
    if (list.length === 0) return '';
    const rest = list.length - RISKS_SHOWN;
    const chips = list.slice(0, RISKS_SHOWN).map(r => `<a class="group-detail__risk group-detail__risk--${mod}" href="${buildMatrixHash('default', { search: r.skill, group: gs.name })}">${escapeHtml(r.skill)}</a>`).join('');
    return `<p class="group-detail__risk-label">${label}</p><div class="group-detail__chips">${chips}${rest > 0 ? `<span class="group-detail__more">et ${rest} autre${rest > 1 ? 's' : ''}</span>` : ''}</div>`;
  };
  const risks = gs.risks.length > 0
    ? riskLine(gs.risks.filter(r => r.ce === 0), 'Personne ne sait', 'none') + riskLine(gs.risks.filter(r => r.ce > 0), 'Trop peu de personnes savent', 'few')
    : '<p class="dash-empty">Aucune compétence en alerte dans ce groupe.</p>';
  return `<div class="group-detail">
    <section class="group-detail__block group-detail__block--people"><h5 class="group-detail__title">Membres</h5><div class="group-detail__chips">${people}</div></section>
    <section class="group-detail__block"><h5 class="group-detail__title">Niveaux du groupe</h5>${levelsBarHtml(gs.levels)}</section>
    <section class="group-detail__block"><h5 class="group-detail__title">Points forts</h5>${strengths}</section>
    <section class="group-detail__block"><h5 class="group-detail__title">À risque <span class="group-detail__count">${gs.risks.length}</span></h5>${risks}</section>
    <a class="dash-goto group-detail__open" href="${buildMatrixHash('default', { group: gs.name })}">Ouvrir la matrice du groupe <span aria-hidden="true">→</span></a>
  </div>`;
}

/**
 * Le tableau comparatif des groupes, chaque ligne dépliable.
 * @returns {string} HTML
 */
export function groupComparisonHtml(members, allSkills, groups, threshold) {
  const rows = groups.map((g, i) => {
    const gs = groupStats(g, members.filter(m => (m.groups || []).includes(g)), allSkills, threshold);
    const cover = Math.round(gs.coverage);
    const coverClass = cover >= 75 ? 'good' : cover >= 40 ? 'mid' : 'low';
    return `
      <tr class="group-compare-row" data-group-detail="group-detail-${i}">
        <th scope="row" class="group-compare-row__name">
          <button type="button" class="group-compare-row__toggle" aria-expanded="false" aria-controls="group-detail-${i}">
            <span class="group-compare-row__chevron" aria-hidden="true"></span>${escapeHtml(g)}
          </button>
        </th>
        <td class="group-compare-row__num">${gs.members.length}</td>
        <td class="group-compare-row__num">${gs.avgLevel.toFixed(1)}<span class="group-compare-row__max">/4</span></td>
        <td><span class="group-compare-row__meter"><span class="group-compare-row__meter-fill group-compare-row__meter-fill--${coverClass}" style="width: ${cover}%;"></span></span><span class="group-compare-row__pct">${cover} %</span></td>
        <td class="group-compare-row__num${gs.risks.length > 0 ? ' group-compare-row__critical' : ''}">${gs.risks.length}</td>
        <td class="group-compare-row__num">${gs.experts}</td>
        <td class="group-compare-row__top">${gs.strengths[0] ? escapeHtml(gs.strengths[0].skill) : '-'}</td>
      </tr>
      <tr class="group-compare-detail" id="group-detail-${i}" hidden><td colspan="7">${groupDetailHtml(gs)}</td></tr>`;
  }).join('');

  return `
    <div class="card" id="dash-groups">
      <div class="card__header">
        <h3 class="card__title">Comparaison inter-groupes</h3>
        <span class="badge badge--info">${groups.length} groupe${groups.length > 1 ? 's' : ''}</span>
      </div>
      <p class="dash-actions__lead">Cliquez sur un groupe pour voir ses membres, ses niveaux, ses points forts et ce qui est à risque.</p>
      <div class="group-compare-table-wrap">
        <table class="group-compare-table">
          <thead><tr>
            <th scope="col">Groupe</th><th scope="col">Membres</th><th scope="col">Niveau moy.</th><th scope="col">Couverture</th>
            <th scope="col">En alerte</th><th scope="col">Niveaux Expert</th><th scope="col">Point fort</th>
          </tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>`;
}

/**
 * Déplie / replie le détail d'un groupe : clic sur toute la ligne, ou Entrée / Espace sur son bouton.
 * @param {HTMLElement} container
 */
export function wireGroupComparison(container) {
  const body = container.querySelector('#dash-groups tbody');
  if (!body) return;
  body.addEventListener('click', (e) => {
    const row = e.target.closest('.group-compare-row');
    if (!row || e.target.closest('a')) return;
    const btn = row.querySelector('.group-compare-row__toggle');
    const open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    row.classList.toggle('group-compare-row--open', open);
    document.getElementById(btn.getAttribute('aria-controls')).hidden = !open;
  });
}
