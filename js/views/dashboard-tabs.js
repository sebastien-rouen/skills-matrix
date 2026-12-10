/**
 * Onglets du tableau de bord : un onglet = un écran, la vue d'ensemble d'abord.
 * Contrôle standard (tablist ARIA, flèches gauche/droite, Début/Fin) ; l'onglet ouvert survit aux nouveaux rendus
 * de la vue (changement de filtre, retour depuis la matrice). Un lien `data-dash-goto="<id>"` ouvre l'onglet nommé.
 * L'onglet s'écrit dans l'adresse (`#dashboard/actions`) sans empiler l'historique : un lien ou un rechargement y ramène.
 */

let activeTab = 'overview';

/** Onglet demandé par l'adresse (`#dashboard/<onglet>`), sinon rien. */
const tabFromHash = () => location.hash.replace('#', '').split('/')[1] || null;

/** Recopie l'onglet ouvert dans l'adresse, sans nouvelle entrée d'historique (et seulement sur le tableau de bord). */
function syncHash() {
  if (!location.hash.startsWith('#dashboard')) return;
  const hash = activeTab === 'overview' ? '#dashboard' : `#dashboard/${activeTab}`;
  if (location.hash.split('?')[0] !== hash) history.replaceState(history.state, '', hash);
}

// Une adresse `#dashboard/<onglet>` saisie ou suivie alors que le tableau de bord est déjà affiché : la vue n'est pas
// redessinée, on ouvre l'onglet ici
window.addEventListener('hashchange', () => {
  if (!location.hash.startsWith('#dashboard')) return;
  const id = tabFromHash() || 'overview';
  if (id !== activeTab && document.getElementById(`dash-tab-${id}`)) showDashTab(id);
});

/**
 * Barre d'onglets.
 * @param {{id: string, label: string, count?: number}[]} tabs
 * @returns {string} HTML
 */
export function dashTabsHtml(tabs) {
  const asked = tabFromHash();
  if (asked && tabs.some(t => t.id === asked)) activeTab = asked;
  if (!tabs.some(t => t.id === activeTab)) activeTab = tabs[0].id;
  syncHash();
  const buttons = tabs.map((t) => {
    const on = t.id === activeTab;
    const count = Number.isFinite(t.count) ? `<span class="dash-tabs__count">${t.count}</span>` : '';
    return `<button type="button" class="dash-tabs__tab" role="tab" id="dash-tab-${t.id}" aria-controls="dash-panel-${t.id}"
      aria-selected="${on}" tabindex="${on ? 0 : -1}" data-tab="${t.id}"><span class="dash-tabs__label">${t.label}</span>${count}</button>`;
  }).join('');
  return `<div class="dash-tabs" role="tablist" aria-label="Rubriques du tableau de bord">${buttons}</div>`;
}

/**
 * Panneau d'un onglet (masqué s'il n'est pas l'onglet ouvert).
 * @param {string} id
 * @param {string} html - Contenu déjà rendu
 * @returns {string} HTML
 */
export function dashPanelHtml(id, html) {
  return `<section class="dash-panel" role="tabpanel" id="dash-panel-${id}" aria-labelledby="dash-tab-${id}" tabindex="0"
    ${id === activeTab ? '' : 'hidden'}>${html}</section>`;
}

/**
 * Ouvre un onglet déjà rendu (utilisé aussi par la démo guidée).
 * @param {string} id
 * @param {{focus?: boolean}} [opts]
 */
export function showDashTab(id, { focus = false } = {}) {
  const tab = document.getElementById(`dash-tab-${id}`);
  if (!tab) return;
  activeTab = id;
  syncHash();
  tab.parentElement.querySelectorAll('[role="tab"]').forEach((t) => {
    const on = t === tab;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    const panel = document.getElementById(t.getAttribute('aria-controls'));
    if (panel) panel.hidden = !on;
  });
  if (focus) tab.focus();
}

/**
 * Branche la barre d'onglets : clic, clavier, et liens `data-dash-goto`.
 * @param {HTMLElement} container
 */
export function wireDashTabs(container) {
  const list = container.querySelector('.dash-tabs');
  if (!list) return;
  const tabs = [...list.querySelectorAll('[role="tab"]')];

  list.addEventListener('click', (e) => {
    const tab = e.target.closest('[role="tab"]');
    if (tab) showDashTab(tab.dataset.tab);
  });

  list.addEventListener('keydown', (e) => {
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    showDashTab(tabs[(next + tabs.length) % tabs.length].dataset.tab, { focus: true });
  });

  // Écouté sur le bloc onglets + panneaux (recréé à chaque rendu), jamais sur le conteneur de la vue qui, lui, dure
  list.parentElement.addEventListener('click', (e) => {
    const link = e.target.closest('[data-dash-goto]');
    if (!link) return;
    e.preventDefault();
    showDashTab(link.dataset.dashGoto, { focus: true });
    list.scrollIntoView({ block: 'nearest' });
  });
}
