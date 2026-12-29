import { esc } from '../utils.js?v=a516e823d8f8';
import { icon } from '../assets/icons.js?v=a516e823d8f8';
import { Button } from '../components/Button.js?v=a516e823d8f8';
import { Badge, Chip } from '../components/Badge.js?v=a516e823d8f8';
import { InterviewCard, ProfessionCard } from '../components/Card.js?v=a516e823d8f8';
import { filterProfessions } from '../data/queries.js?v=a516e823d8f8';

/** Kısa meslek detay görünümü (#/alan/:slug) */
function renderProfessionDetail(data, slug) {
  const profession = data.views.professions.find((p) => p.slug === slug);
  if (!profession) {
    return `
      <div class="container empty-page">
        <div class="card empty-page__box">
          <p class="stub__eyebrow">Meslekler</p>
          <h1>Meslek bulunamadı</h1>
          <p>“${esc(slug)}” adresinde kayıtlı bir meslek bulunamadı.</p>
          <div class="empty-page__actions">
            ${Button({ label: 'Tüm Mesleklere Dön', variant: 'primary', href: '#/alan' })}
          </div>
        </div>
      </div>`;
  }

  const { sector } = profession;
  const accent = sector?.colorToken ? `var(${sector.colorToken})` : 'var(--brand-blue)';
  const publishedInterviews = data.views.interviews.filter(
    (i) => i.professionId === profession.id && i.status === 'published',
  );
  const inReview = data.views.interviews.some(
    (i) => i.professionId === profession.id && i.status === 'review',
  );
  const peerProfessions = filterProfessions(data.views.professions, data.views.interviews, {
    sector: sector.id,
  }).filter((p) => p.id !== profession.id);
  const otherProfessions = peerProfessions.length
    ? peerProfessions
    : filterProfessions(data.views.professions, data.views.interviews).filter((p) => p.id !== profession.id).slice(0, 3);

  return `
    <div class="container profession-detail">
      <nav class="breadcrumb" aria-label="Sayfa yolu">
        <a class="breadcrumb__back" href="#/alan">${icon('arrow-left', { size: 16 })}Meslekler</a>
        <span aria-hidden="true">/</span>
        <a href="#/alan?sektor=${esc(sector.id)}">${esc(sector.name)}</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">${esc(profession.name)}</span>
      </nav>

      <section class="card profession-hero" style="--prof-accent:${esc(accent)}">
        <div class="profession-hero__head">
          <span class="profession-hero__icon">${icon(sector.icon || 'briefcase', { size: 28 })}</span>
          <div class="profession-hero__titles">
            <div class="profession-hero__badges">
              <a class="badge badge--primary badge-link" href="#/alan?sektor=${esc(sector.id)}">${esc(sector.name)}</a>
              ${Badge(`${publishedInterviews.length} Kariyer Röportajı`, publishedInterviews.length ? 'success' : 'neutral')}
            </div>
            <h1>${esc(profession.name)}</h1>
            <p class="profession-hero__summary">${esc(profession.summary)}</p>
          </div>
          <div class="profession-hero__cta">
            ${publishedInterviews[0]
              ? Button({ label: 'Uzman Röportajını İzle', variant: 'primary', href: `#/roportaj/${publishedInterviews[0].slug}`, iconName: 'play' })
              : ''}
            ${Button({ label: 'Bana Hangi Alan Uyar?', variant: 'accent', href: '#/test', iconName: 'compass' })}
          </div>
        </div>

        <div class="profession-facts">
          <div class="profession-fact">
            <h2>${icon('graduation', { size: 18 })}Eğitim & Hazırlık Yolu</h2>
            <p>${esc(profession.education)}</p>
          </div>
          <div class="profession-fact">
            <h2>${icon('check-square', { size: 18 })}Öne Çıkan Yetkinlikler</h2>
            <ul class="tag-row" aria-label="Yetkinlikler">
              ${profession.tags.map((t) => `<li class="tag-pill">${esc(t)}</li>`).join('')}
            </ul>
          </div>
        </div>
      </section>

      <section class="detail-block" aria-labelledby="prof-interviews-heading">
        <div class="section-head">
          <h2 id="prof-interviews-heading">Bu Meslekteki Kariyer Röportajları</h2>
          <a class="link-btn" href="#/roportajlar">Tüm Röportajları Keşfet${icon('arrow-right', { size: 16 })}</a>
        </div>
        ${publishedInterviews.length
          ? `<div class="interview-grid">${publishedInterviews.map(InterviewCard).join('')}</div>`
          : `<div class="card empty-state">
               <strong>${inReview ? 'Bu mesleğin röportajı editör incelemesinde' : 'Bu meslek için röportaj hazırlanıyor'}</strong>
               <p>Çok yakında yayında olacak. Bu sırada diğer meslek röportajlarına göz atabilirsin.</p>
             </div>`}
      </section>

      <section class="detail-block" aria-labelledby="peer-prof-heading">
        <div class="section-head">
          <h2 id="peer-prof-heading">${peerProfessions.length ? `${esc(sector.name)} Alanındaki Diğer Meslekler` : 'Keşfedebileceğin Diğer Meslekler'}</h2>
          <a class="link-btn" href="#/alan">Tüm Meslekler${icon('arrow-right', { size: 16 })}</a>
        </div>
        <div class="profession-grid">
          ${otherProfessions.map(ProfessionCard).join('')}
        </div>
      </section>
    </div>`;
}

function readListState(data, query) {
  return {
    sector: data.sectors.some((s) => s.id === query.sektor) ? query.sektor : 'all',
    q: query.q ?? '',
  };
}

function describeProfessions(data, state) {
  const list = filterProfessions(data.views.professions, data.views.interviews, state);
  const sector = data.sectors.find((s) => s.id === state.sector);
  const countText = `${list.length} meslek listeleniyor${sector ? ` · ${sector.filterLabel}` : ''}`;
  const cards = list.length
    ? list.map(ProfessionCard).join('')
    : `<div class="card empty-state">
         <strong>Seçili filtrede meslek bulunamadı</strong>
         <p>Farklı bir sektör seçerek tüm meslekleri inceleyebilirsin.</p>
       </div>`;
  return { cards, countText, filtering: state.sector !== 'all' || Boolean(state.q.trim()) };
}

export default {
  title: 'Meslekler',
  pageTitle: ({ data, params }) => {
    if (!params.slug) return 'Meslekler';
    const prof = data.views.professions.find((p) => p.slug === params.slug);
    return prof ? `${prof.name} • Meslek Detayı` : 'Meslek Bulunamadı';
  },

  render({ data, params, query }) {
    if (params.slug) return renderProfessionDetail(data, params.slug);

    const state = readListState(data, query);
    const view = describeProfessions(data, state);

    return `
      <div class="container professions-page">
        <header class="page-intro">
          <div>
            <p class="stub__eyebrow">Meslek & Alan Rehberi</p>
            <h1>Meslekleri Sektörlere Göre Keşfet</h1>
            <p class="page-intro__desc">İlgi duyduğun sektörü seç, mesleklerin ne iş yaptığını ve eğitim yolunu öğren, uzman röportajlarını hemen izle.</p>
          </div>
          ${Button({ label: 'Bana Hangi Alan Uyar?', variant: 'accent', href: '#/test', iconName: 'compass' })}
        </header>

        <section class="professions-toolbar" aria-label="Sektör filtreleri">
          <div class="filter-bar__chips" role="group" aria-label="Sektöre göre filtrele" data-prof-chips>
            ${Chip('Tüm Meslekler', { active: state.sector === 'all', value: 'all' })}
            ${data.sectors.map((s) => Chip(s.filterLabel, { active: state.sector === s.id, value: s.id })).join('')}
          </div>
          <div class="professions-toolbar__meta">
            <span class="professions-count" role="status" aria-live="polite" data-prof-count>${esc(view.countText)}</span>
            <button class="link-btn" type="button" data-prof-reset ${view.filtering ? '' : 'hidden'}>Filtreyi Temizle</button>
          </div>
        </section>

        <section aria-label="Meslek kartları">
          <div class="profession-grid" data-prof-grid>${view.cards}</div>
        </section>
      </div>`;
  },

  mount(root, { data, params, query }) {
    if (params.slug) return;

    const state = readListState(data, query);
    const grid = root.querySelector('[data-prof-grid]');
    const countEl = root.querySelector('[data-prof-count]');
    const resetBtn = root.querySelector('[data-prof-reset]');
    const chips = [...root.querySelectorAll('[data-prof-chips] [data-chip]')];

    function update() {
      const view = describeProfessions(data, state);
      grid.innerHTML = view.cards;
      countEl.textContent = view.countText;
      resetBtn.hidden = !view.filtering;
      chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.chip === state.sector)));

      const sp = new URLSearchParams();
      if (state.sector !== 'all') sp.set('sektor', state.sector);
      if (state.q.trim()) sp.set('q', state.q.trim());
      history.replaceState(null, '', sp.toString() ? `#/alan?${sp}` : '#/alan');
    }

    root.querySelector('[data-prof-chips]')?.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-chip]');
      if (!chip) return;
      state.sector = chip.dataset.chip;
      update();
    });

    resetBtn?.addEventListener('click', () => {
      state.sector = 'all';
      state.q = '';
      update();
    });
  },
};
