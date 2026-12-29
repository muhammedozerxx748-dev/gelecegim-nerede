import { esc } from '../utils.js?v=46a065a8b77b';
import { icon } from '../assets/icons.js?v=46a065a8b77b';
import { Logo } from './Logo.js?v=46a065a8b77b';
import { ThemeToggle } from './ThemeToggle.js?v=46a065a8b77b';
import { Button } from './Button.js?v=46a065a8b77b';

export const NAV_ITEMS = [
  { label: 'Keşfet', href: '#/', match: (p) => p === '/' },
  { label: 'Meslekler', href: '#/alan', match: (p) => p.startsWith('/alan') },
  { label: 'Röportajlar', href: '#/roportajlar', match: (p) => p.startsWith('/roportaj') },
  { label: 'Kariyer Testi', href: '#/test', match: (p) => p.startsWith('/test') },
];

export function SearchBox({ id = 'site-search', placeholder = 'Meslek, kişi veya röportaj ara...', scope = 'site', value = '' } = {}) {
  return `
    <form class="search" role="search" data-search-form data-search-scope="${esc(scope)}">
      <label class="sr-only" for="${esc(id)}">Ara</label>
      ${icon('search')}
      <input id="${esc(id)}" name="q" type="search" placeholder="${esc(placeholder)}" value="${esc(value)}" autocomplete="off">
    </form>`;
}

export function Navbar({ path, query = {} }) {
  const links = NAV_ITEMS.map(
    (item) => `<a class="navbar__link" href="${item.href}"${item.match(path) ? ' aria-current="page"' : ''}>${esc(item.label)}</a>`,
  ).join('');
  return `
    <header class="navbar" data-navbar>
      <div class="container navbar__inner">
        ${Logo({ variant: 'light', iconSize: 44 })}
        <button class="icon-btn navbar__toggle" type="button" aria-label="Menüyü aç/kapat" aria-expanded="false" aria-controls="nav-menu" data-nav-toggle>${icon('menu', { size: 24 })}</button>
        ${ThemeToggle('navbar__theme')}
        <div class="navbar__menu" id="nav-menu">
          <nav class="navbar__links" aria-label="Ana menü">${links}</nav>
          ${SearchBox({ value: path === '/ara' ? query.q ?? '' : '' })}
          <div class="navbar__actions">
            ${Button({ label: 'Hemen Keşfet', variant: 'primary', href: '#/', attrs: 'data-scroll-to="roportajlar-bolumu"' })}
          </div>
        </div>
      </div>
    </header>`;
}
