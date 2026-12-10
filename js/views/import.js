/**
 * Import view - Bulk data import via paste (CSV/TSV).
 * Provides a textarea, preview, and import actions.
 */

import { getState, addMembers, replaceMembers, updateCategories, updateState } from '../state.js?v=2026.12.10.12';
import { navigateTo } from '../components/sidebar.js?v=2026.12.10.12';
import { parseImportData, validateImport, generateTemplate } from '../services/importer.js?v=2026.12.10.12';
import { buildCategories, getAllSkillNames } from '../models/data.js?v=2026.12.10.12';
import { toastSuccess, toastWarning } from '../components/toast.js?v=2026.12.10.12';
import { confirm, promptCreateTemplate } from '../components/modal.js?v=2026.12.10.12';
import { confirmReplace, currentMembersLabel } from '../components/confirm-replace.js?v=2026.12.10.12';
import { downloadFile, escapeHtml, SKILL_LEVELS, APPETENCE_LEVELS } from '../utils/helpers.js?v=2026.12.10.12';
import { getDemoScenarios } from '../services/demos.js?v=2026.12.10.12';
import { exportSectionHtml, sourcesSectionHtml, wireDataTransferSections } from './data-transfer.js?v=2026.12.10.12';
import { ICONS } from '../components/icons.js?v=2026.12.10.12';
import { getCustomTemplates, loadCustomTemplate, deleteCustomTemplate, saveCustomTemplate, exportTemplateAsFile, importTemplateFromFile } from '../services/templates.js?v=2026.12.10.12';


/** @type {Object|null} Last parse result for preview */
let lastParseResult = null;

/**
 * Render the import view.
 * @param {HTMLElement} container - The view container element
 */
