/**
 * « Inviter l'équipe » : un lien que chacun ouvre pour remplir SA fiche, sans compte.
 * Deux clics depuis la matrice (critique « moins de clics », 2026-12-10) : si l'équipe n'est pas encore enregistrée en
 * base, on demande seulement son nom, on l'enregistre, puis on crée le lien et on le copie. Avant : enregistrer un
 * modèle dans Données, le recharger, puis trouver « Partager » dans la barre latérale (5 clics, 2 écrans).
 */

import { emit, getState, updateState } from '../state.js?v=2026.12.10.11';
import { getCustomTemplates, saveCustomTemplate } from '../services/templates.js?v=2026.12.10.11';
import { createShareLink, listShareLinks } from '../services/share.js?v=2026.12.10.11';
import { closeModal, showModal } from './modal.js?v=2026.12.10.11';
import { toastError, toastWarning } from './toast.js?v=2026.12.10.11';

/**
 * Copy text to the clipboard; falls back to a temporary field outside secure contexts.
 * @param {string} text
 * @returns {Promise<boolean>} true when the text reached the clipboard
 */
export async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const input = document.createElement('input');
    input.value = text;
    document.body.appendChild(input);
    input.select();
    const ok = document.execCommand('copy');
    input.remove();
    return ok;
  }
}

/**
 * Guest URL for a share token.
 * @param {string} token
 * @returns {string}
 */
const guestUrl = (token) => `${window.location.origin}${window.location.pathname}?share=${token}`;

/**
 * Ask for the team name, save the team in the database and make it the active template.
 * @returns {Promise<{ id: string, title: string }|null>} null if cancelled or impossible
 */
async function saveTeamFirst() {
  const { fromServer } = await getCustomTemplates();
  if (!fromServer) {
    toastWarning('Les invitations demandent la base de données : lancez le site avec « npm start ».');
    return null;
  }
  return new Promise((resolve) => {
    const body = document.createElement('div');
    body.className = 'invite-form';
    body.innerHTML = `
      <p class="invite-form__lead">Pour que chacun remplisse sa fiche, l’équipe est d’abord enregistrée. Donnez-lui un nom.</p>
      <label class="form-label" for="invite-team-name">Nom de l’équipe</label>
      <input class="form-input" id="invite-team-name" type="text" autocomplete="off" aria-describedby="invite-team-error" required>
      <p class="form-error" id="invite-team-error" hidden></p>`;
    const input = body.querySelector('#invite-team-name');
    const error = body.querySelector('#invite-team-error');
    input.value = getState().activeTemplate?.title || 'Mon équipe';
    const fail = (message) => {
      error.textContent = message;
      error.hidden = false;
      input.setAttribute('aria-invalid', 'true');
      input.focus();
    };
    let saving = false;
    showModal({
      title: 'Inviter l’équipe',
      body,
      confirmLabel: 'Enregistrer et créer le lien',
      onConfirm: () => {
        const title = input.value.trim();
        if (title.length < 2) { fail('Deux caractères au moins.'); return false; }
        if (saving) return false;
        saving = true;
        const state = getState();
        saveCustomTemplate({ title, members: state.members, categories: state.categories || {} }).then((result) => {
          saving = false;
          if (!result.success) { fail('Une équipe porte déjà ce nom (ou la base ne répond pas) : essayez-en un autre.'); return; }
          const tpl = { id: result.data.id, title, description: '', builtIn: false };
          updateState({ activeTemplate: tpl, activeDemo: null, autoSaveTemplate: true });
          closeModal(); // sans passer par onCancel
          resolve(tpl);
        });
        return false; // la fenêtre se ferme une fois l'équipe enregistrée
      },
      onCancel: () => resolve(null),
    });
    input.select();
  });
}

/**
 * Show the guest link, already copied, with what happens next.
 * @param {string} url
 * @param {boolean} copied
 */
function showInviteLink(url, copied) {
  const body = document.createElement('div');
  body.className = 'invite-link';
  body.innerHTML = `
    <p class="invite-link__status"></p>
    <label class="form-label" for="invite-link-url">Lien à envoyer</label>
    <input class="form-input invite-link__url" id="invite-link-url" type="text" readonly>
    <ol class="invite-link__steps">
      <li>Envoyez ce lien à l’équipe (messagerie, mail…).</li>
      <li>Chacun choisit son nom, puis remplit sa fiche : niveau et appétence par compétence.</li>
      <li>Les réponses arrivent dans votre matrice ; « Enregistrement automatique » est activé.</li>
    </ol>`;
  body.querySelector('.invite-link__status').textContent = copied ? '✅ Lien copié.' : 'Copiez le lien ci-dessous.';
  const field = body.querySelector('#invite-link-url');
  field.value = url;
  field.addEventListener('focus', () => field.select());
  showModal({
    title: 'Inviter l’équipe',
    body,
    cancelLabel: 'Fermer',
    confirmLabel: 'Copier le lien',
    confirmClass: 'btn--secondary',
    onConfirm: () => {
      copyToClipboard(url).then((ok) => {
        body.querySelector('.invite-link__status').textContent = ok ? '✅ Lien copié.' : 'Copie impossible : sélectionnez le lien.';
      });
      return false;
    },
  });
}

/**
 * Create (or reuse) the guest link of the current team, copy it and show it.
 * @returns {Promise<void>}
 */
export async function inviteTeam() {
  if (getState().members.length === 0) {
    toastWarning('Ajoutez d’abord les membres de l’équipe.');
    return;
  }
  const tpl = getState().activeTemplate || await saveTeamFirst();
  if (!tpl) return;

  const existing = await listShareLinks(tpl.id);
  let token = existing[0]?.token;
  if (!token) {
    const result = await createShareLink(tpl.id);
    if (!result.success) {
      toastError('Impossible de créer le lien : la base de données ne répond pas.');
      return;
    }
    token = result.token;
    emit('share:changed', tpl.id);
  }
  const url = guestUrl(token);
  showInviteLink(url, await copyToClipboard(url));
}
