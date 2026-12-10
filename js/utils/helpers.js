/**
 * Utility helpers for the Skills Matrix application.
 * Pure functions with no side effects.
 */

/**
 * Generate a unique identifier.
 * @returns {string} A unique ID string
 */
export function generateId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Debounce a function call.
 * @param {Function} fn - The function to debounce
 * @param {number} delay - Delay in milliseconds
 * @returns {Function} Debounced function
 */
export function debounce(fn, delay = 300) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

/**
 * Extract initials from a full name (up to 2 characters).
 * @param {string} name - Full name
 * @returns {string} Initials (e.g. "JD" for "John Doe")
 */
export function getInitials(name) {
  if (!name) return '?';
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(word => word[0].toUpperCase())
    .join('');
}

/**
 * Skill level definitions with labels, colors, and numeric values.
 */
// Rampe rouge → orange → jaune → vert (clartés très différentes, chiffre toujours écrit).
// color = fond de case, textColor = chiffre posé dessus, ink = la même couleur lisible en texte sur fond blanc (≥ 4,5:1) : mêmes valeurs que --color-level-* (variables.css) et que l’export Excel
export const SKILL_LEVELS = [
  { value: 0, label: 'Aucun',          labelEn: 'None',         color: '#E9EEF1', textColor: '#4B5A51', ink: '#5F6D65' },
  { value: 1, label: 'Débutant',       labelEn: 'Beginner',     color: '#F7A399', textColor: '#6E1610', ink: '#B42318' },
  { value: 2, label: 'Intermédiaire',  labelEn: 'Intermediate', color: '#FDC27E', textColor: '#6B3300', ink: '#B45309' },
  { value: 3, label: 'Confirmé',       labelEn: 'Confirmed',    color: '#FCE38A', textColor: '#5C4700', ink: '#8A6A00' },
  { value: 4, label: 'Expert',         labelEn: 'Expert',       color: '#43A866', textColor: '#0A2A1C', ink: '#1F7A45' },
];

/** Nombre de teintes d'étiquette (rôles, groupes) : css/components.css, classes .tag-hue-0 à .tag-hue-9. */
export const TAG_HUE_COUNT = 10;

/**
 * Split a role field (« Tech Lead, Accessibilité ») into its tokens.
 * @param {string} [role]
 * @returns {string[]}
 */
export function roleTokens(role) {
  return (role || '').split(',').map(r => r.trim()).filter(Boolean);
}

/**
 * Give each distinct value a hue, by alphabetical rank: a role or a group keeps the same colour everywhere
 * (matrix, tabs, settings, radar), and two values of a small team never share one (up to TAG_HUE_COUNT).
 * @param {string[]} values - Every occurrence (duplicates allowed)
 * @param {number} [offset=0] - Shift, so the first group does not take the first role's hue
 * @returns {(value: string) => string} value → CSS class « tag-hue-N »
 */
export function tagHueClass(values, offset = 0) {
  const sorted = [...new Set(values)].sort((a, b) => a.localeCompare(b, 'fr'));
  const rank = new Map(sorted.map((v, i) => [v, (i + offset) % TAG_HUE_COUNT]));
  return (value) => `tag-hue-${rank.get(value) ?? 0}`;
}

/** Hue classes for roles and groups of a team (groups start four hues further). */
export function teamTagHues(members) {
  return {
    role: tagHueClass(members.flatMap(m => roleTokens(m.role))),
    group: tagHueClass(members.flatMap(m => m.groups || []), 4),
  };
}

/**
 * Appetence level definitions.
 */
export const APPETENCE_LEVELS = [
  { value: 0, label: 'Aucune',  icon: '' },
  { value: 1, label: 'Faible',  icon: '♡' },
  { value: 2, label: 'Moyenne', icon: '♥' },
  { value: 3, label: 'Forte',   icon: '🔥' },
];

/**
 * Color palette for multi-member radar overlays (up to 6 members).
 */
