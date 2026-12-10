/**
 * Settings view - Application configuration and data management.
 * Provides summary navigation, category/member/group management,
 * multiple API sources, display settings, and backup/restore.
 */

import { getState, updateState, updateCategories, updateSettings, updateMember, removeMember, replaceMembers, addMembers, removeSkill, renameGroup, removeGroup, isEquipeMode, isShareMode } from '../state.js?v=2026.12.10.2';
import { getAllSkillNames, getCategorizedSkillNames, getAllGroups, getAllRoles, getAllAppetences, createMember, getSkillStats } from '../models/data.js?v=2026.12.10.2';
import { exportJSON, parseJSON, exportMarkdown } from '../services/exporter.js?v=2026.12.10.2';
import { exportXLSX, loadXlsxLibrary } from '../services/exporter-xlsx.js?v=2026.12.10.2';
import {
  loadApiSources, addApiSource, removeApiSource,
  testConnection, convertApiDataToMembers, convertApiDataToSkills,
  applyGroupsToMembers, SOURCE_TYPES, getSourceTypeLabel,
} from '../services/api-source.js?v=2026.12.10.2';
import { toastSuccess, toastError, toastWarning, toastInfo } from '../components/toast.js?v=2026.12.10.2';
import { updateCustomTemplate } from '../services/templates.js?v=2026.12.10.2';
import { saveSharedCategories } from '../services/share.js?v=2026.12.10.2';
import { confirm, showModal, closeModal } from '../components/modal.js?v=2026.12.10.2';
import { confirmReplace, currentMembersLabel } from '../components/confirm-replace.js?v=2026.12.10.2';
import { downloadFile, escapeHtml, debounce, generateId } from '../utils/helpers.js?v=2026.12.10.2';

// ============================================================
// Helpers
// ============================================================

/**
 * Persiste les objectifs dans PocketBase si on est en mode equipe.
 * Appel fire-and-forget apres chaque modification d'objectif.
 * @param {Object} objectives - Map { skillName: { minExperts: number } }
 */
function syncObjectivesToPb(objectives) {
  const state = getState();
  if (!isEquipeMode() || !state.equipeId) return;
  import('../services/equipes.js?v=2026.12.10.2').then(({ updateObjectives }) => {
    updateObjectives(state.equipeId, objectives)
      .catch(err => console.warn('[Settings] Sync objectifs PB echoue :', err));
  });
}

/**
 * Save the active template to the server immediately.
 * In share mode, saves only categories via the share token.
 * Prevents stale server data from overwriting local changes on reload.
 */
function saveActiveTemplate() {
  if (isShareMode()) {
    void saveReferentiel();
    return;
  }
  const current = getState();
  if (!current.activeTemplate) return;
  updateCustomTemplate(current.activeTemplate.id, {
    members: current.members,
    categories: current.categories || {},
    objectives: current.objectives || {},
  });
}

/**
 * Attache un autocomplete multi-valeurs (séparé par virgules) à un input.
 * Affiche un dropdown filtré sur le dernier segment tapé.
 * @param {HTMLInputElement} input - Champ texte cible
 * @param {() => string[]} getSuggestions - Fonction retournant les suggestions
 */
function attachAutocomplete(input, getSuggestions) {
  let dropdown = null;
  let activeIdx = -1;

  function lastSegment() {
    const last = input.value.lastIndexOf(',');
    return (last === -1 ? input.value : input.value.slice(last + 1)).trim();
  }

  function replaceLastSegment(value) {
    const last = input.value.lastIndexOf(',');
    input.value = last === -1 ? value : input.value.slice(0, last + 1) + ' ' + value;
    close();
    input.focus();
  }

  function close() {
    if (dropdown) { dropdown.remove(); dropdown = null; }
    activeIdx = -1;
  }

  function show(matches) {
    close();
    if (matches.length === 0) return;
    dropdown = document.createElement('div');
    dropdown.className = 'autocomplete-dropdown';
    const rect = input.getBoundingClientRect();
    dropdown.style.left = rect.left + 'px';
    dropdown.style.top = (rect.bottom + 2) + 'px';
    dropdown.style.minWidth = rect.width + 'px';
    for (const m of matches) {
      const item = document.createElement('div');
      item.className = 'autocomplete-dropdown__item';
      item.textContent = m;
      item.addEventListener('mousedown', (e) => {
        e.preventDefault();
        replaceLastSegment(m);
      });
      dropdown.appendChild(item);
    }
    document.body.appendChild(dropdown);
  }

  function update() {
    const q = lastSegment().toLowerCase();
    if (!q) { close(); return; }
    const existing = new Set(input.value.split(',').map(s => s.trim().toLowerCase()));
    const matches = getSuggestions()
      .filter(s => s.toLowerCase().includes(q) && !existing.has(s.toLowerCase()))
      .slice(0, 8);
    show(matches);
  }

  input.addEventListener('input', update);
  input.addEventListener('blur', () => setTimeout(close, 150));
  input.addEventListener('keydown', (e) => {
    if (!dropdown) return;
    const items = dropdown.querySelectorAll('.autocomplete-dropdown__item');
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeIdx = Math.min(activeIdx + 1, items.length - 1);
      items.forEach((it, i) => it.classList.toggle('autocomplete-dropdown__item--active', i === activeIdx));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeIdx = Math.max(activeIdx - 1, 0);
      items.forEach((it, i) => it.classList.toggle('autocomplete-dropdown__item--active', i === activeIdx));
    } else if (e.key === 'Enter' && activeIdx >= 0) {
      e.preventDefault();
      replaceLastSegment(items[activeIdx].textContent);
    } else if (e.key === 'Escape') {
      close();
    }
  });
}

/**
 * Sauvegarde le référentiel (catégories) sur le serveur en mode partage.
 * Appel direct, sans debounce, depuis chaque handler de modification.
 */
async function saveReferentiel() {
  if (!isShareMode()) return;
  const { shareToken, categories, members } = getState();
  if (!shareToken) return;
  const ok = await saveSharedCategories(shareToken, categories || {}, members || []);
  if (ok) {
    toastSuccess('Référentiel sauvegardé.');
  } else {
    toastError('Erreur lors de la sauvegarde - réessayez.');
  }
}

// ============================================================
// Export preview modal
// ============================================================

/**
 * Affiche une modale de previsualisation avant telechargement.
 * @param {string} formatLabel - Ex: "JSON", "Markdown", "Excel"
 * @param {string|null} textContent - Contenu texte (null pour XLSX)
 * @param {string} filename - Nom du fichier a telecharger
 * @param {string|null} mimeType - MIME type (null si blob fourni)
 * @param {Blob|null} [blob=null] - Blob pret a telecharger (XLSX)
 */
function showExportPreview(formatLabel, textContent, filename, mimeType, blob = null) {
  const isText = textContent !== null;
  const truncated = isText && textContent.length > 8000;
  const preview = isText
    ? escapeHtml(truncated ? textContent.slice(0, 8000) + '\n\n... (tronqué)' : textContent)
    : '';
  const sizeKb = isText
    ? (new Blob([textContent]).size / 1024).toFixed(1)
    : (blob.size / 1024).toFixed(1);

  const body = `
    <div class="export-preview">
      <div class="export-preview__meta">
        <span class="export-preview__badge">${escapeHtml(formatLabel)}</span>
        <span class="export-preview__filename">${escapeHtml(filename)}</span>
        <span class="export-preview__size">${sizeKb} Ko</span>
      </div>
      ${isText ? `
        <div class="export-preview__content">
          <pre class="export-preview__pre">${preview}</pre>
        </div>
        <button class="btn btn--ghost btn--sm export-preview__copy" data-action="copy">Copier dans le presse-papier</button>
      ` : `
        <div class="export-preview__xlsx-info">
          <p>Fichier Excel avec 5 onglets :</p>
          <ul>
            <li><strong>Matrice</strong> - niveaux par membre (avec couleurs)</li>
            <li><strong>Appétences</strong> - appétence (0 à 3) par membre et compétence</li>
            <li><strong>Analyse</strong> - statistiques par compétence</li>
            <li><strong>Formations</strong> - priorités de formation</li>
            <li><strong>Objectifs</strong> - objectifs d'équipe</li>
          </ul>
        </div>
      `}
    </div>
  `;

  showModal({
    title: `Export ${formatLabel}`,
    body,
    confirmLabel: 'Télécharger',
    confirmClass: 'btn--primary',
    onConfirm: () => {
      if (isText) {
        downloadFile(textContent, filename, mimeType);
      } else {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }
      toastSuccess(`${formatLabel} exporté : ${filename}`);
    },
  });

  // Bind copy button inside modal
  setTimeout(() => {
    document.querySelector('.export-preview__copy')?.addEventListener('click', () => {
      navigator.clipboard.writeText(textContent).then(() => {
        toastSuccess('Copié dans le presse-papier.');
      });
    });
  }, 50);
}

// ============================================================
// Sections definition for summary navigation
// ============================================================

const SECTIONS = [
  { id: 'settings-categories', label: 'Categories', icon: '🏷️', needsData: true },
  { id: 'settings-members', label: 'Membres', icon: '👥', needsData: true },
  { id: 'settings-groups', label: 'Groupes', icon: '📂', needsData: true },
  { id: 'settings-objectives', label: 'Objectifs', icon: '🎯', needsData: true },
  { id: 'settings-thresholds', label: 'Seuils', icon: '⚙️', needsData: false },
  { id: 'settings-export', label: 'Export', icon: '📤', needsData: false },
  { id: 'settings-sources', label: 'Sources', icon: '🔌', needsData: false },
  { id: 'settings-backup', label: 'Sauvegarde', icon: '💾', needsData: false },
];

// ============================================================
// Main render
// ============================================================

/**
 * Render the settings view.
 * In share mode, shows only the category management section.
 * @param {HTMLElement} container - The view container element
 */
