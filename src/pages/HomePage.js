import { esc, formatCount } from '../utils.js?v=a516e823d8f8';
import { icon } from '../assets/icons.js?v=a516e823d8f8';
import { Button } from '../components/Button.js?v=a516e823d8f8';
import { Chip } from '../components/Badge.js?v=a516e823d8f8';
import { InterviewCard } from '../components/Card.js?v=a516e823d8f8';
import { VideoPlayer } from '../components/VideoPlayer.js?v=a516e823d8f8';
import { filterInterviews } from '../data/queries.js?v=a516e823d8f8';

const SECTION_ID = 'roportajlar-bolumu';

const HERO_TAGS = [
  { icon: 'map', label: 'Yol' },
  { icon: 'search', label: 'Keşif' },
  { icon: 'video', label: 'Oynat (Video)' },
];

function quizInfo(data) {
  const count = data.quiz.questions.length;
  const minutes = Math.max(1, Math.ceil(count / 2));
  return `${count} soru · Yaklaşık ${minutes} dakika`;
}

/**
 * Alt bilgi hapı:
 * - hasRealData === false iken yalnızca kullanıcı arayüzünde örnek tanıtım metnini gösterir.
 * - hasRealData === true olduğunda sabit tanıtım sayıları kalıcı olarak kaldırılır ve gerçek istatistikler gösterilir.
 */
function buildStatsPillText(data) {
  if (!data.hasRealData && data.promoText) return data.promoText;
  const published = data.views.interviews.filter((i) => i.status === 'published');
  const totalViews = published.reduce((sum, i) => sum + (Number(i.views) || 0), 0);
  return `${formatCount(published.length)} Kariyer Röportajı • ${formatCount(totalViews)} Toplam İzlenme`;
}

/** Durumdan (filtre/arama) görünecek başlık, kartlar ve eylem butonunu üretir. */
function describe(data, state) {
  const { list, filtering } = filterInterviews(data.views.interviews, state);
  const publishedTotal = data.views.interviews.filter((i) => i.status === 'published').length;
  const sector = data.sectors.find((s) => s.id === state.sector);
  const q = state.q.trim();

  let heading = 'Öne Çıkan Kariyer Röportajları';
  if (q) heading = `“${q}” için sonuçlar${sector ? ` · ${sector.filterLabel}` : ''}`;
  else if (sector) heading = `${sector.filterLabel} Röportajları`;
  else if (state.showAll) heading = 'Tüm Röportajlar';

  const action = filtering
    ? { label: 'Filtreleri Temizle', icon: 'x' }
    : state.showAll
      ? { label: 'Öne Çıkanlara Dön', icon: 'arrow-right' }
      : { label: 'Tümünü Gör', icon: 'arrow-right' };

  const showAction = filtering || state.showAll || publishedTotal > list.length;

  const emptyHtml = filtering
    ? `<div class="card empty-state"><strong>Eşleşen röportaj bulunamadı</strong>
         <p>Başka bir anahtar kelime dene veya filtreleri temizle.</p></div>`
    : `<div class="card empty-state"><strong>Henüz başka öne çıkan röportaj yok</strong>
         <p>Yayındaki diğer röportajları “Tümünü Gör” ile inceleyebilirsin.</p></div>`;

  const cards = list.length ? list.map(InterviewCard).join('') : emptyHtml;

  return { heading, action, showAction, cards, status: `${list.length} röportaj listeleniyor`, filtering };
}

function readState(data, query) {
  return {
    sector: data.sectors.some((s) => s.id === query.sektor) ? query.sektor : 'all',
    q: query.q ?? '',
    showAll: false,
  };
}

const actionHtml = (a) => `${esc(a.label)}${icon(a.icon, { size: 16 })}`;

