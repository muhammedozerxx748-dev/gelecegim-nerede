import { icon } from '../assets/icons.js?v=680529afd517';

const KEY = 'gelecegim_theme';
let preference = null;
let media = null;

function readPreference() {
  try {
    const value = globalThis.localStorage?.getItem(KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch { return null; }
}

export function resolveTheme(saved, systemDark) {
  return saved === 'light' || saved === 'dark' ? saved : systemDark ? 'dark' : 'light';
}

function updateButtons(theme) {
  document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
    const label = theme === 'dark' ? 'Açık moda geç' : 'Koyu moda geç';
    button.innerHTML = icon(theme === 'dark' ? 'sun' : 'moon');
    button.setAttribute('aria-label', label);
    button.title = label;
  });
}

function applyTheme() {
  const theme = resolveTheme(preference, media?.matches);
  document.documentElement.dataset.theme = theme;
  updateButtons(theme);
}

export function initTheme() {
  preference = readPreference();
  media = window.matchMedia?.('(prefers-color-scheme: dark)') ?? null;
  applyTheme();
  media?.addEventListener?.('change', () => { if (!preference) applyTheme(); });
  window.addEventListener('storage', (event) => {
    if (event.key === KEY || event.key === null) {
      preference = readPreference();
      applyTheme();
    }
  });
}

export function ThemeToggle(extraClass = '') {
  const dark = document.documentElement.dataset.theme === 'dark';
  const label = dark ? 'Açık moda geç' : 'Koyu moda geç';
  return `<button class="icon-btn theme-toggle ${extraClass}" type="button" data-theme-toggle
    aria-label="${label}" title="${label}">${icon(dark ? 'sun' : 'moon')}</button>`;
}

export function toggleTheme() {
  preference = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  try { globalThis.localStorage?.setItem(KEY, preference); } catch { /* Bu oturumda uygulanır. */ }
  applyTheme();
}