export function renderSettingsView(container) {
  if (isShareMode()) {
    renderShareReferentielView(container);
    return;
  }

  const state = getState();
  const hasData = state.members.length > 0;
  const settings = state.settings || {};

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-header__title">Paramètres</h1>
        <p class="page-header__subtitle">Configuration de l'application et gestion des données</p>
      </div>
    </div>

    ${renderSummary(hasData)}

    ${hasData ? renderCategoryCard(state) : ''}

    ${hasData ? renderMemberCard(state) : ''}

    ${hasData ? renderGroupsCard(state) : ''}

    ${hasData ? renderObjectivesCard(state) : ''}

    ${renderThresholdsCard(settings)}

    ${renderExportCard(settings)}

    ${renderApiSourcesCard()}

    ${renderBackupCard(hasData)}
  `;

  bindSettingsEvents(container);
}

/**
 * Render a simplified view for share mode - only category/skill management.
 * @param {HTMLElement} container
 */
function renderShareReferentielView(container) {
  const state = getState();
  const hasData = state.members.length > 0;

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-header__title">Référentiel de compétences</h1>
        <p class="page-header__subtitle">Modifiez les catégories et compétences - les changements sont sauvegardés pour tous</p>
      </div>
    </div>

    ${hasData ? renderCategoryCard(state) : `
      <div class="card">
        <p style="color: var(--color-text-secondary); font-size: var(--font-size-sm);">
          Aucune donnée disponible dans ce partage.
        </p>
      </div>
    `}
  `;

  bindSettingsEvents(container);
}

// ============================================================
// Card renderers
// ============================================================

/**
 * Render the summary navigation bar.
 */
function renderSummary(hasData) {
  const links = SECTIONS
    .filter(s => !s.needsData || hasData)
    .map(s => `<a class="settings-summary__link" href="#${s.id}" data-target="${s.id}"><span class="settings-summary__icon">${s.icon}</span><span class="settings-summary__label">${s.label}</span></a>`)
    .join('');

  return `
    <nav class="settings-summary" id="settings-summary">
      ${links}
    </nav>
  `;
}

/**
 * Render the category management card.
 */
function renderCategoryCard(state) {
  const allSkills = getAllSkillNames(state.members);
  const categories = state.categories || {};
  const categorizedSkills = new Set();

  for (const skills of Object.values(categories)) {
    for (const s of skills) categorizedSkills.add(s);
  }

  const uncategorized = allSkills.filter(s => !categorizedSkills.has(s));

  let catHtml = '';
  for (const [catName, skills] of Object.entries(categories)) {
    catHtml += `
      <div class="cat-card" data-category="${escapeHtml(catName)}" draggable="true">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: var(--space-2);">
          <div style="display: flex; align-items: center; gap: var(--space-2);">
            <span class="cat-card__handle" aria-hidden="true">⠿</span>
            <strong class="cat-card__title" title="Cliquer pour renommer" style="font-size: var(--font-size-sm); cursor: text;">${escapeHtml(catName)}</strong>
          </div>
          <button class="btn btn--ghost btn--sm category-remove-btn" data-category="${escapeHtml(catName)}">✕</button>
        </div>
        <div class="skill-drop-zone" data-category="${escapeHtml(catName)}" style="display: flex; flex-wrap: wrap; gap: var(--space-1); min-height: 28px;">
          ${skills.map(s => `<span class="badge badge--info skill-remove-badge" draggable="true" data-category="${escapeHtml(catName)}" data-skill="${escapeHtml(s)}" title="Glisser pour réordonner · Cliquer pour retirer" style="cursor: grab;">${escapeHtml(s)}</span>`).join('')}
        </div>
        <div style="display: flex; gap: var(--space-1); margin-top: var(--space-2);">
          <input type="text" class="form-input add-skill-input" data-category="${escapeHtml(catName)}" placeholder="Nouvelle compétence..." style="flex: 1; font-size: var(--font-size-xs); padding: 4px 8px;" />
          <button class="btn btn--ghost btn--sm add-skill-btn" data-category="${escapeHtml(catName)}">+</button>
        </div>
      </div>
    `;
  }

  if (uncategorized.length > 0) {
    catHtml += `
      <div class="settings-categories-grid__uncategorized" style="padding: var(--space-3); background: var(--color-bg-tertiary); border-radius: var(--radius-lg); border: 1px dashed var(--color-border);">
        <strong style="font-size: var(--font-size-sm); color: var(--color-text-secondary);">Non catégorisées</strong>
        <div class="skill-drop-zone" data-category="__uncategorized__" style="display: flex; flex-wrap: wrap; gap: var(--space-1); margin-top: var(--space-2); min-height: 28px;">
          ${uncategorized.map(s => `<span class="badge badge--neutral skill-uncategorized-badge skill-remove-badge" draggable="true" data-category="__uncategorized__" data-skill="${escapeHtml(s)}" title="Glisser vers une catégorie · Cliquer pour assigner"><span class="skill-move-btn" data-skill="${escapeHtml(s)}">${escapeHtml(s)}</span><button class="skill-delete-btn" data-skill="${escapeHtml(s)}" aria-label="Supprimer cette compétence" title="Supprimer cette compétence">✕</button></span>`).join('')}
        </div>
      </div>
    `;
  }

  return `
    <div class="card settings-card settings-card--categories" id="settings-categories">
      <div class="card__header">
        <h3 class="card__title"><span class="card__title-icon">🏷️</span> Gestion des catégories</h3>
        <div style="display: flex; gap: var(--space-2);">
          <button class="btn btn--ghost btn--sm" id="settings-copy-slack" title="Copier le référentiel en texte, à coller dans Slack, Teams ou un e-mail">📋 Copier en texte</button>
          <button class="btn btn--secondary btn--sm" id="settings-auto-categorize">Auto-categoriser</button>
        </div>
      </div>
      <div class="settings-categories-grid">
        ${catHtml}
      </div>
      <div style="display: flex; gap: var(--space-2); margin-top: var(--space-3);">
        <input type="text" class="form-input" id="settings-new-category" placeholder="Nouvelle catégorie..." style="flex: 1; max-width: 250px;" />
        <button class="btn btn--secondary btn--sm" id="settings-add-category">Ajouter</button>
      </div>
    </div>
  `;
}

/**
 * Render the member management card as a 2-column grid of cards.
 */
function renderMemberCard(state) {
  const membersHtml = state.members.map(m => {
    const groupsStr = (m.groups || []).join(', ');
    return `
      <div class="settings-member-card" data-member-id="${m.id}">
        <div class="settings-member-card__header">
          <div class="settings-member-card__avatar">${escapeHtml(m.name.charAt(0))}</div>
          <div class="settings-member-card__identity">
            <span class="member-display settings-member-card__name" data-field="name">${escapeHtml(m.name)}</span>
            <input class="form-input member-edit-input" data-field="name" type="text"
                   value="${escapeHtml(m.name)}" style="display: none;" />
            <span class="member-display settings-member-card__role" data-field="role">${escapeHtml(m.role)}</span>
            <input class="form-input member-edit-input" data-field="role" type="text"
                   value="${escapeHtml(m.role)}" style="display: none;" />
          </div>
          <div class="settings-member-card__actions">
            <button class="btn btn--ghost btn--sm member-edit-btn" aria-label="Modifier le membre" title="Modifier">✏️</button>
            <button class="btn btn--ghost btn--sm member-save-btn" aria-label="Enregistrer les modifications" title="Enregistrer" style="display: none;">✅</button>
            <button class="btn btn--ghost btn--sm member-cancel-btn" aria-label="Annuler les modifications" title="Annuler" style="display: none;">❌</button>
            <button class="btn btn--ghost btn--sm member-delete-btn" aria-label="Supprimer le membre" title="Supprimer">🗑</button>
          </div>
        </div>
        <div class="settings-member-card__fields">
          <div class="settings-member-card__field">
            <span class="settings-member-card__label">Centres d’intérêt</span>
            <span class="member-display" data-field="appetences">${escapeHtml(m.appetences || '-')}</span>
            <input class="form-input member-edit-input" data-field="appetences" type="text"
                   value="${escapeHtml(m.appetences)}" style="display: none;" />
          </div>
          <div class="settings-member-card__field">
            <span class="settings-member-card__label">Groupes</span>
            <span class="member-display" data-field="groups">
              ${(m.groups || []).map(g => `<span class="badge badge--neutral" style="margin: 1px;">${escapeHtml(g)}</span>`).join(' ') || '<span style="color: var(--color-text-tertiary);">-</span>'}
            </span>
            <input class="form-input member-edit-input" data-field="groups" type="text"
                   value="${escapeHtml(groupsStr)}" placeholder="Groupe1, Groupe2"
                   style="display: none;" />
          </div>
        </div>
      </div>
    `;
  }).join('');

  const roles = getAllRoles(state.members);
  const roleSuggestions = roles.map(r => `<option value="${escapeHtml(r)}">`).join('');

  return `
    <div class="card settings-card settings-card--members" id="settings-members">
      <div class="card__header">
        <h3 class="card__title"><span class="card__title-icon">👥</span> Gestion des membres</h3>
        <span class="badge badge--info">${state.members.length} membre${state.members.length > 1 ? 's' : ''}</span>
      </div>
      <div class="settings-members-grid">
        ${membersHtml}
      </div>
      <datalist id="member-role-suggestions">${roleSuggestions}</datalist>
      <div class="member-add-form" style="margin-top: var(--space-4); padding-top: var(--space-4); border-top: 1px solid var(--color-border);">
        <p style="font-size: var(--font-size-sm); font-weight: var(--font-weight-semibold); margin-bottom: var(--space-3);">Ajouter un membre</p>
        <div style="display: grid; grid-template-columns: 1fr 1fr 1fr auto; gap: var(--space-2); align-items: end;">
          <div>
            <label style="font-size: var(--font-size-xs); color: var(--color-text-secondary); display: block; margin-bottom: 4px;">Nom <span style="color: var(--color-danger-400);">*</span></label>
            <input type="text" class="form-input" id="member-add-name" placeholder="Prénom Nom" />
          </div>
          <div>
            <label style="font-size: var(--font-size-xs); color: var(--color-text-secondary); display: block; margin-bottom: 4px;">Rôle</label>
            <input type="text" class="form-input" id="member-add-role" placeholder="Dev, PO..." list="member-role-suggestions" />
          </div>
          <div>
            <label style="font-size: var(--font-size-xs); color: var(--color-text-secondary); display: block; margin-bottom: 4px;">Groupes</label>
            <input type="text" class="form-input" id="member-add-groups" placeholder="Groupe1, Groupe2" />
          </div>
          <button class="btn btn--primary btn--sm" id="member-add-btn" style="white-space: nowrap;">+ Ajouter</button>
        </div>
      </div>
    </div>
  `;
}

