/**
 * Reusable modal dialog component.
 * Accessible : role="dialog", aria-modal, titre relié, focus pris à l'ouverture, gardé dans la fenêtre (Tab),
 * rendu à l'élément d'origine à la fermeture ; Échap et clic sur le voile annulent.
 */

/** @type {HTMLElement|null} Currently active modal backdrop */
let activeBackdrop = null;

/** @type {Function|null} Fermeture de la fenêtre ouverte (retire ses écouteurs, rend le focus) */
let activeCleanup = null;

let modalCount = 0;

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Show a modal dialog.
 * @param {Object} options - Modal configuration
 * @param {string} options.title - Modal title (plain text)
 * @param {string|Node} options.body - Modal body: trusted HTML template, or a DOM node
 * @param {string} [options.confirmLabel='Valider'] - Confirm button label (name the action)
 * @param {string} [options.cancelLabel='Annuler'] - Cancel button label
 * @param {string} [options.confirmClass='btn--primary'] - Confirm button CSS class
 * @param {{ label: string, onClick: Function }} [options.secondaryAction] - Extra action (e.g. "Exporter d'abord")
 * @param {Function} [options.onConfirm] - Callback when confirmed; return false to keep the dialog open
 * @param {Function} [options.onCancel] - Callback when cancelled
 * @returns {HTMLElement} The modal backdrop element
 */
