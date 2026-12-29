import { esc, formatLongDate } from '../utils.js?v=46a065a8b77b';
import { icon } from '../assets/icons.js?v=46a065a8b77b';
import { Button } from './Button.js?v=46a065a8b77b';
import { ThemeToggle } from './ThemeToggle.js?v=46a065a8b77b';
import { SearchBox } from './Navbar.js?v=46a065a8b77b';

export function AdminTopbar({ title, crumbs = [], user = null, hasNotifications = false }) {
  const pathTrail = ['Yönetim', ...crumbs];
  return `
    <header class="topbar">
      <button class="icon-btn topbar__menu-btn" type="button" aria-label="Menüyü aç" aria-expanded="false" aria-controls="admin-sidebar" data-sidebar-toggle>${icon('menu', { size: 24 })}</button>
      <div class="topbar__titles">
        <h1 class="topbar__title">${esc(title)}</h1>
        <div class="topbar__sub">
          <span>${esc(formatLongDate())}</span>
          <span aria-hidden="true">•</span>
          <ol class="topbar__crumbs" aria-label="Sayfa yolu">${pathTrail.map((c) => `<li>${esc(c)}</li>`).join('')}</ol>
        </div>
      </div>
      <div class="topbar__actions">
        ${ThemeToggle()}
        ${SearchBox({ id: 'admin-search', placeholder: 'Video, kullanıcı, kurum veya konuşmacı ara...', scope: 'admin' })}
        ${Button({ label: 'Yeni Röportaj Ekle', variant: 'accent', iconName: 'plus', attrs: 'data-action="new-interview"' })}
        ${Button({ label: 'Canlı Yayın Oluştur', variant: 'primary', iconName: 'plus', attrs: 'data-action="new-live"' })}
        <button class="icon-btn" type="button" aria-label="Bildirimler" data-action="notifications">
          ${icon('bell')}
          <span class="icon-btn__dot" data-notification-dot ${hasNotifications ? '' : 'hidden'}></span>
        </button>
        ${user
          ? `<a class="topbar__user" href="#/admin/settings" aria-label="${esc(user.name)} — Sistem ayarları">
               <span class="topbar__avatar" data-topbar-avatar>${esc(user.initials)}</span>
               ${icon('chevron-down', { size: 16 })}
             </a>`
          : ''}
      </div>
    </header>`;
}