/**
 * Render the groups management card with referential, rename/delete,
 * bulk member assignment, and paste-import.
 * @param {Object} state - Application state
 * @returns {string} Card HTML
 */
function renderGroupsCard(state) {
  const groups = getAllGroups(state.members);
  const membersByGroup = {};
  for (const g of groups) {
    membersByGroup[g] = state.members.filter(m => (m.groups || []).includes(g));
  }
  const ungrouped = state.members.filter(m => !m.groups || m.groups.length === 0);

  const groupRowsHtml = groups.map(g => {
    const members = membersByGroup[g];
    const avatars = members.slice(0, 6).map(m =>
      `<span class="group-row__avatar" title="${escapeHtml(m.name)}">${escapeHtml(m.name.charAt(0))}</span>`
    ).join('');
    const extra = members.length > 6 ? `<span class="group-row__avatar group-row__avatar--more">+${members.length - 6}</span>` : '';
    return `
      <div class="group-row" data-group="${escapeHtml(g)}">
        <div class="group-row__info">
          <span class="group-row__name">${escapeHtml(g)}</span>
          <span class="group-row__count">${members.length} membre${members.length > 1 ? 's' : ''}</span>
        </div>
        <div class="group-row__avatars">${avatars}${extra}</div>
        <div class="group-row__actions">
          <button class="btn btn--ghost btn--sm group-rename-btn" data-group="${escapeHtml(g)}" title="Renommer">✏️</button>
          <button class="btn btn--ghost btn--sm group-delete-btn" data-group="${escapeHtml(g)}" title="Supprimer">🗑</button>
        </div>
      </div>
    `;
  }).join('');

  const ungroupedHtml = ungrouped.length > 0 ? `
    <div class="group-row group-row--ungrouped">
      <div class="group-row__info">
        <span class="group-row__name" style="color: var(--color-text-tertiary); font-style: italic;">Sans groupe</span>
        <span class="group-row__count">${ungrouped.length} membre${ungrouped.length > 1 ? 's' : ''}</span>
      </div>
      <div class="group-row__avatars">
        ${ungrouped.slice(0, 6).map(m => `<span class="group-row__avatar group-row__avatar--muted" title="${escapeHtml(m.name)}">${escapeHtml(m.name.charAt(0))}</span>`).join('')}
        ${ungrouped.length > 6 ? `<span class="group-row__avatar group-row__avatar--more">+${ungrouped.length - 6}</span>` : ''}
      </div>
      <div class="group-row__actions"></div>
    </div>
  ` : '';

  // Bulk assignment : liste de tous les membres avec checkboxes
  const bulkMembersHtml = state.members.map(m => {
    const groupBadges = (m.groups || []).map(g =>
      `<span class="badge badge--neutral" style="font-size: 10px;">${escapeHtml(g)}</span>`
    ).join(' ');
    return `
      <label class="bulk-member-row">
        <input type="checkbox" class="bulk-member-check" data-member-id="${m.id}" />
        <span class="bulk-member-row__name">${escapeHtml(m.name)}</span>
        <span class="bulk-member-row__groups">${groupBadges || '<span style="color: var(--color-text-tertiary); font-size: 10px;">-</span>'}</span>
      </label>
    `;
  }).join('');

  const groupOptions = groups.map(g => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`).join('');

  return `
    <div class="card settings-card settings-card--groups" id="settings-groups">
      <div class="card__header">
        <h3 class="card__title"><span class="card__title-icon">📂</span> Gestion des groupes</h3>
        <span class="badge badge--info">${groups.length} groupe${groups.length > 1 ? 's' : ''}</span>
      </div>

      <div class="groups-list" id="groups-list">
        ${groupRowsHtml || '<p class="settings-card__empty">Aucun groupe defini.</p>'}
        ${ungroupedHtml}
      </div>

      <div class="group-add-form">
        <input type="text" class="form-input" id="group-add-name" placeholder="Nouveau groupe..." style="flex: 1; max-width: 250px;" />
        <button class="btn btn--secondary btn--sm" id="group-add-btn">+ Ajouter</button>
      </div>

      <details class="group-bulk-details">
        <summary class="btn btn--secondary btn--sm" style="cursor: pointer; margin-top: var(--space-3);">Affectation en masse</summary>
        <div class="group-bulk-panel">
          <div class="group-bulk-panel__toolbar">
            <button class="btn btn--ghost btn--sm" id="bulk-select-all">Tout cocher</button>
            <button class="btn btn--ghost btn--sm" id="bulk-select-none">Tout decocher</button>
            <span class="bulk-count" id="bulk-count">0 sélectionné</span>
          </div>
          <div class="group-bulk-panel__list" id="bulk-members-list">
            ${bulkMembersHtml}
          </div>
          <div class="group-bulk-panel__actions">
            <select class="form-select" id="bulk-group-select">
              <option value="">Choisir un groupe...</option>
              ${groupOptions}
              <option value="__new__">-- Nouveau groupe --</option>
            </select>
            <input type="text" class="form-input" id="bulk-new-group-name" placeholder="Nom du nouveau groupe" style="display: none; max-width: 180px;" />
            <button class="btn btn--primary btn--sm" id="bulk-add-to-group" title="Ajouter la sélection au groupe">+ Ajouter au groupe</button>
            <button class="btn btn--ghost btn--sm" id="bulk-remove-from-group" title="Retirer la sélection du groupe" style="color: var(--color-danger-500);">Retirer du groupe</button>
          </div>
        </div>
      </details>

      <details class="group-import-details">
        <summary class="btn btn--secondary btn--sm" style="cursor: pointer; margin-top: var(--space-2);">Importer via coller</summary>
        <div class="group-import-panel">
          <p class="settings-card__description">
            Collez des données au format <strong>Membre ; Groupe</strong> ou <strong>Membre \\t Groupe</strong> (un par ligne).
          </p>
          <textarea class="form-input group-import-textarea" id="group-import-textarea" rows="6" placeholder="Alice Dupont ; Squad A&#10;Bob Martin ; Squad B&#10;Charlie ; Squad A, Squad C"></textarea>
          <div class="group-import-preview" id="group-import-preview"></div>
          <div class="group-import-actions">
            <button class="btn btn--primary btn--sm" id="group-import-apply" disabled>Appliquer</button>
            <button class="btn btn--ghost btn--sm" id="group-import-clear">Effacer</button>
          </div>
        </div>
      </details>
    </div>
  `;
}

/**
 * Render the objectives management card.
 * Allows defining target thresholds per skill (min experts/confirmed).
 * @param {Object} state - Application state
 * @returns {string} Card HTML
 */
function renderObjectivesCard(state) {
  const allSkills = getCategorizedSkillNames(state.members, state.categories);
  const objectives = state.objectives || {};

  const defined = Object.entries(objectives).filter(([skill]) => allSkills.includes(skill));
  const available = allSkills.filter(s => !objectives[s]);

  const rowsHtml = defined.map(([skill, obj]) => {
    const target = obj.minExperts || 2;
    const stats = getSkillStats(state.members, skill);
    const current = stats.levels[3] + stats.levels[4];
    const pct = Math.min(Math.round((current / target) * 100), 100);
    const isMet = current >= target;
    const barColor = isMet ? 'var(--color-success)' : pct >= 50 ? 'var(--color-warning)' : 'var(--color-danger)';
    return `
      <div class="objective-setting-row" data-skill="${escapeHtml(skill)}">
        <div class="objective-setting-row__main">
          <span class="objective-setting-row__name">${escapeHtml(skill)}</span>
          <div class="objective-setting-row__progress">
            <div class="objective-setting-row__bar">
              <div class="objective-setting-row__bar-fill" style="width: ${pct}%; background: ${barColor};"></div>
            </div>
            <span class="objective-setting-row__status ${isMet ? 'objective-setting-row__status--met' : ''}">${current}/${target}</span>
          </div>
        </div>
        <div class="objective-setting-row__controls">
          <label class="objective-setting-row__label">
            Cible :
            <select class="form-select objective-target-select" data-skill="${escapeHtml(skill)}">
              ${[1, 2, 3, 4, 5].map(v => `<option value="${v}" ${target === v ? 'selected' : ''}>${v}</option>`).join('')}
            </select>
          </label>
          <button class="btn btn--ghost btn--sm objective-remove-btn" data-skill="${escapeHtml(skill)}" title="Retirer cet objectif">✕</button>
        </div>
      </div>
    `;
  }).join('');

  return `
    <div class="card settings-card settings-card--objectives" id="settings-objectives">
      <div class="card__header">
        <h3 class="card__title"><span class="card__title-icon">🎯</span> Objectifs d'équipe</h3>
        <span class="badge badge--info">${defined.length} défini${defined.length > 1 ? 's' : ''}</span>
      </div>
      <p class="settings-card__description">Définissez un nombre minimum de Confirmés/Experts par compétence. La progression s’affiche dans le tableau de bord.</p>
      <div class="objectives-settings-list">
        ${rowsHtml || '<p class="settings-card__empty">Aucun objectif defini.</p>'}
      </div>
      ${available.length > 0 ? `
        <div class="objective-add-row">
          <select class="form-select objective-add-row__select" id="objective-add-skill">
            <option value="">Ajouter une compétence…</option>
            ${available.map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('')}
          </select>
          <button class="btn btn--sm btn--primary" id="objective-add-btn">+ Ajouter</button>
        </div>
      ` : ''}
    </div>
  `;
}

/**
 * Render the thresholds and display settings card.
 */
function renderThresholdsCard(settings) {
  return `
    <div class="card settings-card settings-card--thresholds" id="settings-thresholds">
      <div class="card__header">
        <h3 class="card__title"><span class="card__title-icon">⚙️</span> Seuils & Affichage</h3>
      </div>
      <div class="settings-thresholds-grid">
        <div class="settings-field">
          <label class="settings-field__label">Seuil d'alerte critique</label>
          <p class="settings-field__hint">Nombre minimum de Confirmés/Experts requis.</p>
          <select class="form-select settings-field__select" id="setting-critical-threshold">
            ${[1, 2, 3].map(v => `
              <option value="${v}" ${settings.criticalThreshold === v ? 'selected' : ''}>${v} personne${v > 1 ? 's' : ''}</option>
            `).join('')}
          </select>
        </div>
        <div class="settings-field">
          <label class="settings-field__label">Troncature des noms de compétence</label>
          <p class="settings-field__hint">Longueur max. dans les en-tetes de la matrice.</p>
          <select class="form-select settings-field__select" id="setting-skill-max-length">
            ${[
              { v: 8, l: '8 caracteres' },
              { v: 12, l: '12 caracteres' },
              { v: 16, l: '16 caracteres' },
              { v: 20, l: '20 caracteres' },
              { v: 0, l: 'Aucune troncature' },
            ].map(o => `
              <option value="${o.v}" ${settings.skillNameMaxLength === o.v ? 'selected' : ''}>${o.l}</option>
            `).join('')}
          </select>
        </div>
      </div>
    </div>
  `;
}

/**
 * Render the export settings card.
 */
function renderExportCard(settings) {
  const options = [
    { value: ';', label: 'Point-virgule (;)' },
    { value: ',', label: 'Virgule (,)' },
    { value: 'tab', label: 'Tabulation' },
  ];
  const currentValue = settings.csvDelimiter === '\t' ? 'tab' : settings.csvDelimiter;

  return `
    <div class="card settings-card settings-card--export" id="settings-export">
      <div class="card__header">
        <h3 class="card__title"><span class="card__title-icon">📤</span> Export CSV</h3>
      </div>
      <div class="settings-field">
        <label class="settings-field__label">Séparateur CSV</label>
        <div class="settings-radio-group">
          ${options.map(opt => `
            <label class="settings-radio-group__option">
              <input type="radio" name="csv-delimiter" value="${opt.value}"
                     ${currentValue === opt.value ? 'checked' : ''} />
              ${opt.label}
            </label>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

/**
 * Render the multi-sources API card.
 */
function renderApiSourcesCard() {
  const sources = loadApiSources();

  const sourceListHtml = sources.length > 0
    ? sources.map(s => `
      <div class="api-source-item" data-source-id="${s.id}">
        <div class="api-source-item__info">
          <strong>${escapeHtml(s.name || 'Sans nom')}</strong>
          <span class="badge badge--info" style="font-size: var(--font-size-xs);">${getSourceTypeLabel(s.type)}</span>
          <span style="font-size: var(--font-size-xs); color: var(--color-text-tertiary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 250px; display: inline-block; vertical-align: middle;">
            ${escapeHtml(s.url)}
          </span>
        </div>
        <div class="api-source-item__actions">
          <button class="btn btn--secondary btn--sm source-test-btn" data-source-id="${s.id}">Tester</button>
          <button class="btn btn--primary btn--sm source-import-btn" data-source-id="${s.id}">Importer</button>
          <button class="btn btn--ghost btn--sm source-delete-btn" data-source-id="${s.id}" style="color: var(--color-danger-500);">✕</button>
        </div>
        <div class="api-source__status" id="source-status-${s.id}"></div>
      </div>
    `).join('')
    : '<p style="font-size: var(--font-size-sm); color: var(--color-text-tertiary);">Aucune source configuree.</p>';

  const typeOptions = SOURCE_TYPES.map(t =>
    `<option value="${t.value}">${t.label}</option>`
  ).join('');

  return `
    <div class="card settings-card settings-card--sources" id="settings-sources">
      <div class="card__header">
        <h3 class="card__title"><span class="card__title-icon">🔌</span> Sources externes (API)</h3>
        <span class="badge badge--neutral">${sources.length}</span>
      </div>
      <p style="font-size: var(--font-size-xs); color: var(--color-text-secondary); margin-bottom: var(--space-4);">
        Configurez des endpoints JSON pour alimenter la matrice en membres, compétences ou groupes.
      </p>

      <div class="api-source-list" id="api-source-list">
        ${sourceListHtml}
      </div>

      <details class="api-source-form-details" style="margin-top: var(--space-4);">
        <summary class="btn btn--secondary btn--sm" style="cursor: pointer;">+ Ajouter une source</summary>
        <div class="api-source-form" style="margin-top: var(--space-3);">
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-3);">
            <div>
              <label style="font-size: var(--font-size-xs); font-weight: var(--font-weight-semibold); display: block; margin-bottom: var(--space-1);">Nom</label>
              <input type="text" class="form-input" id="new-source-name" placeholder="Ex: Skills Équipe X" />
            </div>
            <div>
              <label style="font-size: var(--font-size-xs); font-weight: var(--font-weight-semibold); display: block; margin-bottom: var(--space-1);">Type</label>
              <select class="form-select" id="new-source-type">${typeOptions}</select>
            </div>
          </div>
          <div style="margin-top: var(--space-3);">
            <label style="font-size: var(--font-size-xs); font-weight: var(--font-weight-semibold); display: block; margin-bottom: var(--space-1);">URL</label>
            <input type="url" class="form-input" id="new-source-url" placeholder="https://example.com/api/skills.json" />
          </div>
          <div style="margin-top: var(--space-3);">
            <label style="font-size: var(--font-size-xs); font-weight: var(--font-weight-semibold); display: block; margin-bottom: var(--space-1);">Token (optionnel)</label>
            <input type="password" class="form-input" id="new-source-token" placeholder="Bearer token" />
          </div>
          <button class="btn btn--primary btn--sm" id="new-source-save" style="margin-top: var(--space-3);">Enregistrer la source</button>
        </div>
      </details>

      <details style="margin-top: var(--space-4);">
        <summary style="font-size: var(--font-size-xs); color: var(--color-text-secondary); cursor: pointer;">Formats JSON attendus</summary>
        <div style="display: flex; flex-direction: column; gap: var(--space-3); margin-top: var(--space-2);">
          <div>
            <strong style="font-size: var(--font-size-xs);">Type : Membres + Skills</strong>
            <pre style="font-size: var(--font-size-xs); background: var(--color-bg-tertiary); padding: var(--space-2); border-radius: var(--radius-md); overflow-x: auto;">{ "members": [{ "name": "Alice", "role": "Dev", "groups": ["Tribu X"],
    "skills": { "JavaScript": { "level": 4, "appetence": 2 }, "React": 3 } }] }</pre>
          </div>
          <div>
            <strong style="font-size: var(--font-size-xs);">Type : Liste de skills</strong>
            <pre style="font-size: var(--font-size-xs); background: var(--color-bg-tertiary); padding: var(--space-2); border-radius: var(--radius-md); overflow-x: auto;">{ "skills": ["JavaScript", "React", "Docker", "Kubernetes"] }</pre>
          </div>
          <div>
            <strong style="font-size: var(--font-size-xs);">Type : Groupes</strong>
            <pre style="font-size: var(--font-size-xs); background: var(--color-bg-tertiary); padding: var(--space-2); border-radius: var(--radius-md); overflow-x: auto;">{ "groups": [{ "name": "Mission X", "members": ["Alice", "Bob"] },
             { "name": "Tribu Data", "members": ["Alice", "Charlie"] }] }</pre>
          </div>
        </div>
      </details>
    </div>
  `;
}

/**
 * Render the backup and data management card.
 */
function renderBackupCard(hasData) {
  return `
    <div class="card settings-card settings-card--backup" id="settings-backup">
      <div class="card__header">
        <h3 class="card__title"><span class="card__title-icon">💾</span> Sauvegarde & Données</h3>
      </div>
      ${hasData ? `
        <div class="export-formats">
          <p class="settings-card__description">Choisissez un format d'export. La previsualisation s'affiche avant le telechargement.</p>
          <div class="export-formats__grid">
            <button class="export-format-card" id="export-json-btn">
              <span class="export-format-card__icon">{ }</span>
              <span class="export-format-card__title">JSON</span>
              <span class="export-format-card__desc">Backup complet, reimportable</span>
            </button>
            <button class="export-format-card" id="export-md-btn">
              <span class="export-format-card__icon">MD</span>
              <span class="export-format-card__title">Markdown</span>
              <span class="export-format-card__desc">Lisible, ideal pour Confluence/Wiki</span>
            </button>
            <button class="export-format-card" id="export-xlsx-btn">
              <span class="export-format-card__icon">XLS</span>
              <span class="export-format-card__title">Excel</span>
              <span class="export-format-card__desc">3 onglets : Matrice, Appetences, Analyse</span>
            </button>
          </div>
        </div>
      ` : ''}
      <div class="export-formats__footer">
        <label class="btn btn--secondary settings-backup__import-label">
          Importer JSON
          <input type="file" accept=".json" id="settings-import-json" class="settings-backup__file-input" />
        </label>
        ${hasData ? `
          <div class="settings-backup__spacer"></div>
          <button class="btn btn--ghost settings-backup__reset-btn" id="settings-reset-btn">Effacer toutes les données</button>
        ` : ''}
      </div>
    </div>
  `;
}

// ============================================================
// Event bindings
// ============================================================

/**
 * Bind all events for the settings view.
 * @param {HTMLElement} container
 */
function bindSettingsEvents(container) {
  // --- Copier pour Slack ---
  container.querySelector('#settings-copy-slack')?.addEventListener('click', () => {
    const { categories } = getState();
    const lines = Object.entries(categories || {})
      .filter(([, skills]) => skills.length > 0)
      .map(([cat, skills]) => `## ${cat}\n${skills.map(s => `- ${s}`).join('\n')}`);
    if (!lines.length) { toastWarning('Aucune catégorie à copier.'); return; }
    navigator.clipboard.writeText(lines.join('\n\n'))
      .then(() => toastSuccess('Référentiel copié en texte.'))
      .catch(() => toastError('Impossible d\'accéder au presse-papiers.'));
  });

  // --- Drag and drop categories / skills ---
  initDragDrop(container);

  // --- Renommage inline des catégories ---
  container.querySelectorAll('.cat-card__title').forEach(title => {
    title.addEventListener('click', () => {
      const card = title.closest('.cat-card');
      const oldName = card.dataset.category;
      let cancelled = false;

      const input = document.createElement('input');
      input.type = 'text';
      input.value = oldName;
      input.className = 'form-input';
      input.style.cssText = 'font-size: var(--font-size-sm); font-weight: var(--font-weight-semibold); padding: 2px 6px; height: 24px; min-width: 80px;';
      title.replaceWith(input);
      input.select();

      const commit = () => {
        if (cancelled) return;
        const newName = input.value.trim();
        if (!newName || newName === oldName) { input.replaceWith(title); return; }
        const state = getState();
        if (state.categories[newName] !== undefined) {
          toastError(`La catégorie « ${newName} » existe déjà.`);
          setTimeout(() => input.select(), 0);
          return;
        }
        const entries = Object.entries(state.categories);
        const idx = entries.findIndex(([k]) => k === oldName);
        if (idx < 0) return;
        entries[idx] = [newName, entries[idx][1]];
        updateCategories(Object.fromEntries(entries));
        saveActiveTemplate();
        toastSuccess(`Catégorie renommée en « ${newName} ».`);
      };

      input.addEventListener('blur', commit);
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); input.blur(); }
        if (e.key === 'Escape') { cancelled = true; input.replaceWith(title); }
      });
    });
  });

  // --- Summary navigation (scroll + scrollspy) ---
  const summaryLinks = container.querySelectorAll('.settings-summary__link');

  const setActiveLink = (id) => {
    summaryLinks.forEach(l => {
      l.classList.toggle('settings-summary__link--active', l.dataset.target === id);
    });
  };

  summaryLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      setActiveLink(link.dataset.target);
      const target = document.getElementById(link.dataset.target);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  // Scrollspy : active le lien correspondant à la section visible
  const sections = [...summaryLinks]
    .map(l => document.getElementById(l.dataset.target))
    .filter(Boolean);

  if (sections.length && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) setActiveLink(entry.target.id);
      });
    }, { rootMargin: '-10% 0px -75% 0px', threshold: 0 });

    sections.forEach(s => observer.observe(s));

    // Nettoyage quand la vue est remplacée (re-render ou changement de vue)
    const nav = container.querySelector('#settings-summary');
    if (nav) {
      const mo = new MutationObserver(() => observer.disconnect());
      mo.observe(nav.parentNode || container, { childList: true, subtree: false });
    }
  }

  // --- Category management ---
  container.querySelector('#settings-auto-categorize')?.addEventListener('click', () => {
    const state = getState();
    const allSkills = getAllSkillNames(state.members);
    if (allSkills.length === 0) {
      toastWarning('Aucune compétence a catégoriser. Importez des données d\'abord.');
      return;
    }
    const currentCats = state.categories || {};
    const newCats = autoCategorize(allSkills);

    // Construire le comparatif avant / apres
    const renderCatList = (cats) => {
      const entries = Object.entries(cats);
      if (entries.length === 0) return '<em style="color: var(--color-text-tertiary);">Aucune catégorie</em>';
      return entries.map(([name, skills]) =>
        `<div style="margin-bottom: var(--space-2);">
          <strong style="color: var(--color-text-primary);">${escapeHtml(name)}</strong>
          <span style="color: var(--color-text-tertiary);"> (${skills.length})</span>
          <div style="display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px;">
            ${skills.map(s => `<span class="badge badge--neutral" style="font-size: var(--font-size-xs);">${escapeHtml(s)}</span>`).join('')}
          </div>
        </div>`
      ).join('');
    };

    showModal({
      title: 'Classer automatiquement les compétences',
      body: `
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-4); max-height: 400px; padding: 0 10px; overflow-y: auto;">
          <div>
            <div style="font-weight: var(--font-weight-semibold); color: var(--color-text-secondary); margin-bottom: var(--space-2); font-size: var(--font-size-sm);">Avant</div>
            <div style="padding: var(--space-3); background: var(--color-bg-secondary); border-radius: var(--radius-md); border: 1px solid var(--color-border);">
              ${renderCatList(currentCats)}
            </div>
          </div>
          <div>
            <div style="font-weight: var(--font-weight-semibold); color: var(--color-primary); margin-bottom: var(--space-2); font-size: var(--font-size-sm);">Après</div>
            <div style="padding: var(--space-3); background: rgba(99, 102, 241, 0.05); border-radius: var(--radius-md); border: 1px solid var(--color-primary-200);">
              ${renderCatList(newCats)}
            </div>
          </div>
        </div>
      `,
      confirmLabel: 'Appliquer',
      confirmClass: 'btn--primary',
      onConfirm: () => {
        updateCategories(newCats);
        saveActiveTemplate();
        toastSuccess('Catégories classées et enregistrées.');
      },
    });
  });

  container.querySelector('#settings-add-category')?.addEventListener('click', () => {
    const input = container.querySelector('#settings-new-category');
    const name = input.value.trim();
    if (!name) return;
    const state = getState();
    const cats = { ...state.categories };
    if (!cats[name]) cats[name] = [];
    updateCategories(cats);
    saveActiveTemplate();
    input.value = '';
    toastSuccess(`Catégorie "${name}" ajoutée.`);
  });

  container.querySelectorAll('.category-remove-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const catName = btn.dataset.category;
      const state = getState();
      const cats = { ...state.categories };
      delete cats[catName];
      updateCategories(cats);
      saveActiveTemplate();
      toastSuccess(`Catégorie "${catName}" supprimée.`);
    });
  });

  // Ajouter une competence dans une categorie
  container.querySelectorAll('.add-skill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const catName = btn.dataset.category;
      const input = container.querySelector(`.add-skill-input[data-category="${catName}"]`);
      const skillName = input.value.trim();
      if (!skillName) return;

      const state = getState();
      const cats = { ...state.categories };
      if (!cats[catName]) cats[catName] = [];
      if (cats[catName].includes(skillName)) {
        toastWarning(`« ${skillName} » existe déjà dans ${catName}.`);
        return;
      }
      cats[catName] = [...cats[catName], skillName];
      updateCategories(cats);

      // Ajouter la competence a tous les membres (level 0, appetence 0)
      const members = state.members.map(m => {
        if (!m.skills[skillName]) {
          return { ...m, skills: { ...m.skills, [skillName]: { level: 0, appetence: 0 } } };
        }
        return m;
      });
      replaceMembers(members);
      saveActiveTemplate();
      toastSuccess(`Compétence « ${skillName} » ajoutée dans ${catName}.`);

      // Re-focaliser l'input après le re-rendu déclenché par les mutations d'état
      setTimeout(() => {
        container.querySelector(`.add-skill-input[data-category="${catName}"]`)?.focus();
      }, 0);
    });
  });

  // Valider avec Enter dans l'input de competence
  container.querySelectorAll('.add-skill-input').forEach(input => {
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        container.querySelector(`.add-skill-btn[data-category="${input.dataset.category}"]`)?.click();
      }
    });
  });

  // Retirer une competence d'une categorie (clic sur le badge)
  container.querySelectorAll('.skill-remove-badge').forEach(badge => {
    badge.addEventListener('click', () => {
      const catName = badge.dataset.category;
      const skillName = badge.dataset.skill;
      const state = getState();
      const cats = { ...state.categories };
      if (cats[catName]) {
        cats[catName] = cats[catName].filter(s => s !== skillName);
        if (cats[catName].length === 0) delete cats[catName];
        updateCategories(cats);
        saveActiveTemplate();
        toastSuccess(`« ${skillName} » retire de ${catName}.`);
      }
    });
  });

  // Assigner une competence non categorisee a une categorie (clic sur le texte)
  container.querySelectorAll('.skill-move-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const skillName = btn.dataset.skill;
      const state = getState();
      const cats = Object.keys(state.categories || {});

      if (cats.length === 0) {
        toastWarning('Aucune catégorie disponible. Créez-en une d\'abord.');
        return;
      }

      const optionsHtml = cats.map(c =>
        `<button class="btn btn--secondary btn--sm cat-assign-btn" data-category="${escapeHtml(c)}">${escapeHtml(c)}</button>`
      ).join('');

      const backdrop = showModal({
        title: `Assigner « ${skillName} »`,
        body: `
          <p style="font-size: var(--font-size-sm); color: var(--color-text-secondary); margin-bottom: var(--space-3);">
            Choisissez la catégorie de destination :
          </p>
          <div class="cat-assign-list">${optionsHtml}</div>
        `,
        confirmLabel: 'Annuler',
        confirmClass: 'btn--ghost',
        onConfirm: () => {},
      });

      backdrop.querySelectorAll('.cat-assign-btn').forEach(catBtn => {
        catBtn.addEventListener('click', () => {
          const catName = catBtn.dataset.category;
          const current = getState();
          const updated = { ...current.categories };
          if (!updated[catName].includes(skillName)) {
            updated[catName] = [...updated[catName], skillName];
            updateCategories(updated);
            saveActiveTemplate();
            toastSuccess(`« ${skillName} » assignee a "${catName}".`);
          }
          closeModal();
        });
      });
    });
  });

  // Supprimer une competence non categorisee (clic sur ✕)
  container.querySelectorAll('.skill-delete-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const skillName = btn.dataset.skill;
      const confirmed = await confirm(
        'Supprimer la compétence',
        `Supprimer « ${skillName} » de tous les membres ? Cette action est irréversible.`
      );
      if (!confirmed) return;
      removeSkill(skillName);
      saveActiveTemplate();
      toastSuccess(`Compétence « ${skillName} » supprimée.`);
    });
  });

  // --- Member management ---
  container.querySelectorAll('.member-edit-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const card = btn.closest('.settings-member-card');
      card.querySelectorAll('.member-display').forEach(el => el.style.display = 'none');
      card.querySelectorAll('.member-edit-input').forEach(el => el.style.display = '');
      card.querySelector('.member-edit-btn').style.display = 'none';
      card.querySelector('.member-delete-btn').style.display = 'none';
      card.querySelector('.member-save-btn').style.display = '';
      card.querySelector('.member-cancel-btn').style.display = '';
    });
  });

  container.querySelectorAll('.member-save-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const card = btn.closest('.settings-member-card');
      const memberId = card.dataset.memberId;
      const name = card.querySelector('.member-edit-input[data-field="name"]').value.trim();
      const role = card.querySelector('.member-edit-input[data-field="role"]').value.trim();
      const appetences = card.querySelector('.member-edit-input[data-field="appetences"]').value.trim();
      const groupsRaw = card.querySelector('.member-edit-input[data-field="groups"]').value.trim();
      const groups = groupsRaw ? groupsRaw.split(',').map(g => g.trim()).filter(Boolean) : [];

      if (!name) {
        toastError('Le nom ne peut pas être vide.');
        return;
      }

      updateMember(memberId, { name, role, appetences, groups });
      saveActiveTemplate();
      toastSuccess(`Membre "${name}" mis à jour.`);
    });
  });

  container.querySelectorAll('.member-cancel-btn').forEach(btn => {
    btn.addEventListener('click', () => renderSettingsView(container));
  });

  container.querySelectorAll('.member-delete-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const card = btn.closest('.settings-member-card');
      const memberId = card.dataset.memberId;
      const name = card.querySelector('.member-display[data-field="name"]').textContent;

      const confirmed = await confirm(
        'Supprimer le membre',
        `Supprimer définitivement « ${name} » et toutes ses compétences ?`
      );
      if (!confirmed) return;

      removeMember(memberId);
      saveActiveTemplate();
      toastSuccess(`Membre "${name}" supprime.`);
    });
  });

  // --- Autocomplete sur appétences et groupes (édition) ---
  const acGroups = () => getAllGroups(getState().members);
  const acAppetences = () => getAllAppetences(getState().members);
  container.querySelectorAll('.member-edit-input[data-field="groups"]').forEach(input => {
    attachAutocomplete(input, acGroups);
  });
  container.querySelectorAll('.member-edit-input[data-field="appetences"]').forEach(input => {
    attachAutocomplete(input, acAppetences);
  });
  // Autocomplete sur le formulaire d'ajout
  const addGroupsInput = container.querySelector('#member-add-groups');
  if (addGroupsInput) attachAutocomplete(addGroupsInput, acGroups);

  // --- Add member ---
  const memberAddBtn = container.querySelector('#member-add-btn');
  memberAddBtn?.addEventListener('click', () => {
    const name = container.querySelector('#member-add-name')?.value.trim();
    if (!name) {
      toastError('Le nom est obligatoire.');
      container.querySelector('#member-add-name')?.focus();
      return;
    }
    const role = container.querySelector('#member-add-role')?.value.trim() || '';
    const groupsRaw = container.querySelector('#member-add-groups')?.value.trim() || '';
    const groups = groupsRaw ? groupsRaw.split(',').map(g => g.trim()).filter(Boolean) : [];

    const state = getState();
    const allSkillNames = getAllSkillNames(state.members);
    const skills = Object.fromEntries(allSkillNames.map(s => [s, { level: 0, appetence: 0 }]));

    const member = createMember({ name, role, groups, skills });
    addMembers([member]);
    saveActiveTemplate();
    toastSuccess(`Membre « ${name} » ajouté.`);
  });

  container.querySelector('#member-add-name')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') memberAddBtn?.click();
  });

  // --- Groupes ---
  bindGroupsEvents(container);

  // --- Objectifs d'équipe ---
  container.querySelector('#objective-add-btn')?.addEventListener('click', () => {
    const select = container.querySelector('#objective-add-skill');
    const skill = select?.value;
    if (!skill) return;
    const state = getState();
    const objectives = { ...state.objectives, [skill]: { minExperts: 2 } };
    updateState({ objectives });
    syncObjectivesToPb(objectives);
    saveActiveTemplate();
    toastSuccess(`Objectif ajouté pour « ${skill} ».`);
  });

  container.querySelectorAll('.objective-target-select').forEach(select => {
    select.addEventListener('change', () => {
      const skill = select.dataset.skill;
      const val = parseInt(select.value, 10);
      const state = getState();
      const objectives = { ...state.objectives, [skill]: { minExperts: val } };
      updateState({ objectives });
      syncObjectivesToPb(objectives);
      saveActiveTemplate();
    });
  });

  container.querySelectorAll('.objective-remove-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const skill = btn.dataset.skill;
      const state = getState();
      const objectives = { ...state.objectives };
      delete objectives[skill];
      updateState({ objectives });
      syncObjectivesToPb(objectives);
      saveActiveTemplate();
      toastSuccess(`Objectif retiré pour « ${skill} ».`);
    });
  });

  // --- Thresholds & Display ---
  container.querySelector('#setting-critical-threshold')?.addEventListener('change', (e) => {
    updateSettings({ criticalThreshold: parseInt(e.target.value, 10) });
    toastSuccess('Seuil critique mis à jour.');
  });

  container.querySelector('#setting-skill-max-length')?.addEventListener('change', (e) => {
    updateSettings({ skillNameMaxLength: parseInt(e.target.value, 10) });
    toastSuccess('Troncature mise à jour.');
  });

  // --- CSV delimiter ---
  container.querySelectorAll('input[name="csv-delimiter"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      const value = e.target.value === 'tab' ? '\t' : e.target.value;
      updateSettings({ csvDelimiter: value });
      toastSuccess('Séparateur CSV mis à jour.');
    });
  });

  // --- API Sources ---
  bindApiSourcesEvents(container);

  // --- Backup & Data : Export formats ---
  container.querySelector('#export-json-btn')?.addEventListener('click', () => {
    const state = getState();
    const json = exportJSON(state);
    showExportPreview('JSON', json, 'skills-matrix-backup.json', 'application/json');
  });

  container.querySelector('#export-md-btn')?.addEventListener('click', () => {
    const state = getState();
    const threshold = state.settings?.criticalThreshold ?? 2;
    const md = exportMarkdown(state.members, state.categories || {}, threshold, state.objectives || {});
    showExportPreview('Markdown', md, 'skills-matrix.md', 'text/markdown');
  });

  container.querySelector('#export-xlsx-btn')?.addEventListener('click', async () => {
    try {
      await loadXlsxLibrary();
      const state = getState();
      const threshold = state.settings?.criticalThreshold ?? 2;
      const blob = exportXLSX(state.members, state.categories || {}, threshold, state.objectives || {});
      showExportPreview('Excel', null, 'skills-matrix.xlsx', null, blob);
    } catch (err) {
      toastError(err.message || 'Erreur lors de la génération XLSX.');
    }
  });

  container.querySelector('#settings-import-json')?.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
      const text = await file.text();
      const data = parseJSON(text);
      if (!data) {
        toastError('Ce fichier n’est pas une sauvegarde Skills Matrix : il doit contenir une liste « members ».');
        return;
      }
      const n = data.members.length;
      const confirmed = await confirmReplace(
        'Importer une sauvegarde JSON',
        `Les données actuelles seront remplacées par celles du fichier (${n} membre${n > 1 ? 's' : ''}).`,
        `Remplacer ${currentMembersLabel()}`
      );
      if (!confirmed) return;

      const { setState } = await import('../state.js?v=2026.12.10.2');
      setState(data);
      toastSuccess(`Sauvegarde importée : ${n} membre${n > 1 ? 's' : ''}.`);
    } catch (err) {
      toastError(`Le fichier n’a pas pu être lu (${err.message}).`);
    }
    e.target.value = '';
  });

  container.querySelector('#settings-reset-btn')?.addEventListener('click', async () => {
    const confirmed = await confirmReplace(
      'Effacer toutes les données',
      'Membres, compétences, catégories, objectifs et réglages de ce navigateur seront effacés. Les modèles enregistrés en base ne sont pas touchés.',
      'Tout effacer'
    );
    if (!confirmed) return;

    const { resetState } = await import('../state.js?v=2026.12.10.2');
    resetState();
    toastWarning('Toutes les données ont été effacées.');
  });
}