export const MEMBER_COLORS = [
  { bg: 'rgba(79, 70, 229, 0.16)',   border: 'rgba(79, 70, 229, 0.9)',   point: '#4F46E5', label: 'Indigo' },
  { bg: 'rgba(234, 88, 12, 0.14)',   border: 'rgba(234, 88, 12, 0.9)',   point: '#EA580C', label: 'Orange' },
  { bg: 'rgba(13, 148, 136, 0.14)',  border: 'rgba(13, 148, 136, 0.9)',  point: '#0D9488', label: 'Lac' },
  { bg: 'rgba(192, 38, 211, 0.12)',  border: 'rgba(192, 38, 211, 0.85)', point: '#C026D3', label: 'Fuchsia' },
  { bg: 'rgba(202, 138, 4, 0.14)',   border: 'rgba(202, 138, 4, 0.9)',   point: '#CA8A04', label: 'Ocre' },
  { bg: 'rgba(31, 112, 73, 0.14)',   border: 'rgba(31, 112, 73, 0.9)',   point: '#1F7049', label: 'Sapin' },
];

/**
 * Get the label for a skill level value.
 * @param {number} level - Skill level (0-4)
 * @returns {string} Localized label
 */
export function getSkillLabel(level) {
  return SKILL_LEVELS[level]?.label ?? 'Inconnu';
}

/**
 * Get the appetence icon for a given value.
 * @param {number} appetence - Appetence value (0-3)
 * @returns {string} Icon character
 */
export function getAppetenceIcon(appetence) {
  return APPETENCE_LEVELS[appetence]?.icon ?? '';
}

/**
 * Get the appetence label for a given value.
 * @param {number} appetence - Appetence value (0-3)
 * @returns {string} Label
 */
export function getAppetenceLabel(appetence) {
  return APPETENCE_LEVELS[appetence]?.label ?? 'Inconnu';
}

/**
 * Sanitize a string for safe HTML insertion.
 * @param {string} str - Raw string
 * @returns {string} Escaped HTML string
 */
export function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/**
 * Clamp a number between min and max bounds.
 * @param {number} value - Value to clamp
 * @param {number} min - Minimum bound
 * @param {number} max - Maximum bound
 * @returns {number} Clamped value
 */
export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

/**
 * Compute the average of an array of numbers, ignoring NaN/null.
 * @param {number[]} values - Array of numeric values
 * @returns {number} Average or 0 if empty
 */
export function average(values) {
  const valid = values.filter(v => typeof v === 'number' && !isNaN(v));
  if (valid.length === 0) return 0;
  return valid.reduce((sum, v) => sum + v, 0) / valid.length;
}

/**
 * Sort an array of objects by a given key.
 * @param {Object[]} arr - Array of objects
 * @param {string} key - Property name to sort by
 * @param {boolean} [ascending=true] - Sort direction
 * @returns {Object[]} New sorted array
 */
export function sortBy(arr, key, ascending = true) {
  return [...arr].sort((a, b) => {
    const va = a[key] ?? '';
    const vb = b[key] ?? '';
    if (va < vb) return ascending ? -1 : 1;
    if (va > vb) return ascending ? 1 : -1;
    return 0;
  });
}

/**
 * Format a date as a relative time string (e.g. "il y a 5 min").
 * @param {string|null} isoDate - ISO date string
 * @returns {string} Relative time or empty string if no date
 */
export function timeAgo(isoDate) {
  if (!isoDate) return '';
  const now = Date.now();
  const then = new Date(isoDate).getTime();
  const diffMs = now - then;
  if (diffMs < 0) return '';

  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours}h`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `il y a ${days}j`;

  const months = Math.floor(days / 30);
  if (months < 12) return `il y a ${months} mois`;

  return `il y a ${Math.floor(months / 12)} an${(Math.floor(months / 12)) > 1 ? 's' : ''}`;
}

/**
 * Download a string as a file in the browser.
 * @param {string} content - File content
 * @param {string} filename - Download file name
 * @param {string} [mimeType='text/csv'] - MIME type
 */
export function downloadFile(content, filename, mimeType = 'text/csv') {
  const bom = mimeType.startsWith('text/') ? '\uFEFF' : '';
  const blob = new Blob([bom + content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