export function renderImportView(container) {
  const state = getState();
  const hasData = state.members.length > 0;

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-header__title">Données</h1>
        <p class="page-header__subtitle">Importer, exporter, sauvegarder ; modèles d’équipe et démos</p>
      </div>
      <div class="page-header__actions">
        <button class="btn btn--secondary btn--sm" id="import-template-btn">
          📄 Télécharger un exemple CSV
        </button>
      </div>
    </div>

    <!-- Deux colonnes au grand écran : on importe à gauche (coller, démos, sources), on exporte et on conserve à droite -->
    <div class="data-columns">
    <div class="data-columns__col">
    <!-- Paste Area -->
    <div class="card" style="margin-bottom: var(--space-6);">
      <div class="card__header">
        <h3 class="card__title">Collez vos données ici</h3>
        <button class="btn btn--ghost btn--icon" id="paste-data-btn" aria-label="Coller depuis le presse-papiers" title="Coller depuis le presse-papiers">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/></svg>
        </button>
      </div>
      <textarea
        class="form-textarea"
        id="import-textarea"
        placeholder="Collez ici le contenu copié depuis Excel, Google Sheets ou un fichier CSV...

Nom;Rôle;Centres d’intérêt;Groupes;JavaScript;React;Python
Jean Dupont;Développeur;IA, Cloud;Mission X, Tribu Data;4/3;3/2;1/1
Marie Martin;Tech Lead;Architecture, DevOps;Mission Y;3/2;4/3;2/0"
        rows="7"
      ></textarea>
      <div style="display: flex; align-items: center; justify-content: space-between; margin-top: var(--space-3);">
        <span id="import-status" style="font-size: var(--font-size-sm); color: var(--color-text-secondary);"></span>
        <div style="display: flex; gap: var(--space-2);">
          <button class="btn btn--secondary" id="import-preview-btn">Prévisualiser</button>
          <button class="btn btn--primary" id="import-add-btn" disabled>Ajouter aux données</button>
          <button class="btn btn--danger" id="import-replace-btn" disabled>Remplacer les données</button>
        </div>
      </div>
    </div>

    <!-- Preview Area -->
    <div id="import-preview" style="display: none;">
      <div class="card">
        <div class="card__header">
          <h3 class="card__title">Prévisualisation</h3>
          <span id="preview-summary" class="badge badge--info"></span>
        </div>
        <div id="preview-content" style="overflow-x: auto; max-height: 400px;"></div>
        <div id="preview-errors" style="margin-top: var(--space-3);"></div>
      </div>
    </div>

    <!-- Format Guide -->
    <div class="card" style="margin-bottom: var(--space-6);">
      <div class="card__header">
        <h3 class="card__title"><button type="button" class="section-toggle" id="toggle-guide-btn" aria-expanded="false" aria-controls="format-guide">Format attendu<span class="section-toggle__chevron" aria-hidden="true"></span></button></h3>
        <button class="btn btn--ghost btn--icon" id="copy-template-btn" aria-label="Copier le gabarit CSV" title="Copier le gabarit CSV">
          <span id="copy-template-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></span>
          <span id="copy-template-check" hidden><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></span>
        </button>
      </div>
      <div id="format-guide" hidden>
        <p style="margin-bottom: var(--space-3); font-size: var(--font-size-sm);">
          La première ligne contient les en-têtes. Les trois premières colonnes sont <strong>Nom</strong>, <strong>Rôle</strong> et <strong>Centres d’intérêt</strong> (texte libre : « IA, Cloud »).<br>
          La 4e colonne <strong>Groupes</strong> est facultative (missions, tribus…). Les colonnes suivantes sont les compétences ; chaque cellule contient <code>niveau/appétence</code> (niveau 0 à 4, appétence 0 à 3).
        </p>
        <div style="overflow-x: auto; margin-bottom: var(--space-4);">
          <table style="font-size: var(--font-size-xs); border: 1px solid var(--color-border); border-radius: var(--radius-md);">
            <thead>
              <tr style="background: var(--color-bg-tertiary);">
                <th style="padding: 6px 12px; text-align: left; border-bottom: 1px solid var(--color-border);">Nom</th>
                <th style="padding: 6px 12px; text-align: left; border-bottom: 1px solid var(--color-border);">Rôle</th>
                <th style="padding: 6px 12px; text-align: left; border-bottom: 1px solid var(--color-border);">Centres d’intérêt</th>
                <th style="padding: 6px 12px; text-align: left; border-bottom: 1px solid var(--color-border); color: var(--color-text-secondary); font-style: italic;">Groupes</th>
                <th style="padding: 6px 12px; text-align: center; border-bottom: 1px solid var(--color-border);">JavaScript</th>
                <th style="padding: 6px 12px; text-align: center; border-bottom: 1px solid var(--color-border);">React</th>
                <th style="padding: 6px 12px; text-align: center; border-bottom: 1px solid var(--color-border);">Python</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="padding: 6px 12px; border-bottom: 1px solid var(--color-border-light);">Jean Dupont</td>
                <td style="padding: 6px 12px; border-bottom: 1px solid var(--color-border-light);">Développeur</td>
                <td style="padding: 6px 12px; border-bottom: 1px solid var(--color-border-light);">IA, Cloud</td>
                <td style="padding: 6px 12px; border-bottom: 1px solid var(--color-border-light); color: var(--color-text-secondary); font-style: italic;">Mission X, Tribu Data</td>
                <td style="padding: 6px 12px; text-align: center; border-bottom: 1px solid var(--color-border-light);">4/3</td>
                <td style="padding: 6px 12px; text-align: center; border-bottom: 1px solid var(--color-border-light);">3/2</td>
                <td style="padding: 6px 12px; text-align: center; border-bottom: 1px solid var(--color-border-light);">1/1</td>
              </tr>
              <tr>
                <td style="padding: 6px 12px;">Marie Martin</td>
                <td style="padding: 6px 12px;">Tech Lead</td>
                <td style="padding: 6px 12px;">Architecture, DevOps</td>
                <td style="padding: 6px 12px; color: var(--color-text-secondary); font-style: italic;">Mission Y</td>
                <td style="padding: 6px 12px; text-align: center;">3/2</td>
                <td style="padding: 6px 12px; text-align: center;">4/3</td>
                <td style="padding: 6px 12px; text-align: center;">2/0</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-4); font-size: var(--font-size-xs);">
          <div>
            <strong>Niveaux de compétence :</strong>
            <ul style="margin-top: var(--space-1); list-style: none; padding: 0;">
              ${SKILL_LEVELS.map(l => `
                <li style="display: flex; align-items: center; gap: 6px; padding: 2px 0;">
                  <span style="display: inline-block; width: 14px; height: 14px; border-radius: 3px; background: ${l.color}; border: 1px solid rgba(0,0,0,.08);"></span>
                  ${l.value} = ${l.label}
                </li>
              `).join('')}
            </ul>
          </div>
          <div>
            <strong>Niveaux d'appétence :</strong>
            <ul style="margin-top: var(--space-1); list-style: none; padding: 0;">
              ${APPETENCE_LEVELS.map(a => `
                <li style="padding: 2px 0;">${a.value} = ${a.label} ${a.icon}</li>
              `).join('')}
            </ul>
          </div>
        </div>
      </div>
    </div>

    <!-- Demo Scenarios -->
    <div class="card" style="margin-bottom: var(--space-6);">
      <div class="card__header">
        <h3 class="card__title"><button type="button" class="section-toggle" id="toggle-demos-btn" aria-expanded="false" aria-controls="demo-scenarios">Démos<span class="section-toggle__chevron" aria-hidden="true"></span></button></h3>
      </div>
      <div id="demo-scenarios" hidden>
        <p style="margin-bottom: var(--space-4); font-size: var(--font-size-xs); color: var(--color-text-secondary);">
          Chargez un scénario pré-construit pour explorer l'application.
        </p>
        <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: var(--space-3);">
          ${getDemoScenarios().map(demo => `
            <div class="card card--flat import-card--hoverable" style="padding: var(--space-3); display: flex; flex-direction: column; gap: var(--space-2);">
              <div style="display: flex; align-items: center; justify-content: space-between; gap: var(--space-2);">
                <h4 style="font-size: var(--font-size-sm); margin: 0;">${demo.title}</h4>
                <button class="btn btn--secondary btn--sm" data-demo-id="${demo.id}" style="flex-shrink: 0;">
                  Charger
                </button>
              </div>
              <p style="font-size: var(--font-size-xs); color: var(--color-text-secondary); margin: 0; line-height: 1.4;">
                ${demo.description}
              </p>
            </div>
          `).join('')}
        </div>
      </div>
    </div>    <!-- Sources externes (API) : elles alimentent la matrice, donc côté import -->
    ${sourcesSectionHtml()}
    </div>

    <div class="data-columns__col">
    <!-- Exporter et sauvegarder (venu des Paramètres) -->
    ${exportSectionHtml(state)}

    <!-- Custom Templates -->
    <div class="card" style="margin-bottom: var(--space-6);">
      <div class="card__header">
        <h3 class="card__title"><button type="button" class="section-toggle" id="toggle-templates-btn" aria-expanded="true" aria-controls="custom-templates">Modèles d’équipe<span class="section-toggle__chevron" aria-hidden="true"></span></button></h3>
        <div style="display: flex; gap: var(--space-2);">
          <button class="btn btn--secondary btn--sm" id="import-json-template-btn" title="Importer un fichier .json">
            ⬆ Importer .json
          </button>
          <button class="btn btn--secondary btn--sm" id="save-template-btn" title="Enregistrer les données actuelles comme modèle d’équipe">
            Sauvegarder
          </button>
          <input type="file" id="import-json-file" accept=".json" style="display: none;">
        </div>
      </div>
      <div id="custom-templates">
        <p style="font-size: var(--font-size-xs); color: var(--color-text-tertiary);">Chargement...</p>
      </div>
    </div>
    </div>
    </div>
  `;

  bindImportEvents(container);
  wireDataTransferSections(container, () => renderImportView(container));
}

/**
 * Render the custom templates cards grid.
 * @param {Object[]} templates - Array of template objects
 * @returns {string} HTML string
 */
function renderCustomTemplatesHTML(templates) {
  if (templates.length === 0) {
    return '<p style="font-size: var(--font-size-xs); color: var(--color-text-tertiary); font-style: italic;">Aucun modèle d’équipe enregistré.</p>';
  }
  return `
    <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: var(--space-3);">
      ${templates.map(tpl => `
        <div class="card card--flat import-card--hoverable" style="padding: var(--space-3); display: flex; flex-direction: column; gap: var(--space-2);">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: var(--space-2);">
            <h4 style="font-size: var(--font-size-sm); margin: 0;">${escapeHtml(tpl.title)}</h4>
            <div style="display: flex; gap: var(--space-1); flex-shrink: 0;">
              <button class="btn btn--secondary btn--sm" data-template-id="${escapeHtml(tpl.id)}">Charger</button>
              ${tpl.builtIn ? '' : `
                <button class="btn btn--secondary btn--sm" data-template-export="${escapeHtml(tpl.id)}" aria-label="Exporter en fichier JSON" title="Exporter en fichier JSON">${ICONS.download}</button>
                <button class="btn btn--danger btn--sm" data-template-delete="${escapeHtml(tpl.id)}" aria-label="Supprimer le modèle" title="Supprimer le modèle">✕</button>
              `}
            </div>
          </div>
          <p style="font-size: var(--font-size-xs); color: var(--color-text-secondary); margin: 0; line-height: 1.4;">
            ${escapeHtml(tpl.description)}${tpl.members ? ` - ${tpl.members.length} membres` : ''}
          </p>
        </div>
      `).join('')}
    </div>
  `;
}

/**
 * Load and render templates into the container (async).
 * @param {HTMLElement} container - The view container element
 */
async function refreshTemplates(container) {
  const { templates, fromServer } = await getCustomTemplates();
  const section = container.querySelector('#custom-templates');
  if (!section) return;

  let html = '';
  if (!fromServer && templates.length > 0) {
    html += `<p class="import-db-notice" role="status">Base de données indisponible : les modèles affichés sont ceux gardés dans ce navigateur.</p>`;
  }
  if (!fromServer && templates.length === 0) {
    html += renderCustomTemplatesHTML([]);
    html += `<p class="import-db-notice" role="status">Base de données indisponible : les modèles d’équipe enregistrés en base ne peuvent pas être chargés.</p>`;
  } else {
    html += renderCustomTemplatesHTML(templates);
  }

  section.innerHTML = html;
  bindTemplateButtons(container, templates);
}

/**
 * Bind load/delete/export buttons for custom templates.
 * @param {HTMLElement} container - The view container element
 * @param {Object[]} templates - Current templates array (for export lookup)
 */
function bindTemplateButtons(container, templates) {
  container.querySelectorAll('[data-template-id]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const tplId = btn.dataset.templateId;
      const data = await loadCustomTemplate(tplId);
      if (!data) return;

      const state = getState();
      if (state.members.length > 0) {
        const confirmed = await confirmReplace(
          'Charger le modèle d’équipe',
          'Les données actuelles seront remplacées par celles du modèle.',
          `Remplacer ${currentMembersLabel()}`
        );
        if (!confirmed) return;
      }

      const tpl = templates.find(t => t.id === tplId);
      replaceMembers(data.members);
      updateCategories(data.categories);
      updateState({
        activeDemo: null,
        activeTemplate: tpl ? { id: tpl.id, title: tpl.title, description: tpl.description || '', builtIn: !!tpl.builtIn } : null,
      });
      toastSuccess('Modèle d’équipe chargé.');
      navigateTo('dashboard');
    });
  });

  container.querySelectorAll('[data-template-export]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const tplId = btn.dataset.templateExport;
      const tpl = templates.find(t => t.id === tplId);
      if (tpl) {
        exportTemplateAsFile(tpl);
        toastSuccess('Modèle exporté en fichier JSON.');
      }
    });
  });

  container.querySelectorAll('[data-template-delete]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const tplId = btn.dataset.templateDelete;
      const confirmed = await confirm('Supprimer le modèle d’équipe', 'Le modèle sera supprimé de la base. Les liens de partage qui y mènent ne marcheront plus.', 'Supprimer le modèle');
      if (!confirmed) return;
      const delResult = await deleteCustomTemplate(tplId);
      if (delResult.success) {
        toastSuccess(delResult.fromServer ? 'Modèle supprimé.' : 'Modèle supprimé de ce navigateur.');
      } else {
        toastWarning('Ce modèle n’a pas pu être supprimé (les modèles intégrés ne se suppriment pas).');
      }
      refreshTemplates(container);
    });
  });
}

/**
 * Bind all events for the import view.
 * @param {HTMLElement} container - The view container element
 */
function bindImportEvents(container) {
  const textarea = container.querySelector('#import-textarea');
  const previewBtn = container.querySelector('#import-preview-btn');
  const addBtn = container.querySelector('#import-add-btn');
  const replaceBtn = container.querySelector('#import-replace-btn');
  const templateBtn = container.querySelector('#import-template-btn');
  const copyTemplateBtn = container.querySelector('#copy-template-btn');
  const pasteDataBtn = container.querySelector('#paste-data-btn');

  container.querySelectorAll('.section-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      container.querySelector(`#${btn.getAttribute('aria-controls')}`).hidden = !open;
    });
  });

  // Demo scenario buttons
  container.querySelectorAll('[data-demo-id]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const demoId = btn.dataset.demoId;
      const scenarios = getDemoScenarios();
      const scenario = scenarios.find(s => s.id === demoId);
      if (!scenario) return;

      const state = getState();
      if (state.members.length > 0) {
        const confirmed = await confirmReplace(
          'Charger la démo',
          `Les données actuelles seront remplacées par le scénario « ${scenario.title} ».`,
          `Remplacer ${currentMembersLabel()}`
        );
        if (!confirmed) return;
      }

      const { members, categories } = scenario.load();
      replaceMembers(members);
      updateCategories(categories);
      // Store active demo ID for dashboard advice
      updateState({ activeDemo: demoId, activeTemplate: null });
      toastSuccess(`Démo « ${scenario.title} » chargée avec succès.`);
      // Redirect to dashboard to see the results
      navigateTo('dashboard');
    });
  });

  // Creer un template via la modale (API ou fallback localStorage)
  container.querySelector('#save-template-btn')?.addEventListener('click', async () => {
    const state = getState();
    if (state.members.length === 0) {
      toastWarning('Aucune donnée à enregistrer. Importez des données d\'abord.');
      return;
    }
    const skillCount = getAllSkillNames(state.members).length;
    const formData = await promptCreateTemplate(state.members.length, skillCount);
    if (!formData) return;

    const result = await saveCustomTemplate({
      title: formData.title,
      description: formData.description,
      members: state.members,
      categories: state.categories || {},
    });
    if (!result || !result.success) {
      toastWarning('Le modèle n’a pas pu être enregistré. Un modèle porte peut-être déjà ce nom : essayez-en un autre.');
      return;
    }
    if (result.fromServer) {
      toastSuccess(`Équipe « ${formData.title} » créée dans PocketBase.`);
    } else {
      toastWarning(`Base de données indisponible : le modèle « ${formData.title} » est gardé dans ce navigateur seulement.`);
    }
    refreshTemplates(container);
  });

  // Import template from JSON file
  const importJsonBtn = container.querySelector('#import-json-template-btn');
  const importJsonFile = container.querySelector('#import-json-file');
  importJsonBtn?.addEventListener('click', () => importJsonFile?.click());
  importJsonFile?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const result = await importTemplateFromFile(reader.result);
      if (result && result.success) {
        if (result.fromServer) {
          toastSuccess('Modèle importé depuis le fichier JSON.');
        } else {
          toastWarning('Base de données indisponible : modèle importé dans ce navigateur seulement.');
        }
        refreshTemplates(container);
      } else {
        toastWarning(result?.error || 'Le modèle n’a pas pu être importé.');
      }
    };
    reader.readAsText(file);
    importJsonFile.value = '';
  });

  // Load templates async on init
  refreshTemplates(container);

  previewBtn?.addEventListener('click', () => {
    const text = textarea.value;
    lastParseResult = parseImportData(text);
    const validation = validateImport(lastParseResult);
    showPreview(container, lastParseResult, validation);

    addBtn.disabled = !validation.isValid;
    replaceBtn.disabled = !validation.isValid;
    container.querySelector('#import-status').textContent = validation.summary;
  });

  addBtn?.addEventListener('click', () => {
    if (!lastParseResult?.members.length) return;
    addMembers(lastParseResult.members);
    syncCategories(lastParseResult.skills);
    updateState({ activeDemo: null });
    toastSuccess(`${lastParseResult.members.length} membre${lastParseResult.members.length > 1 ? 's' : ''} ajouté${lastParseResult.members.length > 1 ? 's' : ''}.`);
    textarea.value = '';
    lastParseResult = null;
    container.querySelector('#import-preview').style.display = 'none';
    addBtn.disabled = true;
    replaceBtn.disabled = true;
  });

  replaceBtn?.addEventListener('click', async () => {
    if (!lastParseResult?.members.length) return;
    const confirmed = await confirmReplace(
      'Remplacer les données',
      `Les données actuelles seront remplacées par les ${lastParseResult.members.length} membres collés.`,
      `Remplacer ${currentMembersLabel()}`
    );
    if (!confirmed) return;

    replaceMembers(lastParseResult.members);
    syncCategories(lastParseResult.skills, true);
    updateState({ activeDemo: null });
    toastSuccess(`Données remplacées : ${lastParseResult.members.length} membre${lastParseResult.members.length > 1 ? 's' : ''}.`);
    textarea.value = '';
    lastParseResult = null;
    container.querySelector('#import-preview').style.display = 'none';
    addBtn.disabled = true;
    replaceBtn.disabled = true;
  });

  templateBtn?.addEventListener('click', () => {
    const state = getState();
    const existingSkills = getAllSkillNames(state.members);
    const template = generateTemplate(existingSkills);
    downloadFile(template, 'skills-matrix-template.csv');
    toastSuccess('Gabarit CSV téléchargé.');
  });

  copyTemplateBtn?.addEventListener('click', async (e) => {
    e.stopPropagation();
    const state = getState();
    const existingSkills = getAllSkillNames(state.members);
    const template = generateTemplate(existingSkills);
    // Retirer les lignes de commentaire (#) pour le presse-papiers
    const cleanTemplate = template.split('\n').filter(l => !l.startsWith('#')).join('\n');
    await navigator.clipboard.writeText(cleanTemplate);
    const copyIcon = copyTemplateBtn.querySelector('#copy-template-icon');
    const checkIcon = copyTemplateBtn.querySelector('#copy-template-check');
    copyIcon.hidden = true;
    checkIcon.hidden = false;
    setTimeout(() => {
      copyIcon.hidden = false;
      checkIcon.hidden = true;
    }, 1500);
    toastSuccess('Gabarit copié dans le presse-papiers.');
  });

  pasteDataBtn?.addEventListener('click', async (e) => {
    e.stopPropagation();
    const text = await navigator.clipboard.readText();
    if (text) {
      textarea.value = text;
      textarea.focus();
      toastSuccess('Données collées depuis le presse-papiers.');
    }
  });

}