/**
 * Bind events for the API sources section.
 */
function bindApiSourcesEvents(container) {
  const setStatus = (sourceId, msg, type) => {
    const el = container.querySelector(`#source-status-${sourceId}`);
    if (!el) return;
    el.textContent = msg;
    el.className = 'api-source__status';
    if (type) el.classList.add('api-source__status--' + type);
    el.style.display = msg ? 'block' : 'none';
  };

  // Add new source
  container.querySelector('#new-source-save')?.addEventListener('click', () => {
    const name = container.querySelector('#new-source-name')?.value.trim();
    const url = container.querySelector('#new-source-url')?.value.trim();
    const token = container.querySelector('#new-source-token')?.value.trim() || '';
    const type = container.querySelector('#new-source-type')?.value || 'members';

    if (!name || !url) {
      toastError('Nom et URL sont requis.');
      return;
    }

    addApiSource({ name, url, token, type });
    toastSuccess(`Source "${name}" ajoutée.`);
    renderSettingsView(container);
  });

  // Test source
  container.querySelectorAll('.source-test-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const sourceId = btn.dataset.sourceId;
      const sources = loadApiSources();
      const source = sources.find(s => s.id === sourceId);
      if (!source) return;

      setStatus(sourceId, 'Connexion en cours...', 'info');
      const result = await testConnection(source.url, source.token, source.type);

      if (result.success) {
        setStatus(sourceId, `OK - ${result.summary}`, 'success');
      } else {
        setStatus(sourceId, result.error, 'error');
      }
    });
  });

  // Import source
  container.querySelectorAll('.source-import-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const sourceId = btn.dataset.sourceId;
      const sources = loadApiSources();
      const source = sources.find(s => s.id === sourceId);
      if (!source) return;

      setStatus(sourceId, 'Import en cours...', 'info');
      const result = await testConnection(source.url, source.token, source.type);

      if (!result.success) {
        setStatus(sourceId, result.error, 'error');
        return;
      }

      if (source.type === 'members') {
        const members = convertApiDataToMembers(result.data);
        const confirmed = await confirm(
          'Importer les membres',
          `Importer ${members.length} membre${members.length > 1 ? 's' : ''} ? Cela remplacera les données existantes.`
        );
        if (!confirmed) { setStatus(sourceId, 'Import annule', 'info'); return; }

        replaceMembers(members);
        setStatus(sourceId, `${members.length} membre${members.length > 1 ? 's' : ''} importes`, 'success');
        toastSuccess(`${members.length} membre${members.length > 1 ? 's' : ''} importes depuis "${source.name}".`);

      } else if (source.type === 'skills') {
        const skills = convertApiDataToSkills(result.data);
        const state = getState();
        const existingSkills = getAllSkillNames(state.members);
        const newSkills = skills.filter(s => !existingSkills.includes(s));

        if (newSkills.length === 0) {
          setStatus(sourceId, 'Toutes les compétences existent déjà', 'info');
          return;
        }

        // Ajouter les skills vides a tous les membres existants
        const updatedMembers = state.members.map(m => {
          const memberSkills = { ...m.skills };
          for (const skill of newSkills) {
            if (!memberSkills[skill]) memberSkills[skill] = { level: 0, appetence: 0 };
          }
          return { ...m, skills: memberSkills };
        });
        replaceMembers(updatedMembers);
        setStatus(sourceId, `${newSkills.length} compétence${newSkills.length > 1 ? 's' : ''} ajoutée${newSkills.length > 1 ? 's' : ''}`, 'success');
        toastSuccess(`${newSkills.length} compétence${newSkills.length > 1 ? 's' : ''} ajoutée${newSkills.length > 1 ? 's' : ''} depuis "${source.name}".`);

      } else if (source.type === 'groups') {
        const state = getState();
        if (state.members.length === 0) {
          setStatus(sourceId, 'Importez des membres avant les groupes', 'error');
          return;
        }
        const updatedMembers = applyGroupsToMembers(result.data, state.members);
        replaceMembers(updatedMembers);
        const groupCount = result.data.groups.length;
        setStatus(sourceId, `${groupCount} groupe${groupCount > 1 ? 's' : ''} appliqué${groupCount > 1 ? 's' : ''}`, 'success');
        toastSuccess(`${groupCount} groupe${groupCount > 1 ? 's' : ''} appliqué${groupCount > 1 ? 's' : ''} depuis "${source.name}".`);
      }
    });
  });

  // Delete source
  container.querySelectorAll('.source-delete-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const sourceId = btn.dataset.sourceId;
      removeApiSource(sourceId);
      toastInfo('Source supprimée.');
      renderSettingsView(container);
    });
  });
}

