/**
 * La démo jouée, sur la vraie interface (décision du 2026-12-10) : Camille présente une équipe fictive, étape par
 * étape ; un projecteur éclaire le vrai bouton ou la vraie zone, une bulle dit quoi, « Pourquoi » et « Comment faire »
 * disent le reste. Inspirée des démos des ateliers d'agile (tools/shared/atelier/demo.js), réécrite ici sans dépendance.
 *
 * Bac à sable : l'état de l'utilisateur est mis de côté, rien n'est enregistré pendant la démo (state.setSandbox), et
 * tout est rendu tel quel en sortant — sauf s'il choisit « Garder cette démo ».
 * Clavier : ← → (ou Espace) pour avancer, Échap pour sortir. Pas en mode partage ni en mode équipe.
 */

import { getState, setState, setSandbox, isSandbox, isShareMode, isEquipeMode } from '../state.js?v=2026.12.10.10';
import { createDefaultState } from '../models/data.js?v=2026.12.10.10';
import { getDemoScenarios } from '../services/demos.js?v=2026.12.10.10';
import { navigateTo, getActiveView } from './sidebar.js?v=2026.12.10.10';
import { confirmReplace } from './confirm-replace.js?v=2026.12.10.10';
import { toastInfo, toastSuccess } from './toast.js?v=2026.12.10.10';
import { TOUR_STEPS, TOUR_NARRATOR } from './tour-steps.js?v=2026.12.10.10';

const AUTO_MS = 8000;
const FACES = 'css/images/tour/perso-';

/** @type {{ root: HTMLElement, spot: HTMLElement, el: Object<string, HTMLElement> }|null} */
let ui = null;
let step = 0;
let snapshot = null;
let previousView = null;
let opener = null;
let autoTimer = 0;
let target = null;

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const nextFrame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

/**
 * Build the tour layer once: blocker, spotlight and the dock (character, bubble, tips, controls).
 * Gabarit statique : les textes passent par textContent.
 */
function buildUi() {
  const root = document.createElement('div');
  root.className = 'tour';
  root.hidden = true;
  root.innerHTML = `
    <div class="tour__blocker"></div>
    <div class="tour__spot" hidden></div>
    <section class="tour__dock" role="dialog" aria-label="Démo guidée" aria-describedby="tour-say">
      <div class="tour__talk">
        <img class="tour__face" width="80" height="75" alt="">
        <div class="tour__bubble" aria-live="polite">
          <p class="tour__name"></p>
          <p class="tour__say" id="tour-say"></p>
        </div>
      </div>
      <dl class="tour__tips" id="tour-tips">
        <div class="tour__tip"><dt>Pourquoi</dt><dd class="tour__why"></dd></div>
        <div class="tour__tip"><dt>Comment faire</dt><dd class="tour__how"></dd></div>
      </dl>
      <div class="tour__bar">
        <button type="button" class="btn btn--ghost btn--sm" data-tour="quit">Quitter</button>
        <button type="button" class="btn btn--ghost btn--sm tour__auto" data-tour="auto" aria-pressed="false">Lecture auto</button>
        <button type="button" class="btn btn--ghost btn--sm tour__tips-toggle" data-tour="tips" aria-expanded="false" aria-controls="tour-tips">Pourquoi ? Comment ?</button>
        <ol class="tour__dots" aria-label="Étapes"></ol>
        <span class="tour__count" aria-live="off"></span>
        <div class="tour__end" hidden>
          <button type="button" class="btn btn--primary" data-tour="create">Créer mon équipe</button>
          <button type="button" class="btn btn--secondary" data-tour="keep">Garder cette démo</button>
          <button type="button" class="btn btn--ghost" data-tour="again">Revoir</button>
        </div>
        <button type="button" class="btn btn--secondary" data-tour="prev">Précédent</button>
        <button type="button" class="btn btn--primary" data-tour="next">Suivant</button>
      </div>
    </section>`;
  document.body.appendChild(root);
  const q = sel => root.querySelector(sel);
  ui = {
    root,
    spot: q('.tour__spot'),
    el: {
      face: q('.tour__face'), name: q('.tour__name'), say: q('.tour__say'), why: q('.tour__why'), how: q('.tour__how'),
      tips: q('.tour__tips'), dots: q('.tour__dots'), count: q('.tour__count'), end: q('.tour__end'),
      prev: q('[data-tour="prev"]'), next: q('[data-tour="next"]'), auto: q('[data-tour="auto"]'),
    },
  };
  const actions = {
    quit: () => stopTour(), prev: () => { stopAuto(); go(step - 1); }, next: () => { stopAuto(); go(step + 1); },
    auto: toggleAuto, tips: toggleTips, again: () => go(0), create: () => finish('create'), keep: () => finish('keep'),
  };
  root.addEventListener('click', (e) => {
    const action = e.target.closest('[data-tour]')?.dataset.tour;
    if (action) actions[action]();
  });
}

