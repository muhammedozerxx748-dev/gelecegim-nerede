import { esc } from '../utils.js?v=46a065a8b77b';
import { icon } from '../assets/icons.js?v=46a065a8b77b';
import { Button } from '../components/Button.js?v=46a065a8b77b';
import { Chip } from '../components/Badge.js?v=46a065a8b77b';
import { InterviewCard } from '../components/Card.js?v=46a065a8b77b';
import { queryCatalogInterviews } from '../data/queries.js?v=46a065a8b77b';

const SORTS = [
  { value: 'newest', label: 'En Yeni Eklenenler' },
  { value: 'popular', label: 'En Çok İzlenenler' },
  { value: 'shortest', label: 'Süreye Göre (Kısadan Uzuna)' },
];

function readState(data, query) {
  return {
    sector: data.sectors.some((s) => s.id === query.sektor) ? query.sektor : 'all',
    q: query.q ?? '',
    sort: SORTS.some((s) => s.value === query.sirala) ? query.sirala : 'newest',
  };
}

function describeCatalog(data, state) {
  const { list, filtering } = queryCatalogInterviews(data.views.interviews, state);
  const sector = data.sectors.find((s) => s.id === state.sector);
  const q = state.q.trim();

  let countText = `${list.length} kariyer röportajı listeleniyor`;
  if (sector) countText += ` · ${sector.filterLabel}`;
  if (q) countText += ` · “${q}”`;

  const emptyHtml =
    sector !== 'all' || Boolean(q)
      ? `<div class="card empty-state">
           <strong>Aramana uygun röportaj bulunamadı</strong>
           <p>Farklı bir anahtar kelime veya sektör seçerek tüm röportajları inceleyebilirsin.</p>
         </div>`
      : `<div class="card empty-state">
           <strong>Henüz yayında röportaj bulunmuyor</strong>
           <p>Yönetici panelinden eklenen gerçek röportajlar onaylandığında bu arşivde listelenecek.</p>
         </div>`;

  const cards = list.length ? list.map(InterviewCard).join('') : emptyHtml;
  return { cards, countText, filtering };
}

export default {
  title: 'Röportajlar',

  render({ data, query }) {
    const state = readState(data, query);
    const view = describeCatalog(data, state);

    return `
      <div class="container interviews-page">
        <header class="page-intro">
          <div>
            <p class="stub__eyebrow">Kariyer Röportajları Arşivi</p>
            <h1>Uzmanlarla Kariyer Röportajları</h1>
            <p class="page-intro__desc">Farklı sektörlerden uzmanların eğitim yolculuğunu, günlük çalışma rutinini ve kariyer tavsiyelerini keşfet.</p>
          </div>
          ${Button({ label: 'Bana Hangi Alan Uyar?', variant: 'accent', href: '#/test', iconName: 'compass' })}
        </header>

        <section class="interviews-controls card" aria-label="Röportaj arama ve sıralama">
          <div class="interviews-controls__row">
            <div class="search interviews-controls__search">
              <label class="sr-only" for="catalog-search">Röportajlarda ara</label>
              ${icon('search')}
              <input id="catalog-search" type="search" placeholder="Röportaj başlığı, konuşmacı, meslek veya etiket ara..." value="${esc(state.q)}" autocomplete="off" data-catalog-search>
            </div>
            <div class="interviews-controls__sort">
              <label for="catalog-sort">Sıralama</label>
              <select id="catalog-sort" data-catalog-sort>
                ${SORTS.map((s) => `<option value="${esc(s.value)}"${s.value === state.sort ? ' selected' : ''}>${esc(s.label)}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="professions-toolbar interviews-controls__bottom">
            <div class="filter-bar__chips" role="group" aria-label="Sektöre göre filtrele" data-catalog-chips>
              ${Chip('Tüm Sektörler', { active: state.sector === 'all', value: 'all' })}
              ${data.sectors.map((s) => Chip(s.filterLabel, { active: state.sector === s.id, value: s.id })).join('')}
            </div>
            <div class="professions-toolbar__meta">
              <span class="professions-count" role="status" aria-live="polite" data-catalog-count>${esc(view.countText)}</span>
              <button class="link-btn" type="button" data-catalog-reset ${view.filtering ? '' : 'hidden'}>Filtreleri Temizle</button>
            </div>
          </div>
        </section>

        <section aria-label="Röportaj listesi">
          <div class="interview-grid" data-catalog-grid>${view.cards}</div>
        </section>
      </div>`;
  },

  mount(root, { data, query }) {
    const state = readState(data, query);
    const grid = root.querySelector('[data-catalog-grid]');
    const countEl = root.querySelector('[data-catalog-count]');
    const resetBtn = root.querySelector('[data-catalog-reset]');
    const searchInput = root.querySelector('[data-catalog-search]');
    const sortSelect = root.querySelector('[data-catalog-sort]');
    const chips = [...root.querySelectorAll('[data-catalog-chips] [data-chip]')];


    function update(source = null) {
      if (source !== searchInput && searchInput) searchInput.value = state.q;
      if (sortSelect) sortSelect.value = state.sort;

      const view = describeCatalog(data, state);
      grid.innerHTML = view.cards;
      countEl.textContent = view.countText;
      resetBtn.hidden = !view.filtering;
      chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.chip === state.sector)));

      const sp = new URLSearchParams();
      if (state.sector !== 'all') sp.set('sektor', state.sector);
      if (state.q.trim()) sp.set('q', state.q.trim());
      if (state.sort !== 'newest') sp.set('sirala', state.sort);
      history.replaceState(null, '', sp.toString() ? `#/roportajlar?${sp}` : '#/roportajlar');
    }

    searchInput?.addEventListener('input', () => {
      state.q = searchInput.value;
      update(searchInput);
    });

    sortSelect?.addEventListener('change', () => {
      state.sort = sortSelect.value;
      update(sortSelect);
    });

    root.querySelector('[data-catalog-chips]')?.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-chip]');
      if (!chip) return;
      state.sector = chip.dataset.chip;
      update();
    });

    resetBtn?.addEventListener('click', () => {
      state.sector = 'all';
      state.q = '';
      state.sort = 'newest';
      update();
    });
  },
};
