/**
 * Hash tabanlı router (#/yol). Build adımı veya sunucu yönlendirmesi gerektirmez.
 * Rota yolları ':param' ve ':param?' (isteğe bağlı) destekler.
 */

function compile(path) {
  const keys = [];
  let src = '';
  for (const seg of path.split('/').filter(Boolean)) {
    const m = seg.match(/^:(\w+)(\?)?$/);
    if (m) {
      keys.push(m[1]);
      src += m[2] ? '(?:/([^/]+))?' : '/([^/]+)';
    } else {
      src += '/' + seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
  }
  return { re: new RegExp(`^${src}/?$`), keys };
}

export function currentLocation() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, queryString = ''] = raw.split('?');
  return { path: path || '/', query: Object.fromEntries(new URLSearchParams(queryString)) };
}

/** Başka sayfadayken "bölüme git" isteği: yeni sayfa render edildikten sonra o öğeye kaydırılır. */
let pendingScroll = null;
export const requestScroll = (id) => { pendingScroll = id; };
export function takeScroll() {
  const id = pendingScroll;
  pendingScroll = null;
  return id;
}

export function createRouter(routes, { onChange, notFound }) {
  const compiled = routes.map((route) => ({ route, ...compile(route.path) }));

  function resolve() {
    const { path, query } = currentLocation();
    for (const { route, re, keys } of compiled) {
      const m = path.match(re);
      if (m) {
        const params = {};
        keys.forEach((k, i) => { if (m[i + 1] !== undefined) params[k] = decodeURIComponent(m[i + 1]); });
        return { route, params, query, path };
      }
    }
    return { route: notFound, params: {}, query, path };
  }

  const run = () => onChange(resolve());
  window.addEventListener('hashchange', run);
  return { start: run };
}