/** Everything outside the tour layer becomes inert (no click, no Tab) while it plays. */
function setAppInert(on) {
  for (const node of document.body.children) {
    if (node === ui.root || node.classList.contains('toast-container')) continue;
    node.inert = on;
  }
}

/** Resolve the element a step points at, if it is on screen. */
function resolveTarget(spec) {
  if (!spec) return null;
  const node = typeof spec === 'function' ? spec() : document.querySelector(spec);
  return node && node.getClientRects().length ? node : null;
}

/** Place the spotlight on the current target (CSS custom properties, the geometry lives in tour.css). */
function aim() {
  if (!target || !target.isConnected) { ui.spot.hidden = true; return; }
  const r = target.getBoundingClientRect();
  ui.spot.hidden = false;
  ui.spot.style.setProperty('--spot-x', `${r.left}px`);
  ui.spot.style.setProperty('--spot-y', `${r.top}px`);
  ui.spot.style.setProperty('--spot-w', `${r.width}px`);
  ui.spot.style.setProperty('--spot-h', `${r.height}px`);
}

/** Bring the target into view, above the dock. */
function reveal() {
  if (!target) return;
  target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'auto' });
  const dockTop = ui.root.querySelector('.tour__dock').getBoundingClientRect().top;
  const r = target.getBoundingClientRect();
  if (r.bottom > dockTop - 12) window.scrollBy({ top: Math.min(r.bottom - dockTop + 24, r.top - 12), behavior: 'auto' });
}

/** Show step i: open its view, point at its target, tell its text. */
async function go(i) {
  step = Math.max(0, Math.min(TOUR_STEPS.length - 1, i));
  const scene = TOUR_STEPS[step];
  const last = step === TOUR_STEPS.length - 1;
  if (scene.view && getActiveView() !== scene.view) navigateTo(scene.view);
  await nextFrame();
  scene.prepare?.();
  await nextFrame();
  target = resolveTarget(scene.target);
  reveal();
  aim();

  const { el } = ui;
  el.face.src = `${FACES}${scene.face}.svg`;
  el.name.textContent = TOUR_NARRATOR;
  el.say.textContent = scene.say;
  el.why.textContent = scene.why;
  el.how.textContent = scene.how;
  el.tips.hidden = !scene.why && !scene.how;
  el.count.textContent = `${step + 1} sur ${TOUR_STEPS.length}`;
  el.prev.disabled = step === 0;
  el.next.hidden = last;
  el.auto.hidden = last;
  el.dots.hidden = last;
  el.end.hidden = !last;
  el.dots.replaceChildren(...TOUR_STEPS.map((_, n) => {
    const li = document.createElement('li');
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = `tour__dot${n === step ? ' tour__dot--current' : n < step ? ' tour__dot--past' : ''}`;
    dot.setAttribute('aria-label', `Étape ${n + 1}`);
    if (n === step) dot.setAttribute('aria-current', 'step');
    dot.addEventListener('click', () => { stopAuto(); go(n); });
    li.append(dot);
    return li;
  }));
  ui.root.querySelector('.tour__dock').classList.toggle('tour__dock--end', last);
  if (last) {
    stopAuto();
    ui.root.querySelector('[data-tour="create"]').focus();
  } else if (!ui.root.contains(document.activeElement) || document.activeElement.hidden) {
    el.next.focus();
  }
}