// ============================================================
// Group management events
// ============================================================

/**
 * Bind events for the groups management card.
 * Handles rename, delete, add, bulk assignment, and paste import.
 * @param {HTMLElement} container
 */
function bindGroupsEvents(container) {
  // --- Ajouter un groupe ---
  container.querySelector('#group-add-btn')?.addEventListener('click', () => {
    const input = container.querySelector('#group-add-name');
    const name = input?.value.trim();
    if (!name) return;
    const groups = getAllGroups(getState().members);
    if (groups.includes(name)) {
      toastWarning(`Le groupe « ${name} » existe déjà.`);
      return;
    }
    // Creer le groupe en l'ajoutant a un membre fictif? Non : on l'ajoute a aucun membre,
    // mais on peut avertir que le groupe sera visible une fois affecte
    toastInfo(`Groupe « ${name} » pret. Affectez-y des membres via l'affectation en masse.`);
    input.value = '';
    // Forcer l'ajout dans la UI en mettant a jour un membre temporaire? Non, il faut stocker en referentiel.
    // Pour l'instant, on re-render apres que l'utilisateur ajoute via bulk
  });
  container.querySelector('#group-add-name')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') container.querySelector('#group-add-btn')?.click();
  });

  // --- Renommer un groupe ---
  container.querySelectorAll('.group-rename-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const row = btn.closest('.group-row');
      const oldName = btn.dataset.group;
      const nameEl = row.querySelector('.group-row__name');

      const input = document.createElement('input');
      input.type = 'text';
      input.value = oldName;
      input.className = 'form-input';
      input.style.cssText = 'font-size: var(--font-size-sm); padding: 2px 6px; height: 24px; min-width: 80px; max-width: 200px;';
      nameEl.replaceWith(input);
      input.select();

      let committed = false;
      const commit = () => {
        if (committed) return;
        committed = true;
        const newName = input.value.trim();
        if (!newName || newName === oldName) {
          renderSettingsView(container);
          return;
        }
        const groups = getAllGroups(getState().members);
        if (groups.includes(newName)) {
          toastError(`Le groupe « ${newName} » existe déjà.`);
          renderSettingsView(container);
          return;
        }
        renameGroup(oldName, newName);
        saveActiveTemplate();
        toastSuccess(`Groupe renommé en « ${newName} ».`);
      };

      input.addEventListener('blur', commit);
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); input.blur(); }
        if (e.key === 'Escape') { committed = true; renderSettingsView(container); }
      });
    });
  });

  // --- Supprimer un groupe ---
  container.querySelectorAll('.group-delete-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const groupName = btn.dataset.group;
      const state = getState();
      const count = state.members.filter(m => (m.groups || []).includes(groupName)).length;
      const confirmed = await confirm(
        'Supprimer le groupe',
        `Supprimer « ${groupName} » ? Il sera retire de ${count} membre${count > 1 ? 's' : ''}.`
      );
      if (!confirmed) return;
      removeGroup(groupName);
      saveActiveTemplate();
      toastSuccess(`Groupe « ${groupName} » supprime.`);
    });
  });

  // --- Bulk : compteur ---
  const updateBulkCount = () => {
    const checks = container.querySelectorAll('.bulk-member-check:checked');
    const countEl = container.querySelector('#bulk-count');
    if (countEl) countEl.textContent = `${checks.length} sélectionné${checks.length > 1 ? 's' : ''}`;
  };
  container.querySelectorAll('.bulk-member-check').forEach(cb => {
    cb.addEventListener('change', updateBulkCount);
  });
  container.querySelector('#bulk-select-all')?.addEventListener('click', () => {
    container.querySelectorAll('.bulk-member-check').forEach(cb => { cb.checked = true; });
    updateBulkCount();
  });
  container.querySelector('#bulk-select-none')?.addEventListener('click', () => {
    container.querySelectorAll('.bulk-member-check').forEach(cb => { cb.checked = false; });
    updateBulkCount();
  });

  // --- Bulk : nouveau groupe toggle ---
  container.querySelector('#bulk-group-select')?.addEventListener('change', (e) => {
    const newInput = container.querySelector('#bulk-new-group-name');
    if (newInput) newInput.style.display = e.target.value === '__new__' ? '' : 'none';
  });

  // --- Bulk : ajouter au groupe ---
  container.querySelector('#bulk-add-to-group')?.addEventListener('click', () => {
    const select = container.querySelector('#bulk-group-select');
    let groupName = select?.value;
    if (groupName === '__new__') {
      groupName = container.querySelector('#bulk-new-group-name')?.value.trim();
      if (!groupName) { toastError('Entrez un nom de groupe.'); return; }
    }
    if (!groupName) { toastWarning('Choisissez un groupe.'); return; }

    const ids = [...container.querySelectorAll('.bulk-member-check:checked')].map(cb => cb.dataset.memberId);
    if (ids.length === 0) { toastWarning('Sélectionnez au moins un membre.'); return; }

    const state = getState();
    let changed = 0;
    for (const m of state.members) {
      if (ids.includes(m.id)) {
        if (!m.groups) m.groups = [];
        if (!m.groups.includes(groupName)) {
          m.groups.push(groupName);
          changed++;
        }
      }
    }
    if (changed === 0) { toastInfo('Tous les membres sélectionnés sont déjà dans ce groupe.'); return; }
    replaceMembers(state.members);
    saveActiveTemplate();
    toastSuccess(`${changed} membre${changed > 1 ? 's' : ''} ajouté${changed > 1 ? 's' : ''} au groupe « ${groupName} ».`);
  });

  // --- Bulk : retirer du groupe ---
  container.querySelector('#bulk-remove-from-group')?.addEventListener('click', () => {
    const select = container.querySelector('#bulk-group-select');
    let groupName = select?.value;
    if (!groupName || groupName === '__new__') { toastWarning('Choisissez un groupe existant.'); return; }

    const ids = [...container.querySelectorAll('.bulk-member-check:checked')].map(cb => cb.dataset.memberId);
    if (ids.length === 0) { toastWarning('Sélectionnez au moins un membre.'); return; }

    const state = getState();
    let changed = 0;
    for (const m of state.members) {
      if (ids.includes(m.id) && Array.isArray(m.groups)) {
        const idx = m.groups.indexOf(groupName);
        if (idx !== -1) { m.groups.splice(idx, 1); changed++; }
      }
    }
    if (changed === 0) { toastInfo('Aucun des membres sélectionnés n\'est dans ce groupe.'); return; }
    replaceMembers(state.members);
    saveActiveTemplate();
    toastSuccess(`${changed} membre${changed > 1 ? 's' : ''} retiré${changed > 1 ? 's' : ''} du groupe « ${groupName} ».`);
  });

  // --- Import coller : preview en temps reel ---
  const textarea = container.querySelector('#group-import-textarea');
  const previewEl = container.querySelector('#group-import-preview');
  const applyBtn = container.querySelector('#group-import-apply');

  let parsedImport = [];

  const parseGroupImport = (text) => {
    if (!text.trim()) return [];
    const lines = text.trim().split('\n');
    const result = [];
    for (const line of lines) {
      const sep = line.includes(';') ? ';' : line.includes('\t') ? '\t' : null;
      if (!sep) { result.push({ raw: line, error: 'Format invalide (séparateur ; ou tab attendu)' }); continue; }
      const parts = line.split(sep).map(p => p.trim());
      if (parts.length < 2 || !parts[0]) { result.push({ raw: line, error: 'Nom de membre manquant' }); continue; }
      const memberName = parts[0];
      const groups = parts.slice(1).join(',').split(',').map(g => g.trim()).filter(Boolean);
      if (groups.length === 0) { result.push({ raw: line, error: 'Aucun groupe specifie' }); continue; }
      // Matcher le membre par nom (insensible a la casse)
      const state = getState();
      const member = state.members.find(m => m.name.toLowerCase() === memberName.toLowerCase());
      result.push({ raw: line, memberName, groups, memberId: member?.id || null, matched: !!member });
    }
    return result;
  };

  const renderImportPreview = () => {
    if (!previewEl || !textarea) return;
    parsedImport = parseGroupImport(textarea.value);
    if (parsedImport.length === 0) {
      previewEl.innerHTML = '';
      if (applyBtn) applyBtn.disabled = true;
      return;
    }
    const hasErrors = parsedImport.some(p => p.error || !p.matched);
    const valid = parsedImport.filter(p => !p.error && p.matched);
    previewEl.innerHTML = `
      <div class="group-import-preview__summary">
        <span class="badge badge--info">${valid.length} valide${valid.length > 1 ? 's' : ''}</span>
        ${hasErrors ? `<span class="badge badge--warning">${parsedImport.length - valid.length} problème${(parsedImport.length - valid.length) > 1 ? 's' : ''}</span>` : ''}
      </div>
      <div class="group-import-preview__rows">
        ${parsedImport.map(p => {
          if (p.error) return `<div class="group-import-preview__row group-import-preview__row--error"><span>${escapeHtml(p.raw)}</span><span class="group-import-preview__msg">${escapeHtml(p.error)}</span></div>`;
          if (!p.matched) return `<div class="group-import-preview__row group-import-preview__row--warn"><span>${escapeHtml(p.memberName)}</span><span class="group-import-preview__msg">Membre non trouve</span></div>`;
          return `<div class="group-import-preview__row group-import-preview__row--ok"><span>${escapeHtml(p.memberName)}</span><span>${p.groups.map(g => `<span class="badge badge--neutral" style="font-size: 10px;">${escapeHtml(g)}</span>`).join(' ')}</span></div>`;
        }).join('')}
      </div>
    `;
    if (applyBtn) applyBtn.disabled = valid.length === 0;
  };

  textarea?.addEventListener('input', debounce(renderImportPreview, 200));

  // --- Import coller : appliquer ---
  applyBtn?.addEventListener('click', () => {
    const valid = parsedImport.filter(p => !p.error && p.matched);
    if (valid.length === 0) return;
    const state = getState();
    for (const entry of valid) {
      const member = state.members.find(m => m.id === entry.memberId);
      if (!member) continue;
      if (!member.groups) member.groups = [];
      for (const g of entry.groups) {
        if (!member.groups.includes(g)) member.groups.push(g);
      }
    }
    replaceMembers(state.members);
    saveActiveTemplate();
    toastSuccess(`${valid.length} affectation${valid.length > 1 ? 's' : ''} appliquée${valid.length > 1 ? 's' : ''}.`);
  });

  // --- Import coller : effacer ---
  container.querySelector('#group-import-clear')?.addEventListener('click', () => {
    if (textarea) textarea.value = '';
    if (previewEl) previewEl.innerHTML = '';
    if (applyBtn) applyBtn.disabled = true;
    parsedImport = [];
  });
}

