import { esc } from '../utils.js?v=46a065a8b77b';
import { icon } from '../assets/icons.js?v=46a065a8b77b';
import { Logo } from './Logo.js?v=46a065a8b77b';

export const ADMIN_NAV = [
  { key: 'overview', label: 'Genel Bakış', sub: '(Dashboard)', icon: 'grid' },
  { key: 'interviews', label: 'Röportaj Yönetimi', sub: '(Video)', icon: 'video', count: true },
  { key: 'speakers', label: 'Konuşmacılar & Uzmanlar', icon: 'users' },
  { key: 'professions', label: 'Meslekler & Sektörler', icon: 'briefcase' },
  { key: 'students', label: 'Kullanıcı & Kurum Yönetimi', icon: 'users' },
  { key: 'tests', label: 'Kariyer Testleri & Analiz', icon: 'check-square' },
  { key: 'live', label: 'Canlı Yayın Planlayıcı', icon: 'radio' },
  { key: 'comments', label: 'Yorumlar & Geri Bildirimler', icon: 'message' },
  { key: 'reports', label: 'Raporlar & Analitik', icon: 'bar-chart' },
  { key: 'settings', label: 'Sistem Ayarları', icon: 'settings' },
];

export function AdminSidebar({ active = 'overview', interviewCount = 0, user }) {
  const items = ADMIN_NAV.map((item) => {
    const href = item.key === 'overview' ? '#/admin' : `#/admin/${item.key}`;
    return `
      <a class="sidebar__link" href="${href}"${item.key === active ? ' aria-current="page"' : ''}>
        ${icon(item.icon)}
        <span class="sidebar__label">${esc(item.label)}${item.sub ? `<small>${esc(item.sub)}</small>` : ''}</span>
        ${item.count ? `<span class="sidebar__count" data-sidebar-interview-count>${interviewCount}</span>` : ''}
      </a>`;
  }).join('');

  return `
    <aside class="sidebar" id="admin-sidebar" aria-label="Yönetici menüsü">
      <div class="sidebar__brand">${Logo({ variant: 'dark', href: '#/admin', subtitle: 'YÖNETİCİ PANELİ', iconSize: 44 })}</div>
      <nav class="sidebar__nav">${items}</nav>
      <div class="sidebar__profile">
        <span class="sidebar__avatar" aria-hidden="true">${esc(user?.initials ?? '')}</span>
        <span class="sidebar__who"><strong>${esc(user?.name ?? '')}</strong><span>${esc(user?.role ?? '')}</span></span>
        <a class="icon-btn sidebar__logout" href="#/" aria-label="Çıkış yap — siteye dön">${icon('logout')}</a>
      </div>
    </aside>
    <div class="sidebar-scrim" data-sidebar-close></div>`;
}
