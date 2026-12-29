import { esc } from '../utils.js?v=a516e823d8f8';
import { icon } from '../assets/icons.js?v=a516e823d8f8';
import { InterviewCard, ProfessionCard } from '../components/Card.js?v=a516e823d8f8';
import { filterProfessions, normalize, queryCatalogInterviews } from '../data/queries.js?v=a516e823d8f8';

export default {
  title: 'Arama Sonuçları',
  render({ data, query }) {
    const q = String(query.q ?? '').trim();
    const terms = normalize(q).split(/\s+/).filter(Boolean);
    const sectors = terms.length ? data.sectors.filter((s) =>
      terms.every((term) => normalize(s.name + ' ' + s.filterLabel).includes(term)),
    ) : [];
    const professions = terms.length ? filterProfessions(data.views.professions, data.views.interviews, { q }) : [];
    const interviews = terms.length ? queryCatalogInterviews(data.views.interviews, { q }).list : [];
    const count = sectors.length + professions.length + interviews.length;
    return `
      <div class="container search-page">
        <header class="page-intro">
          <div>
            <p class="stub__eyebrow">Kariyer Keşfi</p>
            <h1>Arama Sonuçları</h1>
            <p class="page-intro__desc">${q ? `“${esc(q)}” için ${count} sonuç bulundu.` : 'Üst menüden meslek, kişi veya röportaj arayabilirsin.'}</p>
          </div>
        </header>
        ${sectors.length ? `<section class="detail-block"><h2>Alanlar</h2>
          <div class="search-page__sectors">${sectors.map((s) => `<a class="chip" href="#/alan?sektor=${encodeURIComponent(s.id)}">${esc(s.name)} ${icon('arrow-right', { size: 16 })}</a>`).join('')}</div>
        </section>` : ''}
        ${professions.length ? `<section class="detail-block"><h2>Meslekler</h2>
          <div class="profession-grid">${professions.map(ProfessionCard).join('')}</div>
        </section>` : ''}
        ${interviews.length ? `<section class="detail-block"><h2>Röportajlar</h2>
          <div class="interview-grid">${interviews.map(InterviewCard).join('')}</div>
        </section>` : ''}
        ${q && !count ? `<div class="card empty-state"><strong>Sonuç bulunamadı</strong><p>Başka bir meslek, kişi veya röportaj adı deneyebilirsin.</p></div>` : ''}
      </div>`;
  },
};
