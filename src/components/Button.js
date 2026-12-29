import { esc } from '../utils.js?v=46a065a8b77b';
import { icon } from '../assets/icons.js?v=46a065a8b77b';

/**
 * Buton / bağlantı-buton.
 * variant: primary (mavi) | accent (mercan) | success | outline | ghost
 */
export function Button({ label, variant = 'primary', size = '', href = '', iconName = '', attrs = '' }) {
  const cls = `btn btn--${variant}${size ? ` btn--${size}` : ''}`;
  const content = `${iconName ? icon(iconName) : ''}${esc(label)}`;
  return href
    ? `<a class="${cls}" href="${esc(href)}" ${attrs}>${content}</a>`
    : `<button class="${cls}" type="button" ${attrs}>${content}</button>`;
}