// ============================================================
// Drag and drop - categories and skills
// ============================================================

/**
 * Enable drag-and-drop reordering for category cards and skill badges.
 * - Drag a category card handle → reorder categories (impacts column groups in the matrix)
 * - Drag a skill badge → reorder within category or move to another category
 * @param {HTMLElement} container
 */
function initDragDrop(container) {
  let drag = null; // { type: 'cat'|'skill', category, skill? }

  const clearFeedback = () => {
    container.querySelectorAll('.cat-card--drag-over, .skill-drop-zone--drag-over')
      .forEach(el => el.classList.remove('cat-card--drag-over', 'skill-drop-zone--drag-over'));
  };

  // Register skill badges FIRST so stopPropagation prevents card dragstart
  container.querySelectorAll('.skill-remove-badge[draggable]').forEach(badge => {
    badge.addEventListener('dragstart', e => {
      drag = { type: 'skill', category: badge.dataset.category, skill: badge.dataset.skill };
      e.dataTransfer.effectAllowed = 'move';
      e.stopPropagation();
    });
  });

  // Category cards
  container.querySelectorAll('.cat-card').forEach(card => {
    card.addEventListener('dragstart', e => {
      drag = { type: 'cat', category: card.dataset.category };
      e.dataTransfer.effectAllowed = 'move';
      setTimeout(() => card.classList.add('cat-card--dragging'), 0);
    });
    card.addEventListener('dragend', () => {
      card.classList.remove('cat-card--dragging');
      clearFeedback();
      drag = null;
    });
    card.addEventListener('dragover', e => {
      if (!drag || drag.type !== 'cat' || card.dataset.category === drag.category) return;
      e.preventDefault();
      clearFeedback();
      card.classList.add('cat-card--drag-over');
    });
    card.addEventListener('drop', e => {
      e.preventDefault();
      if (!drag || drag.type !== 'cat') return;
      clearFeedback();
      const fromCat = drag.category;
      const toCat = card.dataset.category;
      if (fromCat === toCat) return;
      const entries = Object.entries(getState().categories);
      const fi = entries.findIndex(([k]) => k === fromCat);
      const ti = entries.findIndex(([k]) => k === toCat);
      if (fi < 0 || ti < 0) return;
      const [moved] = entries.splice(fi, 1);
      entries.splice(ti, 0, moved);
      const newOrder = entries.map(([k]) => k);
      updateCategories(Object.fromEntries(entries));
      saveActiveTemplate();
      if (isEquipeMode()) {
        fetch('/api/categories/order', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ order: newOrder }),
        });
      }
      drag = null;
    });
  });

  // Skill drop zones
  container.querySelectorAll('.skill-drop-zone').forEach(zone => {
    zone.addEventListener('dragover', e => {
      if (!drag || drag.type !== 'skill') return;
      e.preventDefault();
      e.stopPropagation();
      clearFeedback();
      zone.classList.add('skill-drop-zone--drag-over');
    });
    zone.addEventListener('dragleave', e => {
      if (!zone.contains(e.relatedTarget)) zone.classList.remove('skill-drop-zone--drag-over');
    });
    zone.addEventListener('drop', e => {
      e.preventDefault();
      if (!drag || drag.type !== 'skill') return;
      e.stopPropagation();
      zone.classList.remove('skill-drop-zone--drag-over');
      const { category: fromCat, skill } = drag;
      const toCat = zone.dataset.category;
      const cats = JSON.parse(JSON.stringify(getState().categories));
      const over = e.target.closest('.skill-remove-badge[data-skill]');

      if (fromCat === toCat && toCat !== '__uncategorized__') {
        // Réordonnement dans la même catégorie
        const list = cats[toCat];
        if (!list) { drag = null; return; }
        const fromIdx = list.indexOf(skill);
        const toIdx = over && over.dataset.skill !== skill ? list.indexOf(over.dataset.skill) : -1;
        if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) { drag = null; return; }
        list.splice(fromIdx, 1);
        list.splice(toIdx, 0, skill);
        updateCategories(cats);
        saveActiveTemplate();
        drag = null;
        return;
      }

      // Déplacement entre catégories
      if (fromCat !== '__uncategorized__' && cats[fromCat]) {
        cats[fromCat] = cats[fromCat].filter(s => s !== skill);
        if (cats[fromCat].length === 0) delete cats[fromCat];
      }
      if (toCat !== '__uncategorized__') {
        if (!cats[toCat]) cats[toCat] = [];
        if (!cats[toCat].includes(skill)) {
          const idx = over ? cats[toCat].indexOf(over.dataset.skill) : -1;
          idx >= 0 ? cats[toCat].splice(idx, 0, skill) : cats[toCat].push(skill);
        }
      }
      updateCategories(cats);
      saveActiveTemplate();
      drag = null;
    });
  });
}

