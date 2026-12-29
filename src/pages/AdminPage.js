import {
  esc,
  formatViews,
  formatDate,
  formatCount,
  formatDuration,
  localIsoDate,
  extractYouTubeId,
  getYouTubeThumbnail,
} from '../utils.js?v=46a065a8b77b';
import { icon } from '../assets/icons.js?v=46a065a8b77b';
import { Button } from '../components/Button.js?v=46a065a8b77b';
import { Badge } from '../components/Badge.js?v=46a065a8b77b';
import { ChartCard } from '../components/ChartCard.js?v=46a065a8b77b';
import { DataTable } from '../components/DataTable.js?v=46a065a8b77b';
import { ADMIN_NAV } from '../components/AdminSidebar.js?v=46a065a8b77b';
import { StubPanel } from '../components/StubPanel.js?v=46a065a8b77b';
import { databaseStatus } from '../data/remoteStore.js?v=46a065a8b77b';
import { ShareInterview, shareInterviewFromButton } from '../components/ShareInterview.js?v=46a065a8b77b';
import { prepareCoverImage } from '../components/coverImage.js?v=46a065a8b77b';
import { normalize } from '../data/queries.js?v=46a065a8b77b';
import {
  addInterview,
  updateInterview,
  setInterviewPlacement,
  approveInterview,
  saveSpeaker,
  saveProfession,
  saveSector,
  saveStudent,
  removeStudent,
  addLiveStream,
  updateLiveStream,
  removeLiveStream,
  addComment,
  setCommentStatus,
  removeComment,
  saveQuizQuestion,
  saveQuizResults,
  saveAdminProfile,
  exportRealStoreSnapshot,
  initializeDatabase,
} from '../data/index.js?v=46a065a8b77b';
import {
  renderSpeakersSection,
  renderSpeakerModal,
  renderProfessionsSection,
  renderProfessionModal,
  renderSectorModal,
  renderSectorPreviewInner,
  renderStudentsSection,
  renderStudentModal,
  renderTestsSection,
  renderQuizQuestionModal,
  renderQuizExplanationPreview,
  renderQuizResultsModal,
  renderLiveSection,
  renderEnhancedLiveModal,
  renderCommentsSection,
  renderCommentModal,
  renderReportsSection,
  renderShareRanking,
  renderSettingsSection,
  renderNotificationsModal,
  triggerDownload,
  buildInterviewsCsv,
} from './adminSections.js?v=46a065a8b77b';

const MONTHS_TR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

/** Yeni eklenenleri en üstte, mevcutları yayın tarihine göre (yeniden eskiye) sıralar. */
function orderedInterviews(list) {
  return [...list].sort((a, b) => {
    if (a._addedOrder || b._addedOrder) return (b._addedOrder || 0) - (a._addedOrder || 0);
    return String(b.publishedAt).localeCompare(String(a.publishedAt));
  });
}

/**
 * Tüm KPI metriklerini doğrudan gerçek veri koleksiyonlarından hesaplar.
 * hasRealData === false iken örnek veriler kesinlikle sayılmaz.
 */
function computeMetrics(data) {
  const students = Number(data.admin?.kpis?.students) || 0;
  const realInterviews = data.adminViews.interviews;
  const completedTests = Number(data.admin?.kpis?.completedTests) || 0;
  const videos = realInterviews.length;
  const publishedCount = realInterviews.filter((i) => i.status === 'published').length;
  const reviewCount = videos - publishedCount;
  const views = realInterviews
    .filter((i) => i.status === 'published')
    .reduce((sum, i) => sum + (Number(i.views) || 0), 0);

  return { students, videos, publishedCount, reviewCount, views, completedTests };
}

