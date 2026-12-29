import { esc } from '../utils.js?v=680529afd517';

/** Marka logosu: simge (SVG) + yazı. variant: 'light' (açık zemin) | 'dark' (koyu zemin). */
export function Logo({ variant = 'light', href = '#/', subtitle = 'KARİYER KEŞİF PLATFORMU', iconSize = 44 } = {}) {
  return `
    <a class="logo logo--${variant}" href="${esc(href)}" aria-label="Geleceğim Nerede? — ana sayfa">
      <img class="logo__icon" src="src/assets/logo-icon${variant === 'dark' ? '-dark' : ''}.svg" alt="" width="${iconSize}" height="${iconSize}">
      <span class="logo__text">
        <span class="logo__line1">GELECEĞİM</span>
        <span class="logo__line2">NEREDE?</span>
        <span class="logo__sub">${esc(subtitle)}</span>
      </span>
    </a>`;
}
