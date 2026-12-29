import { esc } from '../utils.js?v=680529afd517';

/** tone: neutral | success | warning | primary | accent | glass */
export function Badge(label, tone = 'neutral') {
  return `<span class="badge${tone === 'neutral' ? '' : ` badge--${tone}`}">${esc(label)}</span>`;
}

/** Filtre çipi (Adım 1'de dinamik filtreleme için kullanılacak). */
export function Chip(label, { active = false, value = '' } = {}) {
  return `<button class="chip" type="button" aria-pressed="${active}" data-chip="${esc(value || label)}">${esc(label)}</button>`;
}
