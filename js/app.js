/**
 * Application entry point.
 * Initializes state, renders the UI, and manages view routing.
 * Supports share mode via ?share=TOKEN and équipe mode via ?equipe=CODE.
 */

import { initState, initFromPocketBase, on, getState, updateState, replaceMembers, updateCategories, isShareMode, isEquipeMode } from './state.js?v=2026.12.10.10';
import { renderSidebar, navigateTo, setAutoSavePaused } from './components/sidebar.js?v=2026.12.10.10';
import { initToasts, toastError } from './components/toast.js?v=2026.12.10.10';
import { renderMatrixView, cleanupMatrixView } from './views/matrix.js?v=2026.12.10.10';
import { renderDashboardView } from './views/dashboard.js?v=2026.12.10.10';
import { renderRadarView, destroyRadarChart } from './views/radar.js?v=2026.12.10.10';
import { renderImportView } from './views/import.js?v=2026.12.10.10';
import { renderSettingsView } from './views/settings.js?v=2026.12.10.10';
import { renderMyProfileView } from './views/my-profile.js?v=2026.12.10.10';
import { loadCustomTemplate, applyOrderedCategories } from './services/templates.js?v=2026.12.10.10';
import { getShareTokenFromURL, loadSharedTemplate, clearShareSession } from './services/share.js?v=2026.12.10.10';
import { showMemberSelectModal, initShareAutoSave } from './components/share-bar.js?v=2026.12.10.10';
import { initCommandPalette } from './components/command-palette.js?v=2026.12.10.10';

/** @type {Object<string, Function>} View renderers mapped by view ID */
const VIEW_RENDERERS = {
  matrix: renderMatrixView,
  dashboard: renderDashboardView,
  radar: renderRadarView,
  import: renderImportView,
  settings: renderSettingsView,
  'my-profile': renderMyProfileView,
};

/** @type {string[]} Vues accessibles en mode partage */
const SHARE_ALLOWED_VIEWS = ['matrix', 'dashboard', 'radar', 'settings', 'my-profile'];

/** @type {string} Currently active view */
let currentView = 'matrix';

/**
 * Read the view ID from the current URL hash.
 * Supports optional sub-params after "/" (e.g. "#matrix/transposed").
 * @returns {string|null} Valid view ID or null
 */
function getViewFromHash() {
  const hash = location.hash.replace('#', '').split('/')[0];
  return VIEW_RENDERERS[hash] ? hash : null;
}

/**
 * Reload data from the active template file (if any).
 * Enables collaborative editing: on refresh, the latest file content is loaded.
 */
async function reloadActiveTemplate() {
  const state = getState();
  const tpl = state.activeTemplate;
  if (!tpl?.id) return;

  try {
    setAutoSavePaused(true);
    const data = await loadCustomTemplate(tpl.id);
    if (data) {
      replaceMembers(data.members);
      updateCategories(data.categories);
      if (data.objectives) updateState({ objectives: data.objectives });
    }
  } finally {
    setAutoSavePaused(false);
  }
}

/**
 * Lit le code équipe depuis l'URL (?equipe=CODE).
 * @returns {string|null}
 */
function getEquipeCodeFromURL() {
  return new URLSearchParams(location.search).get('equipe') || null;
}

/**
 * Initialise le mode équipe PocketBase si ?equipe=CODE est présent dans l'URL.
 * @returns {Promise<boolean>} true si le mode équipe est activé
 */
async function initEquipeMode() {
  const code = getEquipeCodeFromURL();
  if (!code) return false;

  let ok;
  try {
    ok = await initFromPocketBase(code);
  } catch (err) {
    console.error('[Équipe] Chargement impossible :', err);
    showFullPageError({
      emoji: '⚠️',
      title: 'L\u2019équipe n\u2019a pas pu être chargée',
      desc: `La base de données n'a pas répondu correctement pour l'équipe « ${code} ».`,
      hintTitle: 'Que faire ?',
      hint: 'Réessayez dans un instant. Si le problème continue, ouvrez la matrice sans équipe : vos données locales restent disponibles.',
      actions: [
        { label: 'Réessayer', primary: true, onClick: () => window.location.reload() },
        { label: 'Ouvrir sans équipe', href: window.location.pathname },
      ],
    });
    return 'error';
  }
  if (!ok) {
    toastError(`Équipe « ${code} » introuvable. Vérifiez le lien.`);
    return false;
  }

  return true;
}

