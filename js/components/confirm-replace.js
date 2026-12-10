/**
 * Confirmation before replacing or erasing the team's data, with a backup offered first.
 * Le bouton nomme ce qui va se passer (« Remplacer les 8 membres »), et « Exporter d'abord » télécharge
 * la sauvegarde JSON complète, réimportable (critique F14).
 */

import { getState } from '../state.js?v=2026.12.10.12';
import { exportJSON } from '../services/exporter.js?v=2026.12.10.12';
import { downloadFile } from '../utils/helpers.js?v=2026.12.10.12';
import { confirm } from './modal.js?v=2026.12.10.12';
import { toastSuccess } from './toast.js?v=2026.12.10.12';

/** Download a full JSON backup of the current state. */
function downloadBackup() {
  const date = new Date().toISOString().slice(0, 10);
  downloadFile(exportJSON(getState()), `skills-matrix-sauvegarde-${date}.json`, 'application/json');
  toastSuccess('Sauvegarde téléchargée.');
}

/**
 * Ask before replacing the current data; offers a backup when there is something to lose.
 * @param {string} title - Dialog title
 * @param {string} message - What will happen, in plain words
 * @param {string} confirmLabel - Verb naming the action
 * @returns {Promise<boolean>}
 */
export function confirmReplace(title, message, confirmLabel) {
  const hasData = getState().members.length > 0;
  return confirm(title, message, confirmLabel, {
    secondaryAction: hasData ? { label: 'Exporter d’abord (JSON)', onClick: downloadBackup } : undefined,
  });
}

/**
 * Number of current members, phrased for a button ("les 8 membres", "le membre").
 * @returns {string}
 */
export function currentMembersLabel() {
  const n = getState().members.length;
  return n > 1 ? `les ${n} membres` : 'le membre';
}
