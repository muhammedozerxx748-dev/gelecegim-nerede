import { initTheme } from './components/ThemeToggle.js?v=a516e823d8f8';
import { loadData } from './data/index.js?v=a516e823d8f8';
import { createRouter, takeScroll } from './router.js?v=a516e823d8f8';
import { Layout, mountLayout } from './components/Layout.js?v=a516e823d8f8';
import { esc } from './utils.js?v=a516e823d8f8';

import HomePage from './pages/HomePage.js?v=a516e823d8f8';
import DetailPage from './pages/DetailPage.js?v=a516e823d8f8';
import InterviewPage from './pages/InterviewPage.js?v=a516e823d8f8';
import InterviewsPage from './pages/InterviewsPage.js?v=a516e823d8f8';
import QuizPage from './pages/QuizPage.js?v=a516e823d8f8';
import SearchPage from './pages/SearchPage.js?v=a516e823d8f8';
import AdminPage from './pages/AdminPage.js?v=a516e823d8f8';
import NotFoundPage from './pages/NotFoundPage.js?v=a516e823d8f8';
import StyleGuidePage from './pages/StyleGuidePage.js?v=a516e823d8f8';
import FeedbackPage from './pages/FeedbackPage.js?v=a516e823d8f8';

/** Rota tablosu. layout: 'public' (varsayılan) | 'admin' (sayfanın `layout` alanından gelir). */
const routes = [
  { path: '/', page: HomePage },
  { path: '/alan/:slug?', page: DetailPage },
  { path: '/roportajlar', page: InterviewsPage },
  { path: '/roportaj/:slug', page: InterviewPage },
  { path: '/test', page: QuizPage },
  { path: '/ara', page: SearchPage },
  { path: '/geri-bildirim', page: FeedbackPage },
  { path: '/admin/:section?', page: AdminPage },
  { path: '/stil', page: StyleGuidePage }, // geliştirici sayfası
];

initTheme();

const app = document.getElementById('app');

function showError(error) {
  const fileHint = location.protocol === 'file:'
    ? '<p>Bu uygulama ES modülleri ve <code>fetch</code> kullanır; <code>file://</code> ile açılamaz. Proje klasöründe <code>npm start</code> (veya <code>python3 -m http.server 5173</code>) çalıştırıp <code>http://localhost:5173</code> adresini açın.</p>'
    : '';
  app.innerHTML = `<div class="container" style="padding-block:3rem"><h1>Uygulama başlatılamadı</h1><p style="margin-top:.75rem">${esc(error.message)}</p>${fileHint}</div>`;
  console.error(error);
}

async function boot() {
  try {
    const data = await loadData();
    let cleanupPage = null;
    let cleanupLayout = null;
    const router = createRouter(routes, {
      notFound: { page: NotFoundPage },
      onChange({ route, params, query, path }) {
        if (typeof cleanupPage === 'function') {
          cleanupPage();
          cleanupPage = null;
        }
        if (typeof cleanupLayout === 'function') {
          cleanupLayout();
          cleanupLayout = null;
        }
        const page = route.page;
        const ctx = { data, params, query, path };
        app.innerHTML = Layout({ kind: page.layout ?? 'public', content: page.render(ctx), ctx, page });
        cleanupLayout = mountLayout(app) ?? null;
        cleanupPage = page.mount?.(app, ctx) ?? null;
        document.title = `${page.pageTitle?.(ctx) ?? page.title} • Geleceğim Nerede?`;
        const scrollId = takeScroll();
        const target = scrollId && document.getElementById(scrollId);
        if (target) target.scrollIntoView();
        else window.scrollTo(0, 0);
      },
    });
    router.start();
  } catch (error) {
    showError(error);
  }
}

boot();