/**
 * Initialize share mode from URL token.
 * Loads the shared template data and configures restricted state.
 * @returns {Promise<boolean>} true if share mode activated
 */
async function initShareMode() {
  const token = getShareTokenFromURL();
  if (!token) return false;

  const data = await loadSharedTemplate(token);
  if (!data) {
    clearShareSession();
    showShareLinkError();
    return false;
  }

  // Créer les membres avec les données du template partagé
  const { createMember } = await import('./models/data.js?v=2026.12.10.10');
  const members = data.members.map(m => createMember({
    name: m.name,
    role: m.role,
    appetences: m.appetences || '',
    groups: m.groups || [],
    skills: m.skills,
  }));

  // Configurer le state en mode partagé
  updateState({
    members,
    categories: applyOrderedCategories(data.categories || {}, data.categoryOrder),
    shareMode: true,
    shareToken: token,
    shareMemberName: null,
    activeTemplate: {
      id: data.templateId,
      title: data.title,
      builtIn: false,
      local: true,
    },
    autoSaveTemplate: false,
  });

  return true;
}

/**
 * Remplace toute l'interface par une page d'erreur conviviale
 * quand un lien de partage est invalide ou révoqué.
 */
function showShareLinkError() {
  sessionStorage.setItem('shareError', '1');
  showFullPageError({
    emoji: '🔒',
    title: 'Lien invalide ou révoqué',
    desc: 'Ce lien de partage n\u2019existe plus ou a été désactivé par la personne qui anime la matrice.',
    hintTitle: 'Que faire ?',
    hint: 'Demandez-lui un nouveau lien : elle peut en créer un depuis le panneau de partage.',
  });
}

/**
 * Replace the whole interface with a full-page message (DOM built with textContent).
 * @param {{ emoji: string, title: string, desc: string, hintTitle: string, hint: string,
 *   actions?: Array<{ label: string, primary?: boolean, href?: string, onClick?: Function }> }} page
 */
function showFullPageError({ emoji, title, desc, hintTitle, hint, actions = [] }) {
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };
  const main = el('main', 'share-error');
  const card = el('div', 'share-error__card');
  const icon = el('div', 'share-error__emoji', emoji);
  icon.setAttribute('aria-hidden', 'true');
  const hintBox = el('div', 'share-error__hint');
  const hintText = el('div', 'share-error__hint-text');
  hintText.append(el('strong', '', hintTitle), document.createTextNode(` ${hint}`));
  hintBox.append(hintText);
  card.append(icon, el('h1', 'share-error__title', title), el('p', 'share-error__desc', desc), hintBox);

  if (actions.length) {
    const row = el('div', 'share-error__actions');
    for (const action of actions) {
      const cls = `btn ${action.primary ? 'btn--primary' : 'btn--secondary'}`;
      const node = action.href ? el('a', cls, action.label) : el('button', cls, action.label);
      if (action.href) node.href = action.href;
      else { node.type = 'button'; node.addEventListener('click', action.onClick); }
      row.append(node);
    }
    card.append(row);
  }
  card.append(el('p', 'share-error__footer', 'Skills Matrix'));
  main.append(card);
  document.body.replaceChildren(main);
}

/**
 * Initialize the application.
 * Sets up state, renders the initial UI, and subscribes to events.
 */