/**
 * Display the preview of parsed data.
 * @param {HTMLElement} container - The view container
 * @param {Object} parseResult - Result from parseImportData
 * @param {Object} validation - Validation summary
 */
function showPreview(container, parseResult, validation) {
  const previewArea = container.querySelector('#import-preview');
  const previewContent = container.querySelector('#preview-content');
  const previewSummary = container.querySelector('#preview-summary');
  const previewErrors = container.querySelector('#preview-errors');

  previewArea.style.display = 'block';
  previewSummary.textContent = validation.summary;

  if (parseResult.members.length === 0) {
    previewContent.innerHTML = '<p style="padding: var(--space-4); color: var(--color-text-secondary);">Aucune donnée à afficher.</p>';
    return;
  }

  // Build preview table
  let html = '<table style="width: 100%; font-size: var(--font-size-xs);">';
  html += '<thead><tr style="background: var(--color-bg-tertiary);">';
  html += '<th style="padding: 6px 10px; text-align: left; position: sticky; left: 0; background: var(--color-bg-tertiary);">Nom</th>';
  html += '<th style="padding: 6px 10px; text-align: left;">Rôle</th>';
  html += '<th style="padding: 6px 10px; text-align: left;">Appétences</th>';

  for (const skill of parseResult.skills) {
    html += `<th style="padding: 6px 10px; text-align: center;">${escapeHtml(skill)}</th>`;
  }
  html += '</tr></thead><tbody>';

  for (const member of parseResult.members) {
    html += '<tr>';
    html += `<td style="padding: 6px 10px; font-weight: 500; position: sticky; left: 0; background: var(--color-surface);">${escapeHtml(member.name)}</td>`;
    html += `<td style="padding: 6px 10px; color: var(--color-text-secondary);">${escapeHtml(member.role)}</td>`;
    html += `<td style="padding: 6px 10px; color: var(--color-text-secondary);">${escapeHtml(member.appetences)}</td>`;

    for (const skill of parseResult.skills) {
      const entry = member.skills[skill];
      const level = entry?.level ?? 0;
      const appetence = entry?.appetence ?? 0;
      const bgColor = SKILL_LEVELS[level]?.color;

      html += `<td style="padding: 4px; text-align: center;">
        <span style="display: inline-block; padding: 2px 8px; border-radius: 4px; background: ${bgColor}; color: ${SKILL_LEVELS[level]?.textColor}; font-weight: 600; font-size: var(--font-size-xs);">
          ${level}/${appetence}
        </span>
      </td>`;
    }
    html += '</tr>';
  }

  html += '</tbody></table>';
  previewContent.innerHTML = html;

  // Show errors if any
  if (validation.errors.length > 0) {
    previewErrors.innerHTML = validation.errors
      .map(err => `<div class="alert-item alert-item--warning" style="margin-top: var(--space-1);"><span class="alert-item__icon">⚠</span><span class="alert-item__text">${escapeHtml(err)}</span></div>`)
      .join('');
  } else {
    previewErrors.innerHTML = '';
  }
}

/**
 * Sync skill categories after import.
 * @param {string[]} newSkills - Newly imported skill names
 * @param {boolean} [replace=false] - Replace existing categories if true
 */
function syncCategories(newSkills, replace = false) {
  const state = getState();
  const existing = replace ? {} : (state.categories || {});
  const cats = buildCategories(newSkills, existing);
  updateCategories(cats);
}