export function showModal({
  title,
  body,
  confirmLabel = 'Valider',
  cancelLabel = 'Annuler',
  confirmClass = 'btn--primary',
  secondaryAction,
  onConfirm,
  onCancel,
}) {
  closeModal(); // Close any existing modal
  const opener = document.activeElement;
  const titleId = `modal-title-${++modalCount}`;

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true">
      <div class="modal__header">
        <h2 class="modal__title"></h2>
        <button type="button" class="modal__close" data-action="close" aria-label="Fermer">&times;</button>
      </div>
      <div class="modal__body"></div>
      <div class="modal__footer">
        <button type="button" class="btn btn--ghost" data-action="cancel"></button>
        <button type="button" class="btn" data-action="confirm"></button>
      </div>
    </div>
  `;
  backdrop.querySelector('.modal').setAttribute('aria-labelledby', titleId);
  const titleEl = backdrop.querySelector('.modal__title');
  titleEl.id = titleId;
  titleEl.textContent = title;
  backdrop.querySelector('[data-action="confirm"]').classList.add(confirmClass);
  backdrop.querySelector('[data-action="cancel"]').textContent = cancelLabel;
  backdrop.querySelector('[data-action="confirm"]').textContent = confirmLabel;
  const bodyEl = backdrop.querySelector('.modal__body');
  if (body instanceof Node) bodyEl.append(body);
  else bodyEl.innerHTML = body; // gabarits internes ; tout texte venu de l'utilisateur y est échappé

  if (secondaryAction) {
    const extra = document.createElement('button');
    extra.type = 'button';
    extra.className = 'btn btn--secondary modal__secondary';
    extra.textContent = secondaryAction.label;
    extra.addEventListener('click', () => secondaryAction.onClick());
    backdrop.querySelector('.modal__footer').prepend(extra);
  }

  document.body.appendChild(backdrop);
  requestAnimationFrame(() => {
    backdrop.classList.add('modal-backdrop--visible');
    // Focus une fois la fenêtre affichée (display: none avant) : premier champ, sinon le bouton qui valide
    const firstField = bodyEl.querySelector('input, select, textarea');
    (firstField || backdrop.querySelector('[data-action="confirm"]')).focus();
  });

  const cancel = () => {
    closeModal();
    onCancel?.();
  };
  backdrop.querySelector('[data-action="close"]').addEventListener('click', cancel);
  backdrop.querySelector('[data-action="cancel"]').addEventListener('click', cancel);
  backdrop.querySelector('[data-action="confirm"]').addEventListener('click', () => {
    if (onConfirm?.() === false) return;
    closeModal();
  });
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) cancel();
  });

  // Échap annule ; Tab reste dans la fenêtre
  const keyHandler = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      cancel();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = [...backdrop.querySelectorAll(FOCUSABLE)];
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  document.addEventListener('keydown', keyHandler);

  activeCleanup = () => {
    document.removeEventListener('keydown', keyHandler);
    if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
  };


  activeBackdrop = backdrop;
  return backdrop;
}

/**
 * Show a confirmation dialog.
 * @param {string} title - Dialog title
 * @param {string} message - Plain-text message
 * @param {string} [confirmLabel='Confirmer'] - Verb naming the action ("Remplacer les données", "Supprimer")
 * @param {{ danger?: boolean, secondaryAction?: { label: string, onClick: Function } }} [options]
 * @returns {Promise<boolean>} Resolves true if confirmed, false if cancelled
 */
export function confirm(title, message, confirmLabel = 'Confirmer', { danger = true, secondaryAction } = {}) {
  return new Promise((resolve) => {
    const paragraph = document.createElement('p');
    paragraph.textContent = message;
    showModal({
      title,
      body: paragraph,
      confirmLabel,
      confirmClass: danger ? 'btn--danger' : 'btn--primary',
      secondaryAction,
      onConfirm: () => resolve(true),
      onCancel: () => resolve(false),
    });
  });
}

/**
 * Show a form modal to create a new team template.
 * @param {number} memberCount - Number of members in current data (for preview)
 * @param {number} skillCount - Number of skills in current data (for preview)
 * @returns {Promise<{title: string, description: string}|null>} Form data or null if cancelled
 */
export function promptCreateTemplate(memberCount, skillCount) {
  return new Promise((resolve) => {
    const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;
    const backdrop = showModal({
      title: 'Enregistrer comme modèle d’équipe',
      body: `
        <div class="template-form">
          <div class="template-form__summary">
            <span class="template-form__icon" aria-hidden="true">📦</span>
            <div>
              <p class="template-form__count">${plural(memberCount, 'membre')} · ${plural(skillCount, 'compétence')}</p>
              <p class="template-form__hint">Ces données seront enregistrées dans le modèle.</p>
            </div>
          </div>
          <div class="form-group template-form__field">
            <label class="form-label" for="tpl-title">Nom du modèle (obligatoire)</label>
            <input class="form-input" type="text" id="tpl-title" placeholder="Ex. : Équipe Produit, T1 2026" autocomplete="off" data-lpignore="true" data-1p-ignore data-form-type="other" aria-describedby="tpl-title-error" required>
            <p class="form-error" id="tpl-title-error" hidden>Donnez un nom au modèle pour le retrouver ensuite.</p>
          </div>
          <div class="form-group template-form__field">
            <label class="form-label" for="tpl-description">Description</label>
            <input class="form-input" type="text" id="tpl-description" placeholder="Ex. : 12 développeurs, accent IA et Cloud" autocomplete="off" data-lpignore="true" data-1p-ignore data-form-type="other">
          </div>
        </div>
      `,
      confirmLabel: 'Enregistrer le modèle',
      confirmClass: 'btn--primary',
      onConfirm: () => {
        const input = backdrop.querySelector('#tpl-title');
        const title = input.value.trim();
        if (!title) {
          // Avant (critique F32) : un nom vide fermait la fenêtre sans rien dire
          backdrop.querySelector('#tpl-title-error').hidden = false;
          input.setAttribute('aria-invalid', 'true');
          input.focus();
          return false;
        }
        resolve({ title, description: backdrop.querySelector('#tpl-description').value.trim() });
        return true;
      },
      onCancel: () => resolve(null),
    });

    // Entrée valide le formulaire
    backdrop.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && document.activeElement?.id?.startsWith('tpl-')) {
        e.preventDefault();
        backdrop.querySelector('[data-action="confirm"]')?.click();
      }
    });
  });
}

/**
 * Close the currently active modal.
 */
export function closeModal() {
  activeCleanup?.();
  activeCleanup = null;
  if (activeBackdrop) {
    const closing = activeBackdrop;
    activeBackdrop = null;
    closing.classList.remove('modal-backdrop--visible');
    setTimeout(() => closing.remove(), 250);
  }
}