async function init() {
  // Si l'onglet a déjà vu une erreur de lien de partage et que l'URL ne contient
  // aucun token valide, on bloque l'accès (empêche le contournement par suppression des params)
  if (sessionStorage.getItem('shareError') && !getShareTokenFromURL() && !getEquipeCodeFromURL()) {
    showShareLinkError();
    return;
  }

  // Initialize toast notifications
  initToasts();

  // Palette de recherche (Ctrl+K / Cmd+K)
  initCommandPalette();

  // Initialize state from localStorage
  initState();

  // Détecter le mode équipe PocketBase (?equipe=CODE) - priorité sur le mode partage
  const equipeMode = await initEquipeMode();
  if (equipeMode === 'error') return; // page d'erreur affichée à la place de l'interface

  // Détecter le mode partage (?share=TOKEN) - ignoré si mode équipe actif
  const shareMode = !equipeMode && await initShareMode();

  // Afficher la sidebar (filtree en mode partage)
  const sidebarEl = document.getElementById('app-sidebar');
  if (sidebarEl) renderSidebar(sidebarEl);

  if (shareMode) {
    // Initialiser l'auto-save vers le serveur
    initShareAutoSave();
    // Afficher la modale de selection du membre
    showMemberSelectModal();
  } else if (!equipeMode) {
    // Mode normal : recharger le template actif (await pour eviter le cache localStorage).
    // Jamais en mode équipe : le modèle actif gardé en local remplaçait les membres de l'équipe (2026-12-01).
    await reloadActiveTemplate();
  }

  // Subscribe to view change events
  on('view:changed', (viewId) => {
    switchView(viewId);
    // Rafraîchir depuis le serveur à chaque ouverture des paramètres (données potentiellement obsolètes)
    if (viewId === 'settings' && !isShareMode() && !isEquipeMode()) {
      reloadActiveTemplate();
    }
  });

  // Re-render current view when state changes
  on('state:changed', () => {
    renderCurrentView();
  });

  // Re-render when state is reset
  on('state:reset', () => {
    renderCurrentView();
  });

  // Handle browser back/forward navigation
  window.addEventListener('popstate', () => {
    const viewId = getViewFromHash();
    if (viewId && viewId !== currentView) {
      navigateTo(viewId);
    }
  });

  // Determine initial view
  const hashView = getViewFromHash();
  const state = getState();

  if (equipeMode || shareMode) {
    // Mode équipe ou partage : toujours commencer par la matrice
    const validHash = hashView && SHARE_ALLOWED_VIEWS.includes(hashView);
    navigateTo(validHash ? hashView : 'matrix');
  } else if (hashView) {
    navigateTo(hashView);
  } else {
    // Premier lancement : la matrice vide affiche l'accueil (démos, packs, « Créer votre équipe »),
    // plus la page technique d'import CSV (critique F9)
    navigateTo('matrix');
  }
  // ?demo dans l'adresse : la démo guidée se lance d'elle-même (lien du README, d'une présentation…)
  if (!equipeMode && !shareMode && new URLSearchParams(window.location.search).has('demo')) {
    const { startTour } = await import('./components/tour.js?v=2026.12.10.10');
    startTour();
  }
}

/**
 * Switch to a new view.
 * @param {string} viewId - The target view ID
 */
function switchView(viewId) {
  if (!VIEW_RENDERERS[viewId]) return;

  // En mode partage, bloquer les vues interdites
  if (isShareMode() && !SHARE_ALLOWED_VIEWS.includes(viewId)) return;

  // Cleanup previous view if needed
  if (currentView === 'radar') destroyRadarChart();
  if (currentView === 'matrix') cleanupMatrixView();

  currentView = viewId;

  // Hide all views, show active one
  document.querySelectorAll('.view').forEach(el => {
    el.classList.remove('view--active');
  });

  const targetView = document.getElementById(`view-${viewId}`);
  if (targetView) {
    targetView.classList.add('view--active');
    renderCurrentView();
  }
}

/**
 * Render the currently active view.
 */
function renderCurrentView() {
  const container = document.getElementById(`view-${currentView}`);
  const renderer = VIEW_RENDERERS[currentView];

  if (container && renderer) {
    renderer(container);
  }
}

// Start the application when the DOM is ready
document.addEventListener('DOMContentLoaded', init);