// ============================================================
// Auto-categorization
// ============================================================

/**
 * Auto-categorize skills based on common technology groupings.
 */
function autoCategorize(skills) {
  const rules = [
    { name: 'Frontend', patterns: [/react/i, /vue/i, /angular/i, /css/i, /html/i, /sass/i, /scss/i, /tailwind/i, /bootstrap/i, /next\.?js/i, /nuxt/i, /svelte/i, /typescript/i, /javascript/i, /jquery/i, /webpack/i, /vite/i] },
    { name: 'Backend', patterns: [/node\.?js/i, /express/i, /nestjs/i, /python/i, /venv.?python/i, /django/i, /flask/i, /java\b/i, /spring/i, /\.net/i, /c#/i, /php/i, /laravel/i, /ruby/i, /rails/i, /go\b/i, /rust/i, /kotlin/i] },
    { name: 'Data & IA', patterns: [/sql/i, /postgres/i, /mysql/i, /mongo/i, /redis/i, /elastic/i, /machine.?learning/i, /deep.?learning/i, /tensorflow/i, /pytorch/i, /pandas/i, /\bdata\b/i, /\bbi\b/i, /power.?bi/i, /tableau/i, /\bia\b/i] },
    { name: 'DevOps & CI/CD', patterns: [/docker/i, /kubernetes/i, /k8s/i, /ci.?cd/i, /jenkins/i, /gitlab.?ci/i, /github.?actions/i, /devops/i, /argocd/i, /helm/i] },
    { name: 'Cloud & Infra', patterns: [/aws/i, /azure/i, /gcp/i, /terraform/i, /terragrunt/i, /ansible/i, /openstack/i, /api.?cloud/i, /proxmox/i, /vmware/i, /vagrant/i] },
    { name: 'Observabilite', patterns: [/observa/i, /grafana/i, /prometheus/i, /elk/i, /kibana/i, /logstash/i, /datadog/i, /new.?relic/i, /splunk/i, /monitoring/i, /alerting/i] },
    { name: 'Réseau & Sécurité', patterns: [/ssh/i, /vpn/i, /firewall/i, /ssl/i, /tls/i, /dns/i, /proxy/i, /nginx/i, /haproxy/i, /reseau/i, /network/i, /securite/i, /security/i, /iam/i, /oauth/i] },
    { name: 'SRE & Pratiques', patterns: [/sre/i, /devex/i, /incident/i, /postmortem/i, /reliability/i, /toil/i, /slo\b/i, /sli\b/i, /sla\b/i, /chaos/i, /on.?call/i] },
    { name: 'Methodo & Soft Skills', patterns: [/agile/i, /scrum/i, /kanban/i, /management/i, /communication/i, /leadership/i, /design.?thinking/i, /product/i, /ux/i, /\bui\b/i, /soft.?skill/i, /coach/i, /mentor/i, /facilitat/i, /okr/i, /lean/i, /safe/i] },
    { name: 'Stratégie & Conseil', patterns: [/strateg/i, /conseil/i, /consulting/i, /audit/i, /governance/i, /roadmap/i, /vision/i, /innovation/i, /transformation/i] },
  ];

  const categories = {};
  const assigned = new Set();

  for (const rule of rules) {
    const matched = skills.filter(s =>
      !assigned.has(s) && rule.patterns.some(p => p.test(s))
    );
    if (matched.length > 0) {
      categories[rule.name] = matched;
      matched.forEach(s => assigned.add(s));
    }
  }

  const unmatched = skills.filter(s => !assigned.has(s));
  if (unmatched.length > 0) {
    categories['Autres'] = unmatched;
  }

  return categories;
}
