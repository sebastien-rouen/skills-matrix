/**
 * Le scénario de la démo jouée (components/tour.js) : Camille, manager, présente son équipe fictive.
 * Une étape = { view, target, face, say, why, how, prepare? } :
 *   - view : la vue à ouvrir ('matrix', 'dashboard'…) ;
 *   - target : sélecteur CSS, ou fonction qui rend l'élément à éclairer (rien = pas de projecteur) ;
 *   - face : la pose du personnage (css/images/tour/perso-<face>.svg) ;
 *   - say : sa réplique ; why : « Pourquoi » ; how : « Comment faire » ;
 *   - prepare : geste à faire avant d'éclairer (ouvrir un panneau replié au téléphone…).
 * Les textes disent ce que l'on voit à l'écran : si l'interface change, relire ce fichier.
 */

import { showDashTab } from '../views/dashboard-tabs.js?v=2026.12.10.13';

/** Au téléphone, une liste haute de plusieurs écrans s'éclaire par son premier élément. */
const narrow = () => window.innerWidth <= 768;
const pick = (wide, small) => () => document.querySelector(narrow() ? small : wide);

/** Open the matrix « Filtres et affichage » panel when it is folded (phone). */
function openMatrixTools() {
  const toggle = document.querySelector('#matrix-tools-toggle');
  if (toggle && toggle.offsetParent && toggle.getAttribute('aria-expanded') !== 'true') toggle.click();
}

/** Le tableau de bord est en onglets : chaque étape ouvre le sien avant d'éclairer. */
const openDashTab = (id) => () => showDashTab(id);

export const TOUR_NARRATOR = 'Camille, manager de l’équipe';

export const TOUR_STEPS = [
  {
    view: 'matrix',
    target: '.matrix-table',
    face: 'parle',
    say: 'Voici mon équipe : six personnes, une vingtaine de compétences. Qui sait quoi, ici ?',
    why: 'Les savoir-faire d’une équipe dorment dans les têtes. On s’en rend compte le jour où la seule personne qui sait est absente.',
    how: 'Une ligne par personne, une colonne par compétence. Tout est fictif dans cette démo, et rien n’est enregistré.',
  },
  {
    view: 'matrix',
    target: '.legend',
    prepare: openMatrixTools,
    face: 'coach',
    say: 'Du rouge au vert, comme un feu : 1 débutant en rouge, puis orange, jaune, et 4 expert en vert.',
    why: 'On repère d’un coup d’œil où l’équipe est solide (vert) et où elle démarre (rouge). Les quatre couleurs ont des clartés très différentes : lisibles même pour un daltonien.',
    how: 'Le chiffre reste écrit dans chaque case. Le ⚠, lui, signale une alerte.',
  },
  {
    view: 'matrix',
    target: '.matrix-table .skill-cell--level-4',
    face: 'idee',
    say: 'Chacun s’évalue, case par case : un clic ouvre le choix du niveau.',
    why: 'L’auto-évaluation suffit : on cherche une photo honnête de l’équipe, pas une note.',
    how: 'Au clavier : les flèches pour se déplacer, un chiffre de 0 à 4 pour le niveau, Alt + chiffre pour l’appétence.',
  },
  {
    view: 'matrix',
    // une autre case que celle de l'étape d'avant : appétence forte, niveau en dessous d'Expert
    target: () => document.querySelector('.matrix-table .skill-cell[data-appetence="3"]:not(.skill-cell--level-4)')
      || document.querySelector('.matrix-table .skill-cell__appetence')?.closest('.skill-cell'),
    face: 'idee',
    say: 'Ce petit symbole, c’est l’appétence : 🔥 veut dire « j’ai vraiment envie d’apprendre ça ».',
    why: 'Le niveau dit ce que l’on sait, l’appétence ce que l’on veut apprendre. Former quelqu’un de motivé rapporte deux fois plus.',
    how: 'L’appétence va de 0 à 3 ; elle se règle dans la même fenêtre que le niveau.',
  },
  {
    view: 'matrix',
    target: () => document.querySelector('.matrix-table .critical-mark')?.closest('th'),
    face: 'doute',
    say: 'Et ce ⚠ me prévient : cette compétence est critique, il y a moins de deux personnes confirmées ou expertes.',
    why: 'Si une seule personne sait déployer et qu’elle part en vacances, l’équipe est bloquée. C’est le « bus factor ».',
    how: 'Le seuil (deux par défaut) se règle dans Paramètres, rubrique Seuils.',
  },
  {
    view: 'dashboard',
    target: '.bus-factor-alert',
    prepare: openDashTab('overview'),
    face: 'doute',
    say: 'Le tableau de bord fait le tri pour moi : voici tout ce qui repose sur une seule personne.',
    why: 'On voit d’un coup d’œil où l’équipe est fragile, et qui porte trop de choses à lui seul.',
    how: 'Un clic sur une compétence ouvre la matrice, filtrée sur elle.',
  },
  {
    view: 'dashboard',
    target: pick('#dash-actions .action-board', '#dash-actions .action-group'),
    prepare: openDashTab('actions'),
    face: 'idee',
    say: 'Et voici quoi faire : qui former en priorité, et qui peut transmettre.',
    why: 'Mettre en binôme quelqu’un qui sait et quelqu’un qui a envie coûte moins cher qu’une formation, et ça soude l’équipe.',
    how: '« Transmettre » : quelqu’un sait déjà, voici qui a envie d’apprendre. « Former » : personne ne sait encore.',
  },
  {
    view: 'dashboard',
    target: pick('#dash-experts', '#dash-experts .resources__domain'),
    prepare: openDashTab('resources'),
    face: 'coach',
    say: 'Les personnes ressources, domaine par domaine : vers qui se tourner pour une question ou un binôme.',
    why: 'Pas de classement ni de médaille : il s’agit de savoir qui peut aider, pas qui est le meilleur.',
    how: 'Par ordre alphabétique ; en gras, le niveau Expert.',
  },
  {
    view: 'matrix',
    target: '#matrix-invite',
    face: 'pret',
    say: 'Pour remplir la vraie matrice, j’envoie un lien : chacun remplit sa propre fiche, sans compte.',
    why: 'Personne ne connaît mieux vos compétences que vous, et cela prend cinq minutes.',
    how: '« Inviter l’équipe » : deux clics, le lien est copié. Les réponses arrivent dans la matrice.',
  },
  {
    view: 'matrix',
    target: null,
    face: 'pret',
    say: 'À vous ! Créez votre équipe, ou gardez cette démo pour l’explorer à votre rythme.',
    why: '',
    how: '',
  },
];