export default {
  title: 'Keşfet',

  render({ data, query }) {
    const state = readState(data, query);
    const published = data.views.interviews.filter((i) => i.status === 'published');
    const hero = published.find((i) => i.hero) ?? null;
    const view = describe(data, state);
    const statsText = buildStatsPillText(data);

    return `
      <div class="container home">
        <section class="hero" aria-labelledby="hero-title">
          <div class="hero__copy">
            <p class="hero__eyebrow">Kariyer Keşfi ve Röportaj Platformu</p>
            <h1 id="hero-title" class="hero__title">Geleceğini Keşfetmeye Hazır Mısın?</h1>
            <p class="hero__text">Hayalindeki mesleği uzmanlarından dinle, kendi yolunu çiz ve geleceğine yön ver.</p>
            <ul class="hero__tags" aria-label="Platform ilkeleri">
              ${HERO_TAGS.map((t) => `<li class="tag">${icon(t.icon, { size: 16 })}${esc(t.label)}</li>`).join('')}
            </ul>
            <div class="hero__actions">
              ${Button({ label: 'Kariyer Testine Başla', variant: 'accent', size: 'lg', href: '#/test', iconName: 'compass' })}
              ${Button({ label: 'Röportajları İzle', variant: 'primary', size: 'lg', href: '#/', iconName: 'play-outline', attrs: `data-scroll-to="${SECTION_ID}"` })}
            </div>
            <p class="hero__quiz-info">${icon('clock', { size: 16 })}${esc(quizInfo(data))}</p>
          </div>
          <div class="hero__media">
            ${hero
              ? VideoPlayer({ interview: hero, variant: 'hero', href: `#/roportaj/${hero.slug}` })
              : `<div class="card empty-state"><strong>Ana vitrin videosu henüz seçilmedi</strong><p>Öne çıkan bir röportaj seçildiğinde burada yer alacak.</p></div>`}
          </div>
        </section>

        <section class="home-categories" aria-labelledby="categories-heading">
          <div class="section-head">
            <h2 id="categories-heading">Alanlara Göre Keşfet</h2>
          </div>
          <div class="filter-bar__chips" role="group" aria-label="Röportajları kategoriye göre filtrele" data-chip-group>
            ${Chip('Tüm Alanlar', { active: state.sector === 'all', value: 'all' })}
            ${data.sectors.map((s) => Chip(s.filterLabel, { active: state.sector === s.id, value: s.id })).join('')}
          </div>
          <p class="home-categories__hint">Diğer alanlar için yana kaydır.</p>
        </section>

        <section class="home-section" id="${SECTION_ID}" aria-labelledby="featured-heading">
          <div class="section-head">
            <h2 id="featured-heading" data-results-heading>${esc(view.heading)}</h2>
            <button class="link-btn" type="button" data-results-action ${view.showAction ? '' : 'hidden'}>${actionHtml(view.action)}</button>
          </div>
          <div class="interview-grid" data-interview-grid>${view.cards}</div>
          <p class="sr-only" role="status" aria-live="polite" data-results-status>${esc(view.status)}</p>
        </section>

        <section class="home-stats" aria-label="Platform bilgileri">
          <p class="stats-pill" data-stats-pill>${icon('rocket', { size: 16 })}<span>${esc(statsText)}</span></p>
          ${!data.hasRealData ? '<p class="home-sample-note">İçerikler ve tanıtım sayıları örnek amaçlıdır.</p>' : ''}
        </section>
      </div>`;
  },

  /** Arama kutusu ve kategori çipleri mock veriyi canlı filtreler. */
  mount(root, { data, query }) {
    const state = readState(data, query);
    const grid = root.querySelector('[data-interview-grid]');
    const heading = root.querySelector('[data-results-heading]');
    const actionBtn = root.querySelector('[data-results-action]');
    const status = root.querySelector('[data-results-status]');
    const chips = [...root.querySelectorAll('[data-chip]')];

    function update() {
      const view = describe(data, state);
      heading.textContent = view.heading;
      grid.innerHTML = view.cards;
      actionBtn.innerHTML = actionHtml(view.action);
      actionBtn.hidden = !view.showAction;
      status.textContent = view.status;
      chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.chip === state.sector)));

      // Paylaşılabilir adres (sayfayı yeniden render etmeden)
      const params = new URLSearchParams();
      if (state.q.trim()) params.set('q', state.q.trim());
      if (state.sector !== 'all') params.set('sektor', state.sector);
      history.replaceState(null, '', params.toString() ? `#/?${params}` : '#/');
    }

    root.querySelector('[data-chip-group]')?.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-chip]');
      if (!chip) return;
      state.sector = chip.dataset.chip;
      update();
    });

    actionBtn?.addEventListener('click', () => {
      const { filtering } = describe(data, state);
      if (filtering) {
        state.sector = 'all';
        state.q = '';
      } else {
        state.showAll = !state.showAll;
      }
      update();
    });
  },
};
