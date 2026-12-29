import { toggleTheme } from './ThemeToggle.js?v=680529afd517';
import { Navbar } from './Navbar.js?v=680529afd517';
import { Footer } from './Footer.js?v=680529afd517';
import { AdminSidebar } from './AdminSidebar.js?v=680529afd517';
import { AdminTopbar } from './AdminTopbar.js?v=680529afd517';
import { requestScroll } from '../router.js?v=680529afd517';
import { databaseStatus } from '../data/remoteStore.js?v=680529afd517';

/**
 * İki ortak kabuk:
 *  - public: Navbar + içerik + Footer
 *  - admin : koyu sol menü + üst bar + içerik
 */
export function Layout({ kind, content, ctx, page }) {
  if (kind === 'admin') {
    const db = databaseStatus();
    if (db.enabled && !db.authenticated) {
      return `
        <a class="skip-link" href="#main">İçeriğe geç</a>
        <main id="main" tabindex="-1">${content}</main>`;
    }
    const active = ctx.params.section || 'overview';
    const videoCount = ctx.data.adminViews.interviews.length;
    const pendingVideos = ctx.data.adminViews.interviews.filter((i) => i.status === 'review').length;
    const pendingComments = (ctx.data.adminViews.comments || []).filter((c) => c.status === 'review').length;
    const hasNotifications = pendingVideos > 0 || pendingComments > 0;
    return `
      <a class="skip-link" href="#main">İçeriğe geç</a>
      <div class="admin-shell" data-admin-shell>
        ${AdminSidebar({ active, interviewCount: videoCount, user: ctx.data.admin.user })}
        <div class="admin-main">
          ${AdminTopbar({ title: page.adminTitle?.(ctx) ?? page.title, crumbs: page.crumbs?.(ctx) ?? [], user: ctx.data.admin.user, hasNotifications })}
          <main id="main" tabindex="-1" class="admin-content">${content}</main>
        </div>
      </div>`;
  }
  return `
    <a class="skip-link" href="#main">İçeriğe geç</a>
    <div class="public-shell">
      ${Navbar({ path: ctx.path, query: ctx.query })}
      <main id="main" tabindex="-1">${content}</main>
      ${Footer()}
    </div>`;
}

/** Yerleşimdeki ortak etkileşimler (mobil menü, arama formu, Escape kapatma). */
export function mountLayout(root) {
  const onThemeClick = (event) => {
    if (event.target.closest('[data-theme-toggle]')) toggleTheme();
  };
  root.addEventListener('click', onThemeClick);
  const navbar = root.querySelector('[data-navbar]');
  const navToggle = root.querySelector('[data-nav-toggle]');

  function closePublicNav(restoreFocus = false) {
    if (!navbar?.classList.contains('navbar--open')) return;
    navbar.classList.remove('navbar--open');
    navToggle?.setAttribute('aria-expanded', 'false');
    if (restoreFocus) navToggle?.focus();
  }

  navToggle?.addEventListener('click', () => {
    const open = navbar.classList.toggle('navbar--open');
    navToggle.setAttribute('aria-expanded', String(open));
  });

  navbar?.querySelector('.navbar__links')?.addEventListener('click', (e) => {
    if (e.target.closest('a')) closePublicNav();
  });

  const shell = root.querySelector('[data-admin-shell]');
  const sidebarToggle = root.querySelector('[data-sidebar-toggle]');

  function setAdminNavOpen(next, restoreFocus = false) {
    if (!shell) return;
    shell.classList.toggle('admin-shell--nav-open', next);
    sidebarToggle?.setAttribute('aria-expanded', String(next));
    if (!next && restoreFocus) sidebarToggle?.focus();
  }

  sidebarToggle?.addEventListener('click', () => {
    setAdminNavOpen(!shell.classList.contains('admin-shell--nav-open'));
  });
  root.querySelector('[data-sidebar-close]')?.addEventListener('click', () => setAdminNavOpen(false));
  root.querySelector('#admin-sidebar .sidebar__nav')?.addEventListener('click', (e) => {
    if (e.target.closest('a')) setAdminNavOpen(false);
  });

  // Genel arama tüm sayfalardan aynı sonuç ekranına gider.
  root.querySelectorAll('[data-search-form]').forEach((form) =>
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (form.dataset.searchScope !== 'site') return;
      const q = form.querySelector('input')?.value.trim() ?? '';
      closePublicNav();
      location.hash = q ? `#/ara?q=${encodeURIComponent(q)}` : '#/ara';
    }),
  );

  root.querySelector('.skip-link')?.addEventListener('click', (e) => {
    e.preventDefault();
    const main = root.querySelector('#main');
    main?.focus();
    main?.scrollIntoView();
  });

  // [data-scroll-to="id"]: o bölüme kaydır; sayfada yoksa önce ana ekrana git.
  root.querySelectorAll('[data-scroll-to]').forEach((el) =>
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const id = el.dataset.scrollTo;
      const target = document.getElementById(id);
      closePublicNav();
      if (target) target.scrollIntoView();
      else { requestScroll(id); location.hash = '#/'; }
    }),
  );

  const onKeyDown = (e) => {
    if (e.key !== 'Escape') return;
    if (navbar?.classList.contains('navbar--open')) closePublicNav(true);
    if (shell?.classList.contains('admin-shell--nav-open')) setAdminNavOpen(false, true);
  };
  window.addEventListener('keydown', onKeyDown);

  return () => {
    root.removeEventListener('click', onThemeClick);
    window.removeEventListener('keydown', onKeyDown);
  };
}