/** Son 6 ayın yalnızca gerçek röportaj izlenme ve test çözme dağılımını üretir. */
function computeMonthlyChart(data) {
  const todayIso = localIsoDate();
  const anchor = new Date(`${todayIso.slice(0, 7)}-01T00:00:00`);
  const buckets = [];
  for (let offset = -5; offset <= 0; offset += 1) {
    const d = new Date(anchor.getFullYear(), anchor.getMonth() + offset, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    buckets.push({ ym, label: MONTHS_TR[d.getMonth()], views: 0, tests: 0 });
  }

  const monthlyViews = data.admin?.monthlyViews ?? {};
  const monthlyTests = data.admin?.monthlyTests ?? {};
  for (const bucket of buckets) {
    bucket.views = Number(monthlyViews[bucket.ym]) || 0;
    bucket.tests = Number(monthlyTests[bucket.ym]) || 0;
  }

  return {
    months: buckets.map((b) => b.label),
    series: [
      { key: 'views', label: 'Video İzlenme', colorToken: '--brand-blue', values: buckets.map((b) => b.views) },
      { key: 'tests', label: 'Test Çözme', colorToken: '--brand-coral', values: buckets.map((b) => b.tests) },
    ],
  };
}

/** Sektörlerin gerçek izlenme veya gerçek röportaj sayısı paylarını hesaplar. */
function computeSectorShare(data) {
  const realInterviews = data.adminViews.interviews;
  if (!realInterviews.length) return [];

  const published = realInterviews.filter((i) => i.status === 'published');
  const totalViews = published.reduce((s, i) => s + (Number(i.views) || 0), 0);
  const useViews = totalViews > 0;
  const source = useViews ? published : realInterviews;
  const denom = useViews ? totalViews : Math.max(1, realInterviews.length);

  return data.sectors
    .map((sector) => {
      const items = source.filter((i) => i.sector?.id === sector.id);
      const raw = useViews ? items.reduce((s, i) => s + (Number(i.views) || 0), 0) : items.length;
      const percent = denom > 0 && items.length > 0 ? Math.round((raw / denom) * 100) : 0;
      return { label: sector.name, percent, colorToken: sector.colorToken, raw };
    })
    .sort((a, b) => b.raw - a.raw)
    .slice(0, 5);
}

function renderKpiRow(data) {
  const m = computeMetrics(data);

  return `
    <section class="kpi-grid" aria-label="Özet göstergeler">
      <article class="card kpi-card">
        <div class="kpi-card__top">
          <span class="kpi-card__label">Toplam Kayıtlı Kullanıcı</span>
          <span class="kpi-card__icon kpi-card__icon--primary">${icon('users', { size: 22 })}</span>
        </div>
        <div class="kpi-card__bottom">
          <div>
            <strong class="kpi-card__value" data-kpi-students>${formatCount(m.students)}</strong>
            <p class="kpi-card__delta" data-kpi-students-sub><span>${m.students > 0 ? 'Kayıtlı kullanıcı' : 'Henüz kullanıcı kaydı yok'}</span></p>
          </div>
        </div>
      </article>

      <article class="card kpi-card">
        <div class="kpi-card__top">
          <span class="kpi-card__label">Toplam Röportaj Videosu</span>
          <span class="kpi-card__icon kpi-card__icon--accent">${icon('video', { size: 22 })}</span>
        </div>
        <div class="kpi-card__bottom">
          <div>
            <strong class="kpi-card__value" data-kpi-videos>${formatCount(m.videos)}</strong>
            <p class="kpi-card__delta" data-kpi-videos-sub>
              <span>${m.publishedCount} yayında • ${m.reviewCount} incelemede</span>
            </p>
          </div>
        </div>
      </article>

      <article class="card kpi-card">
        <div class="kpi-card__top">
          <span class="kpi-card__label">Toplam Video İzlenme</span>
          <span class="kpi-card__icon kpi-card__icon--primary">${icon('play-circle', { size: 22 })}</span>
        </div>
        <div class="kpi-card__bottom">
          <div>
            <strong class="kpi-card__value" data-kpi-views>${formatCount(m.views)}</strong>
            <p class="kpi-card__delta" data-kpi-views-sub><span>${m.views > 0 ? 'Yayındaki röportaj toplamı' : 'Henüz izlenme verisi yok'}</span></p>
          </div>
        </div>
      </article>

      <article class="card kpi-card">
        <div class="kpi-card__top">
          <span class="kpi-card__label">Tamamlanan Kariyer Testleri</span>
          <span class="kpi-card__icon kpi-card__icon--success">${icon('edit', { size: 20 })}</span>
        </div>
        <div class="kpi-card__bottom">
          <div>
            <strong class="kpi-card__value" data-kpi-tests>${formatCount(m.completedTests)}</strong>
            <p class="kpi-card__delta" data-kpi-tests-sub><span>${m.completedTests > 0 ? 'Tamamlanan gerçek test' : 'Henüz tamamlanan test yok'}</span></p>
          </div>
        </div>
      </article>
    </section>`;
}

function buildTableColumns() {
  return [
    {
      key: 'title',
      label: 'Röportaj Başlığı',
      render: (r) => `<strong class="admin-table__title">${esc(r.title)}</strong>`,
    },
    {
      key: 'speaker',
      label: 'Konuşmacı / Meslek',
      render: (r) => `<span class="admin-table__speaker">${esc(r.speaker?.name ?? '')}</span>`,
    },
    {
      key: 'sector',
      label: 'Kategori',
      render: (r) => esc(r.sector?.name ?? ''),
    },
    {
      key: 'publishedAt',
      label: 'Tarih',
      render: (r) => `<span class="admin-table__date">${formatDate(r.publishedAt)}</span>`,
    },
    {
      key: 'views',
      label: 'İzlenme',
      render: (r) => `<span class="admin-table__views">${r.status === 'published' && r.views > 0 ? formatViews(r.views) : '—'}</span>`,
    },
    {
      key: 'status',
      label: 'Durum',
      render: (r) => (r.status === 'published' ? Badge('Yayında', 'success') : Badge('İncelemede', 'warning')),
    },
    {
      key: 'actions',
      label: 'İşlemler',
      render: (r) =>
        r.status === 'published'
          ? `<div class="admin-table__actions">
               <button class="btn btn--outline btn--xs" type="button" data-edit-id="${esc(r.id)}">Düzenle</button>
               <button class="btn btn--outline btn--xs" type="button" data-analyze-id="${esc(r.id)}">Analiz</button>
               ${ShareInterview(r, { compact: true })}
             </div>`
          : `<div class="admin-table__actions">
               <button class="btn btn--outline btn--xs btn--approve" type="button" data-approve-id="${esc(r.id)}">Onayla</button>
               <button class="btn btn--outline btn--xs" type="button" data-edit-id="${esc(r.id)}">Düzenle</button>
             </div>`,
    },
  ];
}

function renderInterviewsTable(rows, queryText = '', limit = 0) {
  const q = normalize(queryText).trim();
  let filtered = orderedInterviews(rows);
  if (q) {
    filtered = filtered.filter((r) =>
      normalize([r.title, r.speaker?.name, r.profession?.name, r.sector?.name].join(' ')).includes(q),
    );
  }
  const visible = limit > 0 && !q ? filtered.slice(0, limit) : filtered;
  if (!visible.length) {
    const emptyMsg = q ? 'Aramana uygun röportaj kaydı bulunamadı.' : 'Henüz gerçek röportaj kaydı eklenmedi.';
    return `<p class="admin-empty">${esc(emptyMsg)}</p>`;
  }
  return DataTable({
    columns: buildTableColumns(),
    rows: visible,
    caption: 'Son Eklenen ve Onay Bekleyen Röportajlar',
  });
}

function renderLiveStreamsList(liveStreams = []) {
  if (!liveStreams.length) {
    return `<li class="admin-empty">Planlanmış canlı yayın bulunmuyor.</li>`;
  }
  return liveStreams
    .map((ls) => {
      const tone = ls.status === 'live' ? 'accent' : ls.status === 'scheduled' ? 'primary' : 'success';
      const iconName = ls.status === 'live' ? 'radio' : ls.status === 'scheduled' ? 'calendar' : 'check-square';
      const statusLabel =
        ls.status === 'live'
          ? `Canlı Yayında • ${formatCount(ls.viewers)} izleyici`
          : ls.status === 'scheduled'
            ? `${formatDate(ls.startsAt)} • Planlandı`
            : `${formatDate(ls.startsAt)} • Tamamlandı (${formatCount(ls.viewers)} izlenme)`;
      const who = ls.speaker?.name ? ` • ${ls.speaker.name}` : '';
      return `
        <li class="event-item">
          <span class="event-item__icon event-item__icon--${tone}">${icon(iconName, { size: 18 })}</span>
          <div class="event-item__body">
            <strong>${esc(ls.title)}</strong>
            <span>${esc(statusLabel + who)}</span>
          </div>
        </li>`;
    })
    .join('');
}

function renderYouTubePreviewBox(rawUrl, forceError = false) {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed) {
    return forceError
      ? `<p class="admin-form__error" role="alert">Lütfen bir YouTube video bağlantısı girin.</p>`
      : `<p class="admin-form__hint">Desteklenen biçimler: youtube.com/watch?v=..., youtu.be/..., youtube.com/shorts/...</p>`;
  }
  const ytId = extractYouTubeId(trimmed);
  if (!ytId) {
    return `<p class="admin-form__error" role="alert">Geçerli bir YouTube bağlantısı girin (örn. https://www.youtube.com/watch?v=... veya https://youtu.be/...).</p>`;
  }
  return `
    <div class="admin-yt-preview">
      <div class="admin-yt-preview__meta">
        ${Badge('Bağlantı Biçimi Tanındı', 'success')}
        <span>Video ID: <code>${esc(ytId)}</code></span>
      </div>
    </div>`;
}

