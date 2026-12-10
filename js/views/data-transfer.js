/**
 * Données : exporter, sauvegarder, restaurer, effacer, et les sources externes (API).
 * Venu des Paramètres le 2026-12-10 (« un seul endroit pour les données ») : la page Données (views/import.js)
 * pose ces sections avec exportSectionHtml() et sourcesSectionHtml(), puis les câble avec wireDataTransferSections().
 */

import { getState, updateSettings, replaceMembers } from '../state.js?v=2026.12.10.4';
import { getAllSkillNames } from '../models/data.js?v=2026.12.10.4';
import { exportJSON, parseJSON, exportMarkdown } from '../services/exporter.js?v=2026.12.10.4';
import { exportXLSX, loadXlsxLibrary } from '../services/exporter-xlsx.js?v=2026.12.10.4';
import {
  loadApiSources, addApiSource, removeApiSource,
  testConnection, convertApiDataToMembers, convertApiDataToSkills,
  applyGroupsToMembers, SOURCE_TYPES, getSourceTypeLabel,
} from '../services/api-source.js?v=2026.12.10.4';
import { toastSuccess, toastError, toastWarning, toastInfo } from '../components/toast.js?v=2026.12.10.4';
import { confirm, showModal } from '../components/modal.js?v=2026.12.10.4';
import { confirmReplace, currentMembersLabel } from '../components/confirm-replace.js?v=2026.12.10.4';
import { downloadFile, escapeHtml } from '../utils/helpers.js?v=2026.12.10.4';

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

/**
 * CSV separator, used by every CSV export (matrix and detailed).
 * @param {Object} settings
 * @returns {string}
 */
function csvDelimiterFieldHtml(settings) {
  const options = [
    { value: ';', label: 'Point-virgule (;)' },
    { value: ',', label: 'Virgule (,)' },
    { value: 'tab', label: 'Tabulation' },
  ];
  const currentValue = settings.csvDelimiter === '\t' ? 'tab' : settings.csvDelimiter;
  return `
    <fieldset class="settings-field data-export__delimiter">
      <legend class="settings-field__label">Séparateur des exports CSV</legend>
      <div class="settings-radio-group">
        ${options.map(opt => `
          <label class="settings-radio-group__option">
            <input type="radio" name="csv-delimiter" value="${opt.value}" ${currentValue === opt.value ? 'checked' : ''} />
            ${opt.label}
          </label>
        `).join('')}
      </div>
    </fieldset>`;
}

/**
 * Render the multi-sources API card.
 */
function apiSourcesCardHtml() {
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
    : '<p style="font-size: var(--font-size-sm); color: var(--color-text-tertiary);">Aucune source configurée.</p>';

  const typeOptions = SOURCE_TYPES.map(t =>
    `<option value="${t.value}">${t.label}</option>`
  ).join('');

  return `
    <div class="card settings-card" id="data-sources">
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
 * Export, backup, restore and reset: everything that takes data out or puts it back.
 * @param {boolean} hasData
 * @param {Object} settings
 * @returns {string}
 */
function exportCardHtml(hasData, settings) {
  return `
    <div class="card settings-card" id="data-export">
      <div class="card__header">
        <h3 class="card__title"><span class="card__title-icon">📤</span> Exporter et sauvegarder</h3>
      </div>
      ${hasData ? `
        <div class="export-formats">
          <p class="settings-card__description">Choisissez un format : un aperçu s’affiche avant le téléchargement.</p>
          <div class="export-formats__grid">
            <button class="export-format-card" id="export-json-btn">
              <span class="export-format-card__icon">{ }</span>
              <span class="export-format-card__title">JSON</span>
              <span class="export-format-card__desc">Sauvegarde complète, réimportable</span>
            </button>
            <button class="export-format-card" id="export-md-btn">
              <span class="export-format-card__icon">MD</span>
              <span class="export-format-card__title">Markdown</span>
              <span class="export-format-card__desc">Lisible, pour un wiki (Confluence…)</span>
            </button>
            <button class="export-format-card" id="export-xlsx-btn">
              <span class="export-format-card__icon">XLS</span>
              <span class="export-format-card__title">Excel</span>
              <span class="export-format-card__desc">5 onglets : matrice, appétences, analyse…</span>
            </button>
          </div>
          ${csvDelimiterFieldHtml(settings)}
        </div>
      ` : ''}
      <div class="export-formats__footer">
        <label class="btn btn--secondary settings-backup__import-label">
          Restaurer une sauvegarde (JSON)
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

/**
 * Section « Exporter et sauvegarder » of the Données page.
 * @param {Object} state
 * @returns {string}
 */
export function exportSectionHtml(state) {
  return exportCardHtml(state.members.length > 0, state.settings || {});
}

/**
 * Section « Sources externes (API) » of the Données page.
 * @returns {string}
 */
export function sourcesSectionHtml() {
  return apiSourcesCardHtml();
}

/**
 * Bind the data transfer sections.
 * @param {HTMLElement} container
 * @param {Function} rerender - Redraw the hosting view (after a source is added, removed or imported)
 */
export function wireDataTransferSections(container, rerender) {
  // --- CSV delimiter ---
  container.querySelectorAll('input[name="csv-delimiter"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      const value = e.target.value === 'tab' ? '\t' : e.target.value;
      updateSettings({ csvDelimiter: value });
      toastSuccess('Séparateur CSV mis à jour.');
    });
  });

  // --- API Sources ---
  bindApiSourcesEvents(container, rerender);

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

      const { setState } = await import('../state.js?v=2026.12.10.4');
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

    const { resetState } = await import('../state.js?v=2026.12.10.4');
    resetState();
    toastWarning('Toutes les données ont été effacées.');
  });
}

/**
 * Bind events for the API sources section.
 * @param {HTMLElement} container
 * @param {Function} rerender - Redraw the hosting view after a change
 */
function bindApiSourcesEvents(container, rerender) {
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
    rerender();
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
      rerender();
    });
  });
}