/** Au téléphone, « Pourquoi » et « Comment faire » se déplient à la demande (le dock garde la moitié de l'écran). */
function toggleTips() {
  const open = ui.root.classList.toggle('tour--tips');
  ui.root.querySelector('[data-tour="tips"]').setAttribute('aria-expanded', String(open));
  requestAnimationFrame(() => { reveal(); aim(); });
}

function stopAuto() {
  clearInterval(autoTimer);
  autoTimer = 0;
  ui.el.auto.setAttribute('aria-pressed', 'false');
  ui.el.auto.textContent = 'Lecture auto';
}

function toggleAuto() {
  if (autoTimer) { stopAuto(); return; }
  autoTimer = setInterval(() => go(step + 1), AUTO_MS);
  ui.el.auto.setAttribute('aria-pressed', 'true');
  ui.el.auto.textContent = 'Pause';
}

function onKey(e) {
  if (!isSandbox() || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.modal-backdrop')) return;
  if (e.key === 'Escape') { e.preventDefault(); stopTour(); return; }
  const moves = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 };
  if (moves[e.key]) { e.preventDefault(); stopAuto(); go(step + moves[e.key]); return; }
  if (e.key === ' ' && !e.target.closest('button, a')) { e.preventDefault(); stopAuto(); go(step + 1); }
}

const onMove = () => requestAnimationFrame(aim);

/**
 * Start the guided demo (local mode only).
 */
export function startTour() {
  if (isSandbox()) return;
  if (isShareMode() || isEquipeMode()) {
    toastInfo('La démo se joue depuis la page d’accueil du site, hors lien de partage et mode équipe.');
    return;
  }
  if (!ui) buildUi();
  // Le tiroir du menu (téléphone) se referme, les notifications en cours s'effacent : la démo prend la place
  if (document.querySelector('.app__sidebar--open')) document.querySelector('#sidebar-overlay')?.click();
  document.querySelector('.toast-container')?.replaceChildren();
  document.documentElement.classList.add('tour-playing');
  snapshot = structuredClone(getState());
  previousView = getActiveView();
  opener = document.activeElement;
  const demo = getDemoScenarios().find(d => d.id === 'startup') || getDemoScenarios()[0];
  const { members, categories } = demo.load();
  setSandbox(true);
  setState({
    ...snapshot, members, categories, objectives: {}, pinnedSkills: [], pinnedMembers: [],
    filters: createDefaultState().filters, activeTemplate: null, activeDemo: demo.id,
  });
  ui.root.hidden = false;
  setAppInert(true);
  document.addEventListener('keydown', onKey);
  window.addEventListener('scroll', onMove, true);
  window.addEventListener('resize', onMove);
  go(0);
}

/**
 * Leave the demo: the user's own data come back exactly as they were.
 * @param {{ view?: string }} [options] - View to open afterwards
 */
function stopTour({ view } = {}) {
  if (!isSandbox()) return;
  stopAuto();
  document.removeEventListener('keydown', onKey);
  window.removeEventListener('scroll', onMove, true);
  window.removeEventListener('resize', onMove);
  setAppInert(false);
  ui.root.hidden = true;
  document.documentElement.classList.remove('tour-playing');
  target = null;
  setSandbox(false);
  setState(snapshot);
  navigateTo(view || previousView || 'matrix');
  if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
  snapshot = null;
}

/** End buttons: « Créer mon équipe » or « Garder cette démo ». */
async function finish(choice) {
  if (choice === 'create') {
    const hadData = snapshot.members.length > 0;
    stopTour({ view: hadData ? 'import' : 'matrix' });
    if (!hadData) document.querySelector('#onboarding-member-input')?.focus();
    return;
  }
  // « Garder » : ses données reviennent d'abord ; s'il en avait, il confirme (et peut les exporter) avant le remplacement
  const demoState = getState();
  const hadData = snapshot.members.length > 0;
  stopTour({ view: 'dashboard' });
  if (hadData && !(await confirmReplace('Garder la démo', 'Vos données seront remplacées par l’équipe de démonstration.', 'Remplacer par la démo'))) return;
  setState(demoState);
  toastSuccess('Démo gardée : explorez-la librement.');
}