function renderCoverPreview(custom, videoUrl) {
  const automatic = getYouTubeThumbnail(extractYouTubeId(videoUrl));
  const src = custom || automatic;
  return src
    ? `<div class="admin-cover-preview">
         <img src="${esc(src)}" alt="Kapak önizlemesi">
         <span>${custom ? 'Özel kapak' : 'Otomatik YouTube kapağı'}</span>
       </div>`
    : '<p class="admin-form__hint">YouTube bağlantısını girin veya bir fotoğraf seçin.</p>';
}

function renderInterviewFormModal(sectors, editing = null) {
  const isEdit = Boolean(editing);
  const selectedSector = editing?.sector?.id ?? sectors[0]?.id ?? '';
  const selectedStatus = editing?.status ?? 'review';
  const currentUrl = editing?.videoUrl ?? '';
  const customCover = editing?.customThumbnail || (editing?.thumbnail?.startsWith('data:image/') ? editing.thumbnail : '') || '';

  return `
    <div class="modal-dialog card" role="dialog" aria-modal="true" aria-labelledby="admin-modal-title">
      <div class="modal-dialog__head">
        <h2 id="admin-modal-title">${isEdit ? 'Röportaj Kaydını Düzenle' : 'Yeni Röportaj Ekle'}</h2>
        <button class="icon-btn" type="button" aria-label="Pencereyi kapat" data-modal-close>${icon('x', { size: 20 })}</button>
      </div>
      <form class="admin-form" data-interview-form data-editing-id="${esc(editing?.id ?? '')}" novalidate>
        <div class="admin-form__field">
          <label for="f-video-url">YouTube Video Bağlantısı (URL) *</label>
          <input id="f-video-url" name="videoUrl" type="text" inputmode="url" required
            placeholder="https://www.youtube.com/watch?v=... veya https://youtu.be/..."
            value="${esc(currentUrl)}" autocomplete="off" data-yt-url-input>
          <div data-yt-preview>${renderYouTubePreviewBox(currentUrl)}</div>
        </div>
        <div class="admin-form__field">
          <label for="f-cover">Kapak Fotoğrafı (isteğe bağlı)</label>
          <input id="f-cover" type="file" accept="image/jpeg,image/png,image/webp" data-cover-file>
          <input type="hidden" name="customThumbnail" value="${esc(customCover)}" data-cover-value>
          <p class="admin-form__hint">JPG, PNG veya WebP seçin. 16:9 önerilir. En fazla 12 MB.</p>
          <div data-cover-preview>${renderCoverPreview(customCover, currentUrl)}</div>
          <button class="btn btn--outline btn--sm admin-cover-reset" type="button" data-cover-reset ${customCover ? '' : 'hidden'}>YouTube kapağına dön</button>
          <p class="admin-form__error" role="alert" data-cover-error hidden></p>
        </div>
        <div class="admin-form__field">
          <label for="f-title">Röportaj Başlığı *</label>
          <input id="f-title" name="title" type="text" required placeholder="Örn: Veri Bilimi ve Yapay Zeka" value="${esc(editing?.title ?? '')}">
        </div>
        <div class="admin-form__row">
          <div class="admin-form__field">
            <label for="f-speaker">Konuşmacı Adı *</label>
            <input id="f-speaker" name="speakerName" type="text" required placeholder="Örn: Prof. Dr. Deniz Aydın" value="${esc(editing?.speaker?.name ?? '')}">
          </div>
          <div class="admin-form__field">
            <label for="f-profession">Meslek / Rol *</label>
            <input id="f-profession" name="professionName" type="text" required placeholder="Örn: Veri Bilimci" value="${esc(editing?.profession?.name ?? '')}">
          </div>
        </div>
        <div class="admin-form__row admin-form__row--3">
          <div class="admin-form__field">
            <label for="f-sector">Kategori (Sektör)</label>
            <select id="f-sector" name="sectorId">
              ${sectors.map((s) => `<option value="${esc(s.id)}"${s.id === selectedSector ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}
            </select>
          </div>
          <div class="admin-form__field">
            <label for="f-duration">Süre (dk)</label>
            <input id="f-duration" name="durationMin" type="number" min="1" max="180" required value="${editing?.durationMin ?? 20}">
          </div>
          <div class="admin-form__field">
            <label for="f-status">Durum</label>
            <select id="f-status" name="status">
              <option value="review"${selectedStatus === 'review' ? ' selected' : ''}>İncelemede</option>
              <option value="published"${selectedStatus === 'published' ? ' selected' : ''}>Yayında</option>
            </select>
          </div>
        </div>
        <p class="admin-form__hint">İlk gerçek röportaj yayımlandığında örnek röportajlar ana ekrandan kaldırılır. İncelemedeki kayıtlar yalnızca panelde görünür.</p>
        <div class="admin-form__field">
          <label for="f-desc">Kısa Açıklama</label>
          <textarea id="f-desc" name="description" rows="2" placeholder="Röportajda öne çıkan konular...">${esc(editing?.description ?? '')}</textarea>
        </div>
        <div class="modal-dialog__foot">
          <button class="btn btn--outline" type="button" data-modal-close>İptal</button>
          <button class="btn btn--accent" type="submit">${isEdit ? 'Değişiklikleri Kaydet' : 'Röportajı Ekle'}</button>
        </div>
      </form>
    </div>`;
}

function renderAnalyticsModal(item, shareCount = 0) {
  return `
    <div class="modal-dialog card" role="dialog" aria-modal="true" aria-labelledby="admin-modal-title">
      <div class="modal-dialog__head">
        <h2 id="admin-modal-title">Röportaj Kayıt Özeti</h2>
        <button class="icon-btn" type="button" aria-label="Pencereyi kapat" data-modal-close>${icon('x', { size: 20 })}</button>
      </div>
      <div class="analytics-body">
        <p class="analytics-body__sub">${esc(item.sector?.name ?? '')} • ${esc(item.speaker?.name ?? '')}</p>
        <h3 class="analytics-body__title">${esc(item.title)}</h3>
        <div class="analytics-metrics">
          <div class="analytics-metric"><span>İzlenme</span><strong>${formatCount(item.views)}</strong></div>
          <div class="analytics-metric"><span>Paylaşım</span><strong>${formatCount(shareCount)}</strong></div>
          <div class="analytics-metric"><span>Video Süresi</span><strong>${formatDuration(item.durationMin)}</strong></div>
          <div class="analytics-metric"><span>Yayın Tarihi</span><strong>${formatDate(item.publishedAt)}</strong></div>
        </div>
      </div>
      <div class="modal-dialog__foot">
        <button class="btn btn--outline" type="button" data-modal-close>Kapat</button>
        ${item.videoUrl
          ? `<a class="btn btn--outline" href="${esc(item.videoUrl)}" target="_blank" rel="noopener noreferrer">${icon('external-link', { size: 16 })}YouTube'da Aç</a>`
          : ''}
        ${item.status === 'published'
          ? `<a class="btn btn--primary" href="#/roportaj/${esc(item.slug)}">Röportaj Sayfasını Aç</a>`
          : ''}
      </div>
    </div>`;
}

function renderOverviewSection(data, { queryText = '', showAllRows = false } = {}) {
  const adminInterviews = data.adminViews.interviews;
  const adminLiveStreams = data.adminViews.liveStreams;
  const limit = showAllRows ? 0 : 5;

  return `
    <div class="admin-dashboard">
      ${renderKpiRow(data)}
      ${renderShareRanking(data, 5)}

      <p class="admin-form__hint">${databaseStatus().initialized ? 'İstatistikler ortak veritabanından yüklenir. Yeni veriler için sayfayı yenileyin.' : 'İstatistikler bu tarayıcıda tutulur.'} Aylık grafik, sayaçlar eklendikten sonra gerçekleşen etkinlikleri gösterir.</p>
      <div class="admin-charts" data-admin-charts>
        ${ChartCard({ title: 'Aylık İzlenme ve Kariyer Testi Etkileşimi', kind: 'line', chartData: computeMonthlyChart(data) })}
        ${ChartCard({ title: 'En Çok İlgi Gören Sektörler', kind: 'donut', segments: computeSectorShare(data) })}
      </div>

      <div class="admin-bottom">
        <section class="card admin-table-card" aria-labelledby="recent-table-title">
          <div class="card__body">
            <div class="admin-card-head">
              <h2 id="recent-table-title" class="card__title">Son Eklenen & Onay Bekleyen Röportajlar</h2>
              <div class="admin-card-head__actions">
                <button class="btn btn--accent btn--sm admin-mobile-add" type="button" data-action="new-interview">
                  ${icon('plus', { size: 16 })}Yeni Röportaj Ekle
                </button>
                <button class="link-btn" type="button" data-toggle-all-rows ${queryText.trim() ? 'hidden' : ''}>
                  ${showAllRows ? 'Son Eklenenleri Göster' : `Tümünü Göster (${adminInterviews.length})`}
                </button>
              </div>
            </div>
            <div data-admin-table-wrap>${renderInterviewsTable(adminInterviews, queryText, limit)}</div>
          </div>
        </section>

        <section class="card admin-events-card" aria-labelledby="events-card-title">
          <div class="card__body">
            <div class="admin-card-head">
              <h2 id="events-card-title" class="card__title">Canlı Yayın Akışı & Etkinlikler</h2>
              <a class="link-btn" href="#/admin/live">Planlayıcı${icon('arrow-right', { size: 14 })}</a>
            </div>
            <ul class="event-list" data-admin-events>${renderLiveStreamsList(adminLiveStreams)}</ul>
          </div>
        </section>
      </div>
    </div>`;
}

function renderPlacementPanel(data, notice = '') {
  const published = orderedInterviews(data.views.interviews.filter((item) => item.status === 'published'));
  return `
    <section class="card admin-table-card" aria-labelledby="placement-title">
      <div class="card__body">
        <h2 id="placement-title" class="card__title">Ana Ekran Seçimi</h2>
        <p class="admin-form__hint">Yayındaki videoların ana ekranda nerede görüneceğini seçin. Ana vitrinde aynı anda tek video bulunur.</p>
        ${!data.hasRealData ? '<p class="admin-form__hint">Şu anda örnek içerikler gösteriliyor. Bu seçimler bu tarayıcıda saklanır.</p>' : ''}
        <p role="status" aria-live="polite" class="admin-form__hint">${esc(notice)}</p>
        ${published.length ? published.map((item, index) => {
          const current = item.hero ? 'hero' : item.featured ? 'featured' : 'normal';
          return `<form class="placement-row" data-placement-form data-interview-id="${esc(item.id)}">
            <strong>${esc(item.title)}</strong>
            <div class="admin-form__field">
              <label for="placement-${index}">Ana ekrandaki yeri</label>
              <select id="placement-${index}" name="placement">
                ${[['normal', 'Normal liste'], ['featured', 'Öne çıkanlar'], ['hero', 'Ana vitrin']].map(([value, label]) =>
                  `<option value="${value}"${current === value ? ' selected' : ''}>${label}</option>`).join('')}
              </select>
            </div>
            <div class="placement-row__actions">
              ${ShareInterview(item, { compact: true })}
              <button class="btn btn--primary btn--sm" type="submit">Kaydet</button>
            </div>
          </form>`;
        }).join('') : '<p class="admin-empty">Seçim yapmak için önce bir röportajı yayınlayın.</p>'}
      </div>
    </section>`;
}

function renderInterviewsSection(data, queryText = '', placementNotice = '') {
  const adminInterviews = data.adminViews.interviews;
  return `
    <div class="admin-dashboard">
      ${renderPlacementPanel(data, placementNotice)}
      <section class="card admin-table-card">
        <div class="card__body">
          <div class="admin-card-head">
            <h2 class="card__title" data-admin-interviews-heading>Röportaj Yönetimi (${adminInterviews.length})</h2>
            ${Button({ label: 'Yeni Röportaj Ekle', variant: 'accent', size: 'sm', iconName: 'plus', attrs: 'data-action="new-interview"' })}
          </div>
          <div data-admin-table-wrap>${renderInterviewsTable(adminInterviews, queryText)}</div>
        </div>
      </section>
    </div>`;
}

function renderActiveAdminSection(section, data, uiState = {}) {
  const { queryText = '', showAllRows = false, commentFilter = 'all', settingsSaved = false } = uiState;

  switch (section) {
    case 'overview':
      return renderOverviewSection(data, { queryText, showAllRows });
    case 'interviews':
      return renderInterviewsSection(data, queryText, uiState.placementNotice);
    case 'speakers':
      return renderSpeakersSection(data, queryText);
    case 'professions':
      return renderProfessionsSection(data, queryText);
    case 'students':
      return renderStudentsSection(data, queryText);
    case 'tests':
      return renderTestsSection(data);
    case 'live':
      return renderLiveSection(data, queryText);
    case 'comments':
      return renderCommentsSection(data, queryText, commentFilter);
    case 'reports':
      return renderReportsSection(data, { renderKpiRow, computeMonthlyChart, computeSectorShare });
    case 'settings':
      return renderSettingsSection(data, settingsSaved);
    default:
      return StubPanel({
        eyebrow: 'Yönetici Paneli',
        title: ADMIN_NAV.find((i) => i.key === section)?.label ?? 'Bölüm',
        description: 'Aradığınız yönetim bölümü bulunamadı.',
        extra: `<p style="margin-top:1.25rem">${Button({ label: 'Genel Bakışa Dön', variant: 'primary', href: '#/admin' })}</p>`,
      });
  }
}

export default {
  title: 'Yönetici Paneli',
  layout: 'admin',
  adminTitle: ({ params }) =>
    params.section && params.section !== 'overview'
      ? ADMIN_NAV.find((i) => i.key === params.section)?.label ?? 'Yönetici Paneli'
      : 'Genel Bakış & Yönetim Kontrolü',
  crumbs: ({ params }) => [ADMIN_NAV.find((i) => i.key === (params.section || 'overview'))?.label ?? 'Genel Bakış'],

  render({ data, params }) {
    const section = params.section || 'overview';
    return `
      <div data-admin-section-root>
        ${renderActiveAdminSection(section, data, { showAllRows: section === 'interviews' })}
      </div>
      <div class="modal-backdrop" hidden data-admin-modal></div>`;
  },

  mount(root, { data, params }) {
    const section = params.section || 'overview';
    const adminShell = root.querySelector('[data-admin-shell]');
    const sectionRoot = root.querySelector('[data-admin-section-root]');
    const modal = root.querySelector('[data-admin-modal]');
    const searchInput = root.querySelector('#admin-search');

    const uiState = {
      queryText: '',
      showAllRows: section === 'interviews',
      commentFilter: 'all',
      settingsSaved: false,
      placementNotice: '',
    };
    let lastTrigger = null;

    function syncShellChrome() {
      const sidebarBadge = root.querySelector('[data-sidebar-interview-count]');
      if (sidebarBadge) sidebarBadge.textContent = String(data.adminViews.interviews.length);

      const notifDot = root.querySelector('[data-notification-dot]');
      if (notifDot) {
        const pendingVideos = data.adminViews.interviews.filter((i) => i.status === 'review').length;
        const pendingComments = (data.adminViews.comments || []).filter((c) => c.status === 'review').length;
        const activeLives = data.adminViews.liveStreams.filter((l) => l.status !== 'ended').length;
        notifDot.hidden = !(pendingVideos > 0 || pendingComments > 0 || activeLives > 0);
      }

      const user = data.admin?.user;
      if (user) {
        const sbName = root.querySelector('#admin-sidebar .sidebar__who strong');
        const sbRole = root.querySelector('#admin-sidebar .sidebar__who span');
        const sbAvatar = root.querySelector('#admin-sidebar .sidebar__avatar');
        const tbAvatar = root.querySelector('[data-topbar-avatar]');
        if (sbName) sbName.textContent = user.name;
        if (sbRole) sbRole.textContent = user.role;
        if (sbAvatar) sbAvatar.textContent = user.initials;
        if (tbAvatar) tbAvatar.textContent = user.initials;
      }
    }

    function refreshViews() {
      if (sectionRoot) {
        sectionRoot.innerHTML = renderActiveAdminSection(section, data, uiState);
      }
      syncShellChrome();
    }

    function openModal(html, trigger = null) {
      if (!modal) return;
      lastTrigger = trigger;
      modal.innerHTML = html;
      modal.hidden = false;
      document.body.style.overflow = 'hidden';
      modal.querySelector('input, select, textarea, button')?.focus();
    }

    function closeModal() {
      if (!modal || modal.hidden) return;
      modal.hidden = true;
      modal.innerHTML = '';
      document.body.style.overflow = '';
      lastTrigger?.focus?.();
      lastTrigger = null;
    }

    function saveInterviewForm(form) {
      const errorEl = form.querySelector('[data-cover-error]');
      if (form.dataset.coverBusy === 'true') return;
      const fd = new FormData(form);
      const rawVideoUrl = String(fd.get('videoUrl') ?? '').trim();
      const ytId = extractYouTubeId(rawVideoUrl);
      const urlInput = form.querySelector('[data-yt-url-input]');
      const previewEl = form.querySelector('[data-yt-preview]');

      if (!ytId) {
        if (previewEl) previewEl.innerHTML = renderYouTubePreviewBox(rawVideoUrl, true);
        urlInput?.focus();
        return;
      }

      const title = String(fd.get('title') ?? '').trim();
      const speakerName = String(fd.get('speakerName') ?? '').trim();
      const professionName = String(fd.get('professionName') ?? '').trim();
      if (!title || !speakerName || !professionName) {
        form.reportValidity?.();
        return;
      }

      const sectorId = String(fd.get('sectorId') ?? data.sectors[0].id);
      const durationMin = Math.max(1, Number(fd.get('durationMin')) || 20);
      const status = fd.get('status') === 'published' ? 'published' : 'review';
      const description =
        String(fd.get('description') ?? '').trim() ||
        `${professionName} alanında ${speakerName} ile kariyer yolculuğu ve deneyim paylaşımı.`;

      const editingId = form.dataset.editingId;
      const thumbnail = String(fd.get('customThumbnail') || '') || null;
      const values = { title, speakerName, professionName, sectorId, durationMin, status, description, videoUrl: rawVideoUrl, thumbnail };
      const saved = editingId ? updateInterview(editingId, values) : addInterview(values);
      if (!saved) {
        if (errorEl) {
          errorEl.hidden = false;
          errorEl.textContent = 'Kayıt tarayıcıya yazılamadı. Daha küçük bir kapak seçip yeniden deneyin.';
        }
        return;
      }

      closeModal();
      refreshViews();
    }

    const onKeyDown = (e) => {
      if (!modal || modal.hidden) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeModal();
        return;
      }
      if (e.key === 'Tab') {
        const focusables = [
          ...modal.querySelectorAll(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        ];
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);

    adminShell.addEventListener('change', (e) => {
      const select = e.target.closest('[data-quiz-preview-sector]');
      if (select) {
        const preview = sectionRoot?.querySelector('[data-quiz-preview-content]');
        if (preview) preview.innerHTML = renderQuizExplanationPreview(data, select.value);
      }
    });

    adminShell.addEventListener('click', (e) => {
      const initialize = e.target.closest('[data-db-initialize]');
      if (initialize) {
        initialize.disabled = true;
        initialize.textContent = 'Aktarılıyor…';
        void initializeDatabase().then((ok) => {
          if (ok) refreshViews();
          else { initialize.disabled = false; initialize.textContent = 'Yerel kayıtları Supabase’e aktar'; }
        });
        return;
      }
      const share = e.target.closest('[data-share-interview]');
      if (share) {
        void shareInterviewFromButton(share);
        return;
      }
      const resetCover = e.target.closest('[data-cover-reset]');
      if (resetCover) {
        const form = resetCover.closest('[data-interview-form]');
        form.querySelector('[data-cover-value]').value = '';
        form.querySelector('[data-cover-file]').value = '';
        form.querySelector('[data-cover-preview]').innerHTML = renderCoverPreview('', form.querySelector('[data-yt-url-input]').value);
        const error = form.querySelector('[data-cover-error]');
        error.hidden = true;
        resetCover.hidden = true;
        return;
      }
      const actionEl = e.target.closest('[data-action]');
      if (actionEl) {
        const act = actionEl.dataset.action;
        if (act === 'new-interview') {
          openModal(renderInterviewFormModal(data.sectors), actionEl);
          return;
        }
        if (act === 'new-live') {
          openModal(renderEnhancedLiveModal(), actionEl);
          return;
        }
        if (act === 'new-speaker') {
          openModal(renderSpeakerModal(), actionEl);
          return;
        }
        if (act === 'new-sector') {
          openModal(renderSectorModal(), actionEl);
          return;
        }
        if (act === 'new-profession') {
          openModal(renderProfessionModal(data.sectors), actionEl);
          return;
        }
        if (act === 'new-student') {
          openModal(renderStudentModal(data.sectors), actionEl);
          return;
        }
        if (act === 'new-comment') {
          openModal(renderCommentModal(data.adminViews.interviews), actionEl);
          return;
        }
        if (act === 'edit-quiz-results') {
          openModal(renderQuizResultsModal(data.sectors, data.quiz.results), actionEl);
          return;
        }
        if (act === 'notifications') {
          openModal(renderNotificationsModal(data), actionEl);
          return;
        }
        if (act === 'export-csv') {
          triggerDownload(`gelecegim-nerede-rapor-${localIsoDate()}.csv`, buildInterviewsCsv(data), 'text/csv;charset=utf-8');
          return;
        }
        if (act === 'export-json') {
          const json = JSON.stringify(exportRealStoreSnapshot(), null, 2);
          triggerDownload(`gelecegim-nerede-yedek-${localIsoDate()}.json`, json, 'application/json;charset=utf-8');
          return;
        }
      }

      if (e.target.closest('[data-toggle-all-rows]')) {
        uiState.showAllRows = !uiState.showAllRows;
        refreshViews();
        return;
      }

      const editBtn = e.target.closest('[data-edit-id]');
      if (editBtn) {
        const item = data.adminViews.interviews.find((i) => i.id === editBtn.dataset.editId);
        if (item) openModal(renderInterviewFormModal(data.sectors, item), editBtn);
        return;
      }

      const approveBtn = e.target.closest('[data-approve-id]');
      if (approveBtn) {
        approveInterview(approveBtn.dataset.approveId);
        refreshViews();
        return;
      }

      const analyzeBtn = e.target.closest('[data-analyze-id]');
      if (analyzeBtn) {
        const item = data.adminViews.interviews.find((i) => i.id === analyzeBtn.dataset.analyzeId);
        if (item) openModal(renderAnalyticsModal(item, data.admin.shareCounts?.[item.id] || 0), analyzeBtn);
        return;
      }

      const editSpeakerBtn = e.target.closest('[data-edit-speaker]');
      if (editSpeakerBtn) {
        const sp = (data.adminViews.speakers || []).find((s) => s.id === editSpeakerBtn.dataset.editSpeaker);
        if (sp) openModal(renderSpeakerModal(sp), editSpeakerBtn);
        return;
      }

      const editSectorBtn = e.target.closest('[data-edit-sector]');
      if (editSectorBtn) {
        const sc = data.sectors.find((s) => s.id === editSectorBtn.dataset.editSector);
        if (sc) openModal(renderSectorModal(sc, data.quiz.results?.[sc.id] ?? ''), editSectorBtn);
        return;
      }

      const addProfToSectorBtn = e.target.closest('[data-add-prof-to-sector]');
      if (addProfToSectorBtn) {
        openModal(renderProfessionModal(data.sectors, null, addProfToSectorBtn.dataset.addProfToSector), addProfToSectorBtn);
        return;
      }

      const editProfBtn = e.target.closest('[data-edit-profession]');
      if (editProfBtn) {
        const pr = (data.adminViews.professions || []).find((p) => p.id === editProfBtn.dataset.editProfession);
        if (pr) openModal(renderProfessionModal(data.sectors, pr), editProfBtn);
        return;
      }

      const editStudentBtn = e.target.closest('[data-edit-student]');
      if (editStudentBtn) {
        const st = (data.adminViews.students || []).find((s) => s.id === editStudentBtn.dataset.editStudent);
        if (st) openModal(renderStudentModal(data.sectors, st), editStudentBtn);
        return;
      }

      const removeStudentBtn = e.target.closest('[data-remove-student]');
      if (removeStudentBtn) {
        removeStudent(removeStudentBtn.dataset.removeStudent);
        refreshViews();
        return;
      }

      const editQuizQBtn = e.target.closest('[data-edit-quiz-q]');
      if (editQuizQBtn) {
        const qIdx = data.quiz.questions.findIndex((q) => q.id === editQuizQBtn.dataset.editQuizQ);
        if (qIdx >= 0) openModal(renderQuizQuestionModal(data.quiz.questions[qIdx], qIdx), editQuizQBtn);
        return;
      }

      const liveStatusBtn = e.target.closest('[data-live-status]');
      if (liveStatusBtn) {
        updateLiveStream(liveStatusBtn.dataset.liveStatus, { status: liveStatusBtn.dataset.nextStatus });
        refreshViews();
        return;
      }

      const editLiveBtn = e.target.closest('[data-edit-live]');
      if (editLiveBtn) {
        const ls = data.adminViews.liveStreams.find((l) => l.id === editLiveBtn.dataset.editLive);
        if (ls) openModal(renderEnhancedLiveModal(ls), editLiveBtn);
        return;
      }

      const removeLiveBtn = e.target.closest('[data-remove-live]');
      if (removeLiveBtn) {
        removeLiveStream(removeLiveBtn.dataset.removeLive);
        refreshViews();
        return;
      }

      const commentChip = section === 'comments' ? e.target.closest('[data-chip]') : null;
      if (commentChip) {
        uiState.commentFilter = commentChip.dataset.chip;
        refreshViews();
        return;
      }

      const commentStatusBtn = e.target.closest('[data-comment-status]');
      if (commentStatusBtn) {
        setCommentStatus(commentStatusBtn.dataset.commentStatus, commentStatusBtn.dataset.nextStatus);
        refreshViews();
        return;
      }

      const removeCommentBtn = e.target.closest('[data-remove-comment]');
      if (removeCommentBtn) {
        removeComment(removeCommentBtn.dataset.removeComment);
        refreshViews();
        return;
      }

      if (e.target.closest('[data-modal-close]') || e.target === modal) {
        closeModal();
      }
    });

    modal?.addEventListener('change', async (e) => {
      const fileInput = e.target.closest('[data-cover-file]');
      if (!fileInput) return;
      const form = fileInput.closest('[data-interview-form]');
      const file = fileInput.files?.[0];
      if (!form || !file) return;
      const error = form.querySelector('[data-cover-error]');
      const submit = form.querySelector('[type="submit"]');
      const reset = form.querySelector('[data-cover-reset]');
      error.hidden = true;
      form.dataset.coverBusy = 'true';
      fileInput.disabled = true;
      submit.disabled = true;
      reset.disabled = true;
      try {
        const image = await prepareCoverImage(file);
        if (!form.isConnected) return;
        form.querySelector('[data-cover-value]').value = image;
        form.querySelector('[data-cover-preview]').innerHTML = renderCoverPreview(image, '');
        reset.hidden = false;
      } catch (cause) {
        error.textContent = cause.message || 'Fotoğraf hazırlanamadı.';
        error.hidden = false;
        fileInput.value = '';
      } finally {
        form.dataset.coverBusy = 'false';
        fileInput.disabled = false;
        submit.disabled = false;
        reset.disabled = false;
      }
    });

    modal?.addEventListener('input', (e) => {
      const sectorStyleInput = e.target.closest('[data-sector-color], [data-sector-icon]');
      if (sectorStyleInput) {
        const form = sectorStyleInput.closest('[data-sector-form]');
        const preview = form?.querySelector('[data-sector-preview]');
        const color = form?.querySelector('[data-sector-color]')?.value || '--brand-blue';
        const iconName = form?.querySelector('[data-sector-icon]')?.value || 'briefcase';
        if (preview) {
          preview.style.setProperty('--sector-accent', `var(${color})`);
          preview.innerHTML = renderSectorPreviewInner(color, iconName);
        }
        return;
      }
      const ytInput = e.target.closest('[data-yt-url-input]');
      if (!ytInput) return;
      const previewEl = modal.querySelector('[data-yt-preview]');
      if (previewEl) previewEl.innerHTML = renderYouTubePreviewBox(ytInput.value);
      const form = ytInput.closest('[data-interview-form]');
      if (form && !form.querySelector('[data-cover-value]').value) {
        form.querySelector('[data-cover-preview]').innerHTML = renderCoverPreview('', ytInput.value);
      }
    });

    adminShell.addEventListener('submit', (e) => {
      const settingsForm = e.target.closest('[data-settings-form]');
      if (settingsForm) {
        e.preventDefault();
        const fd = new FormData(settingsForm);
        saveAdminProfile({
          name: fd.get('name'),
          role: fd.get('role'),
          userInitials: fd.get('initials'),
        });
        uiState.settingsSaved = true;
        refreshViews();
        return;
      }

      const placementForm = e.target.closest('[data-placement-form]');
      if (placementForm) {
        e.preventDefault();
        const placement = new FormData(placementForm).get('placement');
        const saved = setInterviewPlacement(placementForm.dataset.interviewId, placement);
        uiState.placementNotice = saved ? 'Ana ekran seçimi kaydedildi.' : 'Seçim kaydedilemedi.';
        refreshViews();
        return;
      }

      const interviewForm = e.target.closest('[data-interview-form]');
      if (interviewForm) {
        e.preventDefault();
        saveInterviewForm(interviewForm);
        return;
      }

      const liveForm = e.target.closest('[data-live-form]');
      if (liveForm) {
        e.preventDefault();
        const fd = new FormData(liveForm);
        const title = String(fd.get('title') ?? '').trim();
        const startsAt = String(fd.get('startsAt') ?? '').trim();
        const time = String(fd.get('time') ?? '20:00').trim();
        const speakerName = String(fd.get('speakerName') ?? '').trim();
        const status = String(fd.get('status') ?? 'scheduled');
        const viewers = Number(fd.get('viewers')) || 0;
        const editingId = liveForm.dataset.editingId;
        if (title && startsAt) {
          if (editingId) {
            updateLiveStream(editingId, { title, startsAt, time, speakerName, status, viewers });
          } else {
            addLiveStream({ title, startsAt, time, speakerName, status, viewers });
          }
          closeModal();
          refreshViews();
        }
        return;
      }

      const speakerForm = e.target.closest('[data-speaker-form]');
      if (speakerForm) {
        e.preventDefault();
        const fd = new FormData(speakerForm);
        saveSpeaker({
          id: speakerForm.dataset.editingId,
          name: fd.get('name'),
          title: fd.get('title'),
          organization: fd.get('organization'),
          bio: fd.get('bio'),
        });
        closeModal();
        refreshViews();
        return;
      }

      const sectorForm = e.target.closest('[data-sector-form]');
      if (sectorForm) {
        e.preventDefault();
        const fd = new FormData(sectorForm);
        const saved = saveSector({
          id: sectorForm.dataset.editingId,
          name: fd.get('name'),
          filterLabel: fd.get('filterLabel'),
          colorToken: fd.get('colorToken'),
          iconName: fd.get('iconName'),
          quizResult: fd.get('quizResult'),
        });
        if (!saved) {
          sectorForm.reportValidity?.();
          return;
        }
        closeModal();
        refreshViews();
        return;
      }

      const profForm = e.target.closest('[data-profession-form]');
      if (profForm) {
        e.preventDefault();
        const fd = new FormData(profForm);
        saveProfession({
          id: profForm.dataset.editingId,
          name: fd.get('name'),
          sectorId: fd.get('sectorId'),
          summary: fd.get('summary'),
          education: fd.get('education'),
          tags: fd.get('tags'),
        });
        closeModal();
        refreshViews();
        return;
      }

      const studentForm = e.target.closest('[data-student-form]');
      if (studentForm) {
        e.preventDefault();
        const fd = new FormData(studentForm);
        saveStudent({
          id: studentForm.dataset.editingId,
          name: fd.get('name'),
          school: fd.get('school'),
          grade: fd.get('grade'),
          sectorId: fd.get('sectorId'),
        });
        closeModal();
        refreshViews();
        return;
      }

      const quizQForm = e.target.closest('[data-quiz-q-form]');
      if (quizQForm) {
        e.preventDefault();
        const fd = new FormData(quizQForm);
        const qId = quizQForm.dataset.questionId;
        const targetQ = data.quiz.questions.find((q) => q.id === qId);
        if (targetQ) {
          const optionLabels = targetQ.options.map((_, idx) => String(fd.get(`opt_${idx}`) ?? '').trim());
          saveQuizQuestion(qId, { text: fd.get('text'), optionLabels });
        }
        closeModal();
        refreshViews();
        return;
      }

      const quizResForm = e.target.closest('[data-quiz-results-form]');
      if (quizResForm) {
        e.preventDefault();
        const fd = new FormData(quizResForm);
        const resultsMap = {};
        for (const s of data.sectors) {
          const val = String(fd.get(`res_${s.id}`) ?? '').trim();
          if (val) resultsMap[s.id] = val;
        }
        saveQuizResults(resultsMap);
        closeModal();
        refreshViews();
        return;
      }

      const commentForm = e.target.closest('[data-comment-form]');
      if (commentForm) {
        e.preventDefault();
        const fd = new FormData(commentForm);
        addComment({
          author: fd.get('author'),
          school: fd.get('school'),
          interviewId: fd.get('interviewId'),
          status: fd.get('status'),
          text: fd.get('text'),
        });
        closeModal();
        refreshViews();
      }
    });

    searchInput?.addEventListener('input', () => {
      uiState.queryText = searchInput.value;
      refreshViews();
    });

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  },
};
