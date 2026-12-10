/**
 * Icônes dessinées (SVG en trait, couleur du texte) : la navigation et la marque.
 * Un seul style : 24 × 24, trait de 1,75, extrémités arrondies. Décoratives (aria-hidden) : le libellé dit le sens.
 */

const svg = (body) => `<svg class="icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
  stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;

export const ICONS = {
  // Ma fiche : une personne
  person: svg('<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>'),
  // Tableau de bord : un poteau indicateur
  signpost: svg('<path d="M12 3v18"/><path d="M5 6h11l3 2.5-3 2.5H5z"/><path d="M19 13H8l-3 2.5L8 18h11z"/>'),
  // Matrice : une grille
  grid: svg('<rect x="3.5" y="3.5" width="17" height="17" rx="1.5"/><path d="M3.5 9.5h17M3.5 15h17M9.5 3.5v17M15 3.5v17"/>'),
  // Radar : un relief en courbes de niveau
  radar: svg('<path d="M12 3.5l7.5 5.5-2.9 8.8H7.4L4.5 9z"/><path d="M12 8l3.3 2.4-1.3 3.9h-4l-1.3-3.9z"/>'),
  // Données : un sac qui reçoit et rend
  data: svg('<path d="M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15"/><path d="M12 4v11M8 11l4 4 4-4"/>'),
  // Paramètres : des curseurs
  sliders: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
  // Lecture de la démo
  play: svg('<path d="M8 5.5v13l10-6.5z"/>'),
  // Inviter : un maillon
  link: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
  // Exporter : une flèche qui sort
  download: svg('<path d="M12 4v11M8 11l4 4 4-4"/><path d="M5 20h14"/>'),
  // Imprimer
  print: svg('<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="7" rx="1.5"/><path d="M7 14h10v6H7z"/>'),
  // Alerte : un panneau triangulaire
  alert: svg('<path d="M12 4l9 16H3z"/><path d="M12 10v4.5M12 17.5v.01"/>'),
  // Appétence : une flamme (très forte envie d'apprendre)
  flame: svg('<path d="M12 21.5c-3.4 0-6-2.5-6-5.9 0-3.1 2.2-4.9 3.4-7.3.6 1.5 1.5 2.5 2.6 3 .2-3.2 1.2-5.9 3.6-7.8-.2 2.6.6 4.6 1.8 6.4 1.2 1.8 2.6 3.4 2.6 5.8 0 3.3-2.6 5.8-6 5.8z"/><path d="M12 21.5c-1.5 0-2.6-1.1-2.6-2.6 0-1.6 1.2-2.5 2.6-4 1.4 1.5 2.6 2.4 2.6 4 0 1.5-1.1 2.6-2.6 2.6z"/>'),
  // Modifier : un crayon
  edit: svg('<path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5z"/><path d="M13.5 7l3 3"/>'),
  // Valider
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  // Fermer, annuler
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  // Supprimer : une corbeille
  trash: svg('<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>'),
  // Copier
  copy: svg('<rect x="8.5" y="8.5" width="11" height="11" rx="1.5"/><path d="M15.5 8.5V5.5a1 1 0 0 0-1-1h-9a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3"/>'),
  // Photo
  camera: svg('<path d="M4 8.5h3l1.5-2.5h7L17 8.5h3V19H4z"/><circle cx="12" cy="13.5" r="3.2"/>'),
  // Recherche
  search: svg('<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>'),
};

/**
 * La marque : une balise de sentier, deux traits peints l'un sur l'autre (blanc, puis jaune).
 * @param {string} [className]
 * @returns {string}
 */
export function baliseMark(className = 'balise-mark') {
  return `<svg class="${className}" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true" focusable="false">
    <rect x="4" y="9" width="24" height="6" rx="1" fill="#FFFFFF"/>
    <rect x="4" y="17" width="24" height="6" rx="1" fill="var(--color-balise, #F6C700)"/>
  </svg>`;
}
