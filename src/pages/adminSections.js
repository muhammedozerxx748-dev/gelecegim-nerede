import { esc, formatCount, formatViews, formatDate, initials, localIsoDate } from '../utils.js?v=46a065a8b77b';
import { icon } from '../assets/icons.js?v=46a065a8b77b';
import { Button } from '../components/Button.js?v=46a065a8b77b';
import { Badge, Chip } from '../components/Badge.js?v=46a065a8b77b';
import { ChartCard } from '../components/ChartCard.js?v=46a065a8b77b';
import { DataTable } from '../components/DataTable.js?v=46a065a8b77b';
import { normalize, getQuizReasons } from '../data/queries.js?v=46a065a8b77b';
import { databaseStatus } from '../data/remoteStore.js?v=46a065a8b77b';
import { QuizExplanation } from '../components/QuizExplanation.js?v=46a065a8b77b';



function renderMiniKpis(items) {
  return `
    <section class="admin-mini-kpis" aria-label="Bölüm özeti">
      ${items
        .map(
          (item) => `
        <article class="card kpi-card">
          <div class="kpi-card__top">
            <span class="kpi-card__label">${esc(item.label)}</span>
            <span class="kpi-card__icon kpi-card__icon--${esc(item.tone || 'primary')}">${icon(item.icon || 'bar-chart', { size: 20 })}</span>
          </div>
          <div class="kpi-card__bottom">
            <div>
              <strong class="kpi-card__value">${esc(String(item.value))}</strong>
              <p class="kpi-card__delta"><span>${esc(item.sub || '')}</span></p>
            </div>
          </div>
        </article>`,
        )
        .join('')}
    </section>`;
}

/* ==========================================================================
   1. KONUŞMACILAR & UZMANLAR (#/admin/speakers)
   ========================================================================== */
export function renderSpeakersSection(data, queryText = '') {
  const speakers = data.adminViews.speakers || [];
  const q = normalize(queryText).trim();
  const filtered = q
    ? speakers.filter((s) => normalize([s.name, s.title, s.organization, s.bio].join(' ')).includes(q))
    : speakers;

  const withPublished = speakers.filter((s) => s.publishedCount > 0).length;
  const totalViews = speakers.reduce((sum, s) => sum + (Number(s.totalViews) || 0), 0);

  const columns = [
    {
      key: 'name',
      label: 'Konuşmacı / Uzman',
      render: (r) => `
        <div class="admin-person">
          <span class="admin-person__avatar" aria-hidden="true">${esc(initials(r.name))}</span>
          <div>
            <strong class="admin-table__title">${esc(r.name)}</strong>
            <span class="admin-person__sub">${esc(r.title)}</span>
          </div>
        </div>`,
    },
    { key: 'organization', label: 'Kurum / Alan', render: (r) => esc(r.organization) },
    {
      key: 'interviewCount',
      label: 'Röportaj',
      render: (r) => Badge(`${r.interviewCount} Video`, r.interviewCount > 0 ? 'primary' : 'neutral'),
    },
    {
      key: 'totalViews',
      label: 'Toplam İzlenme',
      render: (r) => `<span class="admin-table__views">${r.totalViews > 0 ? formatViews(r.totalViews) : '—'}</span>`,
    },
    {
      key: 'actions',
      label: 'İşlemler',
      render: (r) => `
        <div class="admin-table__actions">
          <button class="btn btn--outline btn--xs" type="button" data-edit-speaker="${esc(r.id)}">Düzenle</button>
        </div>`,
    },
  ];

  const tableHtml = filtered.length
    ? DataTable({ columns, rows: filtered, caption: 'Konuşmacılar ve Uzmanlar Listesi' })
    : `<p class="admin-empty">${esc(q ? 'Aramana uygun konuşmacı bulunamadı.' : 'Henüz gerçek konuşmacı kaydı bulunmuyor. Röportaj eklendiğinde otomatik oluşur veya yeni konuşmacı ekleyebilirsiniz.')}</p>`;

  return `
    <div class="admin-dashboard">
      ${renderMiniKpis([
        { label: 'Toplam Konuşmacı', value: formatCount(speakers.length), sub: speakers.length ? 'Kayıtlı sektör uzmanı' : 'Henüz uzman eklenmedi', icon: 'users', tone: 'primary' },
        { label: 'Yayında Röportajı Olan', value: formatCount(withPublished), sub: `${speakers.length - withPublished} yayına hazırlanıyor`, icon: 'video', tone: 'accent' },
        { label: 'Uzman Röportaj İzlenmesi', value: formatCount(totalViews), sub: totalViews ? 'Yayındaki videolar toplamı' : 'Henüz izlenme yok', icon: 'play-circle', tone: 'success' },
      ])}
      <section class="card admin-table-card">
        <div class="card__body">
          <div class="admin-card-head">
            <h2 class="card__title">Konuşmacılar & Uzmanlar (${speakers.length})</h2>
            ${Button({ label: 'Yeni Konuşmacı Ekle', variant: 'primary', size: 'sm', iconName: 'plus', attrs: 'data-action="new-speaker"' })}
          </div>
          ${tableHtml}
        </div>
      </section>
    </div>`;
}

export function renderSpeakerModal(editing = null) {
  const isEdit = Boolean(editing);
  return `
    <div class="modal-dialog card" role="dialog" aria-modal="true" aria-labelledby="admin-modal-title">
      <div class="modal-dialog__head">
        <h2 id="admin-modal-title">${isEdit ? 'Konuşmacı Bilgilerini Düzenle' : 'Yeni Konuşmacı Ekle'}</h2>
        <button class="icon-btn" type="button" aria-label="Pencereyi kapat" data-modal-close>${icon('x', { size: 20 })}</button>
      </div>
      <form class="admin-form" data-speaker-form data-editing-id="${esc(editing?.id ?? '')}">
        <div class="admin-form__row">
          <div class="admin-form__field">
            <label for="sp-name">Ad Soyad & Ünvan *</label>
            <input id="sp-name" name="name" type="text" required placeholder="Örn: Prof. Dr. Deniz Aydın" value="${esc(editing?.name ?? '')}">
          </div>
          <div class="admin-form__field">
            <label for="sp-title">Meslek / Uzmanlık *</label>
            <input id="sp-title" name="title" type="text" required placeholder="Örn: Veri Bilimci" value="${esc(editing?.title ?? '')}">
          </div>
        </div>
        <div class="admin-form__field">
          <label for="sp-org">Kurum / Organizasyon</label>
          <input id="sp-org" name="organization" type="text" placeholder="Örn: Teknoloji Ar-Ge Merkezi" value="${esc(editing?.organization ?? '')}">
        </div>
        <div class="admin-form__field">
          <label for="sp-bio">Kısa Biyografi</label>
          <textarea id="sp-bio" name="bio" rows="3" placeholder="Uzmanın eğitim ve kariyer geçmişi...">${esc(editing?.bio ?? '')}</textarea>
        </div>
        <div class="modal-dialog__foot">
          <button class="btn btn--outline" type="button" data-modal-close>İptal</button>
          <button class="btn btn--primary" type="submit">${isEdit ? 'Değişiklikleri Kaydet' : 'Konuşmacıyı Ekle'}</button>
        </div>
      </form>
    </div>`;
}

/* ==========================================================================
   2. MESLEKLER & SEKTÖRLER (#/admin/professions)
   ========================================================================== */
export function renderProfessionsSection(data, queryText = '') {
  const professions = data.adminViews.professions || [];
  const realInterviews = data.adminViews.interviews;
  const q = normalize(queryText).trim();

  const countByProf = new Map();
  const countBySector = new Map();
  for (const item of realInterviews) {
    countByProf.set(item.professionId, (countByProf.get(item.professionId) || 0) + 1);
    const sid = item.sector?.id;
    if (sid) countBySector.set(sid, (countBySector.get(sid) || 0) + 1);
  }

  const sectorCards = data.sectors
    .map((s) => {
      const profCount = professions.filter((p) => p.sectorId === s.id).length;
      const vidCount = countBySector.get(s.id) || 0;
      const accent = s.colorToken ? `var(${s.colorToken})` : 'var(--brand-blue)';
      return `
        <article class="card admin-sector-card" style="--sector-accent:${esc(accent)}">
          <div class="admin-sector-card__top">
            <span class="admin-sector-card__icon">${icon(s.icon || 'briefcase', { size: 20 })}</span>
            <strong>${esc(s.name)}</strong>
          </div>
          <div class="admin-sector-card__stats">
            <span>${profCount} Meslek Tanımı</span>
            ${Badge(`${vidCount} Gerçek Video`, vidCount > 0 ? 'success' : 'neutral')}
          </div>
          <div class="admin-sector-card__actions">
            <button class="btn btn--outline btn--xs" type="button" data-edit-sector="${esc(s.id)}">Düzenle</button>
            <button class="btn btn--outline btn--xs" type="button" data-add-prof-to-sector="${esc(s.id)}">+ Meslek</button>
          </div>
        </article>`;
    })
    .join('');

  const filtered = q
    ? professions.filter((p) =>
        normalize([p.name, p.summary, p.education, p.tags.join(' '), p.sector?.name].join(' ')).includes(q),
      )
    : professions;

  const columns = [
    {
      key: 'name',
      label: 'Meslek Adı',
      render: (r) => `<a class="admin-table__title" href="#/alan/${esc(r.slug)}">${esc(r.name)}</a>`,
    },
    {
      key: 'sector',
      label: 'Sektör',
      render: (r) => Badge(r.sector?.name ?? '', 'primary'),
    },
    {
      key: 'tags',
      label: 'Yetkinlik Etiketleri',
      render: (r) => `<span class="admin-table__speaker">${esc((r.tags || []).join(', '))}</span>`,
    },
    {
      key: 'videos',
      label: 'Gerçek Video',
      render: (r) => {
        const n = countByProf.get(r.id) || 0;
        return Badge(`${n} Video`, n > 0 ? 'success' : 'neutral');
      },
    },
    {
      key: 'actions',
      label: 'İşlemler',
      render: (r) => `
        <div class="admin-table__actions">
          <button class="btn btn--outline btn--xs" type="button" data-edit-profession="${esc(r.id)}">Düzenle</button>
        </div>`,
    },
  ];

  return `
    <div class="admin-dashboard">
      <section class="card">
        <div class="card__body">
          <div class="admin-card-head">
            <div>
              <h2 class="card__title">Sektörler (${data.sectors.length})</h2>
              <p class="admin-form__hint">Eklenen sektörler Ana Ekran, Meslekler, Röportajlar filtrelerinde ve Kariyer Testi puanlamasında otomatik yer alır.</p>
            </div>
            ${Button({ label: 'Yeni Sektör Ekle', variant: 'accent', size: 'sm', iconName: 'plus', attrs: 'data-action="new-sector"' })}
          </div>
          <div class="admin-sector-grid" aria-label="Sektörler">${sectorCards}</div>
        </div>
      </section>
      <section class="card admin-table-card">
        <div class="card__body">
          <div class="admin-card-head">
            <h2 class="card__title">Meslek Rehberi & Sektör Eşleşmeleri (${professions.length})</h2>
            ${Button({ label: 'Yeni Meslek Ekle', variant: 'primary', size: 'sm', iconName: 'plus', attrs: 'data-action="new-profession"' })}
          </div>
          ${filtered.length
            ? DataTable({ columns, rows: filtered, caption: 'Meslekler ve Sektörler' })
            : `<p class="admin-empty">Aramana uygun meslek tanımı bulunamadı.</p>`}
        </div>
      </section>
    </div>`;
}

const SECTOR_COLOR_OPTIONS = [
  { token: '--brand-blue', label: 'Ana Mavi' },
  { token: '--brand-coral', label: 'Mercan' },
  { token: '--brand-teal', label: 'Turkuaz' },
  { token: '--chart-purple', label: 'Mor' },
  { token: '--chart-orange', label: 'Turuncu' },
  { token: '--slate-600', label: 'Arduvaz Gri' },
];

const SECTOR_ICON_OPTIONS = [
  { name: 'briefcase', label: 'Çanta (Genel)' },
  { name: 'code', label: 'Kod (Teknoloji)' },
  { name: 'heart', label: 'Kalp (Sağlık)' },
  { name: 'pen', label: 'Kalem (Tasarım)' },
  { name: 'scale', label: 'Terazi (Hukuk)' },
  { name: 'cog', label: 'Dişli (Mühendislik)' },
  { name: 'rocket', label: 'Roket (Girişim)' },
  { name: 'graduation', label: 'Kep (Eğitim)' },
  { name: 'compass', label: 'Pusula (Keşif)' },
  { name: 'trending-up', label: 'Grafik (Ekonomi)' },
];

export function renderSectorModal(editing = null, quizResult = '') {
  const isEdit = Boolean(editing);
  const curColor = editing?.colorToken ?? '--brand-blue';
  const curIcon = editing?.icon ?? 'briefcase';
  return `
    <div class="modal-dialog card" role="dialog" aria-modal="true" aria-labelledby="admin-modal-title">
      <div class="modal-dialog__head">
        <h2 id="admin-modal-title">${isEdit ? 'Sektörü Düzenle' : 'Yeni Sektör Ekle'}</h2>
        <button class="icon-btn" type="button" aria-label="Pencereyi kapat" data-modal-close>${icon('x', { size: 20 })}</button>
      </div>
      <form class="admin-form" data-sector-form data-editing-id="${esc(editing?.id ?? '')}">
        <div class="admin-form__row">
          <div class="admin-form__field">
            <label for="sc-name">Sektör Adı *</label>
            <input id="sc-name" name="name" type="text" required placeholder="Örn: Eğitim & Öğretmenlik" value="${esc(editing?.name ?? '')}">
          </div>
          <div class="admin-form__field">
            <label for="sc-filter">Filtre Çipi Etiketi</label>
            <input id="sc-filter" name="filterLabel" type="text" placeholder="Boş bırakılırsa sektör adı kullanılır" value="${esc(editing?.filterLabel ?? '')}">
          </div>
        </div>
        <div class="admin-form__row">
          <div class="admin-form__field">
            <label for="sc-color">Vurgu Rengi</label>
            <select id="sc-color" name="colorToken" data-sector-color>
              ${SECTOR_COLOR_OPTIONS.map((c) => `<option value="${esc(c.token)}"${c.token === curColor ? ' selected' : ''}>${esc(c.label)}</option>`).join('')}
            </select>
          </div>
          <div class="admin-form__field">
            <label for="sc-icon">Simge</label>
            <select id="sc-icon" name="iconName" data-sector-icon>
              ${SECTOR_ICON_OPTIONS.map((i) => `<option value="${esc(i.name)}"${i.name === curIcon ? ' selected' : ''}>${esc(i.label)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="admin-sector-preview" data-sector-preview style="--sector-accent:var(${esc(curColor)})">
          <span class="admin-sector-card__icon">${icon(curIcon, { size: 20 })}</span>
          <span>Önizleme: Ana Ekran ve Meslekler sayfasında bu renk ve simgeyle görünür.</span>
        </div>
        <div class="admin-form__field">
          <label for="sc-result">Kariyer Testi Sonuç Metni</label>
          <textarea id="sc-result" name="quizResult" rows="3" placeholder="Test bu sektörü önerdiğinde kullanıcıya gösterilecek açıklama (boş bırakılırsa otomatik metin üretilir).">${esc(quizResult)}</textarea>
        </div>
        ${isEdit ? '' : `<p class="admin-form__hint">Kaydettiğinizde Kariyer Testi'nin 6 sorusuna bu sektör için otomatik birer seçenek eklenir; sorular Kariyer Testleri modülünden düzenlenebilir.</p>`}
        <div class="modal-dialog__foot">
          <button class="btn btn--outline" type="button" data-modal-close>İptal</button>
          <button class="btn btn--accent" type="submit">${isEdit ? 'Değişiklikleri Kaydet' : 'Sektörü Ekle'}</button>
        </div>
      </form>
    </div>`;
}

export function renderSectorPreviewInner(colorToken, iconName) {
  return `<span class="admin-sector-card__icon">${icon(iconName || 'briefcase', { size: 20 })}</span>
          <span>Önizleme: Ana Ekran ve Meslekler sayfasında bu renk ve simgeyle görünür.</span>`;
}

export function renderProfessionModal(sectors, editing = null, presetSectorId = '') {
  const isEdit = Boolean(editing);
  const selectedSector = editing?.sectorId ?? (presetSectorId || sectors[0]?.id || '');
  return `
    <div class="modal-dialog card" role="dialog" aria-modal="true" aria-labelledby="admin-modal-title">
      <div class="modal-dialog__head">
        <h2 id="admin-modal-title">${isEdit ? 'Meslek Tanımını Düzenle' : 'Yeni Meslek Tanımı Ekle'}</h2>
        <button class="icon-btn" type="button" aria-label="Pencereyi kapat" data-modal-close>${icon('x', { size: 20 })}</button>
      </div>
      <form class="admin-form" data-profession-form data-editing-id="${esc(editing?.id ?? '')}">
        <div class="admin-form__row">
          <div class="admin-form__field">
            <label for="pr-name">Meslek Adı *</label>
            <input id="pr-name" name="name" type="text" required placeholder="Örn: Veri Mühendisi" value="${esc(editing?.name ?? '')}">
          </div>
          <div class="admin-form__field">
            <label for="pr-sector">Sektör *</label>
            <select id="pr-sector" name="sectorId">
              ${sectors.map((s) => `<option value="${esc(s.id)}"${s.id === selectedSector ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="admin-form__field">
          <label for="pr-summary">Kısa Meslek Özeti *</label>
          <textarea id="pr-summary" name="summary" rows="2" required placeholder="Bu meslek ne iş yapar?">${esc(editing?.summary ?? '')}</textarea>
        </div>
        <div class="admin-form__field">
          <label for="pr-edu">Eğitim & Hazırlık Yolu *</label>
          <textarea id="pr-edu" name="education" rows="2" required placeholder="Hangi üniversite bölümleri veya yetkinlikler gerekir?">${esc(editing?.education ?? '')}</textarea>
        </div>
        <div class="admin-form__field">
          <label for="pr-tags">Yetkinlik Etiketleri (virgülle ayırın)</label>
          <input id="pr-tags" name="tags" type="text" placeholder="Örn: analiz, teknoloji, problem çözme" value="${esc((editing?.tags || []).join(', '))}">
        </div>
        <div class="modal-dialog__foot">
          <button class="btn btn--outline" type="button" data-modal-close>İptal</button>
          <button class="btn btn--primary" type="submit">${isEdit ? 'Değişiklikleri Kaydet' : 'Mesleği Ekle'}</button>
        </div>
      </form>
    </div>`;
}

/* ==========================================================================
   3. KULLANICI & KURUM YÖNETİMİ (#/admin/students)
   ========================================================================== */
export function renderStudentsSection(data, queryText = '') {
  const students = data.adminViews.students || [];
  const q = normalize(queryText).trim();
  const filtered = q
    ? students.filter((s) => normalize([s.name, s.school, s.grade, s.sector?.name].join(' ')).includes(q))
    : students;

  const uniqueSchools = new Set(students.map((s) => normalize(s.school)).filter(Boolean)).size;
  const sectorCounts = new Map();
  for (const st of students) {
    if (st.sector?.name) sectorCounts.set(st.sector.name, (sectorCounts.get(st.sector.name) || 0) + 1);
  }
  const topInterest = [...sectorCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '—';

  const columns = [
    { key: 'name', label: 'Kullanıcı Adı', render: (r) => `<strong class="admin-table__title">${esc(r.name)}</strong>` },
    { key: 'school', label: 'Kurum / Okul', render: (r) => esc(r.school) },
    { key: 'grade', label: 'Eğitim / Mesleki Durum', render: (r) => r.grade ? Badge(r.grade, 'neutral') : '—' },
    { key: 'sector', label: 'İlgi Alanı', render: (r) => Badge(r.sector?.name ?? 'Genel', 'primary') },
    { key: 'registeredAt', label: 'Kayıt Tarihi', render: (r) => `<span class="admin-table__date">${formatDate(r.registeredAt)}</span>` },
    {
      key: 'actions',
      label: 'İşlemler',
      render: (r) => `
        <div class="admin-table__actions">
          <button class="btn btn--outline btn--xs" type="button" data-edit-student="${esc(r.id)}">Düzenle</button>
          <button class="btn btn--outline btn--xs" type="button" data-remove-student="${esc(r.id)}">Kaldır</button>
        </div>`,
    },
  ];

  return `
    <div class="admin-dashboard">
      ${renderMiniKpis([
        { label: 'Toplam Kayıtlı Kullanıcı', value: formatCount(students.length), sub: students.length ? 'Aktif kullanıcı kaydı' : 'Henüz kullanıcı kaydı yok', icon: 'users', tone: 'primary' },
        { label: 'Kayıtlı Kurumlar', value: formatCount(uniqueSchools), sub: uniqueSchools ? 'Farklı kurum temsil ediliyor' : 'Henüz kurum kaydı yok', icon: 'graduation', tone: 'accent' },
        { label: 'En Çok İlgi Duyulan Alan', value: topInterest, sub: students.length ? 'Kullanıcı tercihleri' : 'Veri bekleniyor', icon: 'compass', tone: 'success' },
      ])}
      <section class="card admin-table-card">
        <div class="card__body">
          <div class="admin-card-head">
            <h2 class="card__title">Kullanıcı & Kurum Kayıtları (${students.length})</h2>
            ${Button({ label: 'Yeni Kullanıcı Ekle', variant: 'primary', size: 'sm', iconName: 'plus', attrs: 'data-action="new-student"' })}
          </div>
          ${filtered.length
            ? DataTable({ columns, rows: filtered, caption: 'Kullanıcı ve Kurum Listesi' })
            : `<p class="admin-empty">${esc(q ? 'Aramana uygun kullanıcı veya kurum bulunamadı.' : 'Henüz kullanıcı kaydı eklenmedi.')}</p>`}
        </div>
      </section>
    </div>`;
}

export function renderStudentModal(sectors, editing = null) {
  const isEdit = Boolean(editing);
  const selectedGrade = editing?.grade ?? '';
  const selectedSector = editing?.sectorId ?? sectors[0]?.id ?? '';
  return `
    <div class="modal-dialog card" role="dialog" aria-modal="true" aria-labelledby="admin-modal-title">
      <div class="modal-dialog__head">
        <h2 id="admin-modal-title">${isEdit ? 'Kullanıcı Kaydını Düzenle' : 'Yeni Kullanıcı Kaydı Ekle'}</h2>
        <button class="icon-btn" type="button" aria-label="Pencereyi kapat" data-modal-close>${icon('x', { size: 20 })}</button>
      </div>
      <form class="admin-form" data-student-form data-editing-id="${esc(editing?.id ?? '')}">
        <div class="admin-form__field">
          <label for="st-name">Kullanıcı Adı Soyadı *</label>
          <input id="st-name" name="name" type="text" required placeholder="Örn: Ece Yılmaz" value="${esc(editing?.name ?? '')}">
        </div>
        <div class="admin-form__field">
          <label for="st-school">Kurum / Okul Adı</label>
          <input id="st-school" name="school" type="text" placeholder="Örn: Üniversite, şirket veya kurum" value="${esc(editing?.school ?? '')}">
        </div>
        <div class="admin-form__row">
          <div class="admin-form__field">
            <label for="st-grade">Eğitim / Mesleki Durum</label>
            <input id="st-grade" name="grade" type="text" placeholder="Örn: Öğrenci, mühendis, kariyer değiştiriyor" value="${esc(selectedGrade)}">
          </div>
          <div class="admin-form__field">
            <label for="st-sector">İlgi Alanı (Sektör)</label>
            <select id="st-sector" name="sectorId">
              ${sectors.map((s) => `<option value="${esc(s.id)}"${s.id === selectedSector ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="modal-dialog__foot">
          <button class="btn btn--outline" type="button" data-modal-close>İptal</button>
          <button class="btn btn--primary" type="submit">${isEdit ? 'Kaydı Güncelle' : 'Kullanıcıyı Kaydet'}</button>
        </div>
      </form>
    </div>`;
}

/* ==========================================================================
   4. KARİYER TESTLERİ & ANALİZ (#/admin/tests)
   ========================================================================== */
export function renderQuizExplanationPreview(data, sectorId) {
  const sector = data.sectors.find((s) => s.id === sectorId) ?? data.sectors[0];
  if (!sector) return '';
  const answers = data.quiz.questions.map((question) => {
    let bestIndex = -1;
    let bestScore = 0;
    question.options.forEach((option, index) => {
      const score = Number(option.scores?.[sector.id]) || 0;
      if (score > bestScore) { bestScore = score; bestIndex = index; }
    });
    return bestIndex;
  });
  return `<p class="admin-quiz-preview__summary">${esc(data.quiz.results[sector.id] ?? '')}</p>
    ${QuizExplanation(getQuizReasons(data.quiz, sector.id, answers), { preview: true })}`;
}

export function renderTestsSection(data) {
  const completed = Number(data.admin?.kpis?.completedTests) || 0;
  const sectorTests = data.admin?.sectorTests || {};
  const totalSectorTracked = Object.values(sectorTests).reduce((s, v) => s + (Number(v) || 0), 0);

  const sectorStats = data.sectors.map((s) => {
    const count = Number(sectorTests[s.id]) || 0;
    const pct = totalSectorTracked > 0 ? Math.round((count / totalSectorTracked) * 100) : 0;
    return { sector: s, count, pct };
  });
  const topWinner = [...sectorStats].sort((a, b) => b.count - a.count)[0];

  const questionsHtml = data.quiz.questions
    .map(
      (q, idx) => `
      <article class="admin-quiz-item">
        <div class="admin-quiz-item__head">
          <div>
            <span class="admin-quiz-item__num">Soru ${idx + 1}</span>
            <h3 class="admin-quiz-item__title">${esc(q.text)}</h3>
          </div>
          <button class="btn btn--outline btn--xs" type="button" data-edit-quiz-q="${esc(q.id)}">Soruyu Düzenle</button>
        </div>
        <ul class="admin-quiz-item__opts">
          ${q.options.map((o) => {
            const scores = Object.entries(o.scores || {}).map(([id, points]) => {
              const sector = data.sectors.find((s) => s.id === id);
              return sector ? `${sector.name} +${Number(points) || 0}` : '';
            }).filter(Boolean).join(' · ');
            return `<li>${esc(o.label)}${scores ? `<small class="admin-quiz-item__scores">${esc(scores)}</small>` : ''}</li>`;
          }).join('')}
        </ul>
      </article>`,
    )
    .join('');

  return `
    <div class="admin-dashboard">
      ${renderMiniKpis([
        { label: 'Tamamlanan Gerçek Test', value: formatCount(completed), sub: completed ? 'Bu tarayıcıda tamamlandı' : 'Henüz tamamlanan gerçek test yok', icon: 'check-square', tone: 'success' },
        { label: 'Aktif Soru Sayısı', value: String(data.quiz.questions.length), sub: `${data.sectors.length} sektör puanlama eşleşmeli`, icon: 'edit', tone: 'primary' },
        { label: 'En Çok Çıkan Alan', value: topWinner?.count > 0 ? topWinner.sector.name : '—', sub: topWinner?.count > 0 ? `${topWinner.count} test sonucu` : 'Test verisi bekleniyor', icon: 'compass', tone: 'accent' },
      ])}

      <section class="card">
        <div class="card__body">
          <div class="admin-card-head">
            <h2 class="card__title">Sektör Bazlı Kariyer Testi Sonuç Dağılımı</h2>
            <a class="link-btn" href="#/test">Kariyer Testini Aç${icon('arrow-right', { size: 16 })}</a>
          </div>
          <ul class="admin-bars">
            ${sectorStats
              .map(({ sector, count, pct }) => {
                const color = sector.colorToken ? `var(${sector.colorToken})` : 'var(--brand-blue)';
                return `
                  <li class="admin-bar">
                    <div class="admin-bar__head">
                      <span>${esc(sector.name)}</span>
                      <strong>${count} sonuç (%${pct})</strong>
                    </div>
                    <div class="donut-list__track"><span style="width:${pct}%;background:${esc(color)}"></span></div>
                  </li>`;
              })
              .join('')}
          </ul>
        </div>
      </section>

      <section class="card">
        <div class="card__body admin-quiz-preview">
          <h2 class="card__title">Öneri Açıklaması Önizlemesi</h2>
          <p class="admin-form__hint">Bir alan seçerek sonuç metnini ve örnek yanıtların puan katkılarını inceleyin.</p>
          <label for="quiz-preview-sector">Alan</label>
          <select id="quiz-preview-sector" data-quiz-preview-sector>
            ${data.sectors.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}
          </select>
          <div data-quiz-preview-content>${renderQuizExplanationPreview(data, data.sectors[0]?.id)}</div>
        </div>
      </section>

      <section class="card">
        <div class="card__body">
          <div class="admin-card-head">
            <h2 class="card__title">Kariyer Testi Soruları & Sonuç Metinleri</h2>
            ${Button({ label: 'Sonuç Metinlerini Düzenle', variant: 'outline', size: 'sm', iconName: 'edit', attrs: 'data-action="edit-quiz-results"' })}
          </div>
          <div class="admin-quiz-list">${questionsHtml}</div>
        </div>
      </section>
    </div>`;
}

export function renderQuizQuestionModal(question, index = 0) {
  return `
    <div class="modal-dialog card" role="dialog" aria-modal="true" aria-labelledby="admin-modal-title">
      <div class="modal-dialog__head">
        <h2 id="admin-modal-title">Soru ${index + 1} Metnini ve Seçeneklerini Düzenle</h2>
        <button class="icon-btn" type="button" aria-label="Pencereyi kapat" data-modal-close>${icon('x', { size: 20 })}</button>
      </div>
      <form class="admin-form" data-quiz-q-form data-question-id="${esc(question.id)}">
        <div class="admin-form__field">
          <label for="qq-text">Soru Metni *</label>
          <input id="qq-text" name="text" type="text" required value="${esc(question.text)}">
        </div>
        ${question.options
          .map(
            (opt, idx) => `
          <div class="admin-form__field">
            <label for="qq-opt-${idx}">Seçenek ${idx + 1} *</label>
            <input id="qq-opt-${idx}" name="opt_${idx}" type="text" required value="${esc(opt.label)}">
          </div>`,
          )
          .join('')}
        <div class="modal-dialog__foot">
          <button class="btn btn--outline" type="button" data-modal-close>İptal</button>
          <button class="btn btn--primary" type="submit">Soruyu Kaydet</button>
        </div>
      </form>
    </div>`;
}

export function renderQuizResultsModal(sectors, results = {}) {
  return `
    <div class="modal-dialog card" role="dialog" aria-modal="true" aria-labelledby="admin-modal-title">
      <div class="modal-dialog__head">
        <h2 id="admin-modal-title">Sektör Sonuç Açıklamalarını Düzenle</h2>
        <button class="icon-btn" type="button" aria-label="Pencereyi kapat" data-modal-close>${icon('x', { size: 20 })}</button>
      </div>
      <form class="admin-form" data-quiz-results-form>
        ${sectors
          .map(
            (s) => `
          <div class="admin-form__field">
            <label for="qr-${esc(s.id)}">${esc(s.name)} Sonuç Metni *</label>
            <textarea id="qr-${esc(s.id)}" name="res_${esc(s.id)}" rows="2" required>${esc(results[s.id] ?? '')}</textarea>
          </div>`,
          )
          .join('')}
        <div class="modal-dialog__foot">
          <button class="btn btn--outline" type="button" data-modal-close>İptal</button>
          <button class="btn btn--primary" type="submit">Sonuç Metinlerini Kaydet</button>
        </div>
      </form>
    </div>`;
}

/* ==========================================================================
   5. CANLI YAYIN PLANLAYICI (#/admin/live)
   ========================================================================== */
export function renderLiveSection(data, queryText = '') {
  const streams = data.adminViews.liveStreams || [];
  const q = normalize(queryText).trim();
  const filtered = q
    ? streams.filter((l) => normalize([l.title, l.speaker?.name, l.status].join(' ')).includes(q))
    : streams;

  const liveNow = streams.filter((l) => l.status === 'live').length;
  const scheduled = streams.filter((l) => l.status === 'scheduled').length;
  const ended = streams.filter((l) => l.status === 'ended').length;

  const columns = [
    { key: 'title', label: 'Yayın Başlığı', render: (r) => `<strong class="admin-table__title">${esc(r.title)}</strong>` },
    { key: 'speaker', label: 'Konuşmacı / Uzman', render: (r) => `<span class="admin-table__speaker">${esc(r.speaker?.name || 'Genel Oturum')}</span>` },
    { key: 'startsAt', label: 'Tarih', render: (r) => `<span class="admin-table__date">${formatDate(r.startsAt)}</span>` },
    { key: 'viewers', label: 'İzleyici', render: (r) => `<span class="admin-table__views">${r.viewers > 0 ? formatCount(r.viewers) : '—'}</span>` },
    {
      key: 'status',
      label: 'Durum',
      render: (r) =>
        r.status === 'live'
          ? Badge('Canlı Yayında', 'accent')
          : r.status === 'scheduled'
            ? Badge('Planlandı', 'primary')
            : Badge('Tamamlandı', 'success'),
    },
    {
      key: 'actions',
      label: 'İşlemler',
      render: (r) => `
        <div class="admin-table__actions">
          ${r.status === 'scheduled'
            ? `<button class="btn btn--outline btn--xs btn--approve" type="button" data-live-status="${esc(r.id)}" data-next-status="live">Canlı Başlat</button>`
            : r.status === 'live'
              ? `<button class="btn btn--outline btn--xs btn--approve" type="button" data-live-status="${esc(r.id)}" data-next-status="ended">Tamamla</button>`
              : ''}
          <button class="btn btn--outline btn--xs" type="button" data-edit-live="${esc(r.id)}">Düzenle</button>
          <button class="btn btn--outline btn--xs" type="button" data-remove-live="${esc(r.id)}">Kaldır</button>
        </div>`,
    },
  ];

  return `
    <div class="admin-dashboard">
      ${renderMiniKpis([
        { label: 'Aktif Canlı Yayın', value: formatCount(liveNow), sub: liveNow ? 'Şu an yayında' : 'Aktif yayın yok', icon: 'radio', tone: 'accent' },
        { label: 'Planlanan Yayınlar', value: formatCount(scheduled), sub: 'Yaklaşan etkinlikler', icon: 'calendar', tone: 'primary' },
        { label: 'Tamamlanan Yayınlar', value: formatCount(ended), sub: 'Arşivlenen oturumlar', icon: 'check-square', tone: 'success' },
      ])}
      <section class="card admin-table-card">
        <div class="card__body">
          <div class="admin-card-head">
            <h2 class="card__title">Canlı Yayın Planlayıcı (${streams.length})</h2>
            ${Button({ label: 'Canlı Yayın Oluştur', variant: 'primary', size: 'sm', iconName: 'plus', attrs: 'data-action="new-live"' })}
          </div>
          ${filtered.length
            ? DataTable({ columns, rows: filtered, caption: 'Canlı Yayın Planlama Listesi' })
            : `<p class="admin-empty">${esc(q ? 'Aramana uygun canlı yayın bulunamadı.' : 'Planlanmış canlı yayın bulunmuyor.')}</p>`}
        </div>
      </section>
    </div>`;
}

export function renderEnhancedLiveModal(editing = null) {
  const isEdit = Boolean(editing);
  const tomorrow = localIsoDate(new Date(Date.now() + 86400000));
  const datePart = editing?.startsAt ? String(editing.startsAt).slice(0, 10) : tomorrow;
  const timeMatch = editing?.startsAt ? String(editing.startsAt).match(/T(\d{2}:\d{2})/) : null;
  const timePart = timeMatch ? timeMatch[1] : '20:00';
  const curStatus = editing?.status ?? 'scheduled';

  return `
    <div class="modal-dialog card" role="dialog" aria-modal="true" aria-labelledby="admin-modal-title">
      <div class="modal-dialog__head">
        <h2 id="admin-modal-title">${isEdit ? 'Canlı Yayını Düzenle' : 'Canlı Yayın Oluştur'}</h2>
        <button class="icon-btn" type="button" aria-label="Pencereyi kapat" data-modal-close>${icon('x', { size: 20 })}</button>
      </div>
      <form class="admin-form" data-live-form data-editing-id="${esc(editing?.id ?? '')}">
        <div class="admin-form__field">
          <label for="l-title">Yayın Başlığı *</label>
          <input id="l-title" name="title" type="text" required placeholder="Örn: Mühendislik Tercih Soru-Cevap" value="${esc(editing?.title ?? '')}">
        </div>
        <div class="admin-form__field">
          <label for="l-speaker">Konuşmacı / Uzman Adı (İsteğe Bağlı)</label>
          <input id="l-speaker" name="speakerName" type="text" placeholder="Örn: Prof. Dr. Deniz Aydın" value="${esc(editing?.speaker?.name ?? '')}">
        </div>
        <div class="admin-form__row admin-form__row--3">
          <div class="admin-form__field">
            <label for="l-date">Yayın Tarihi *</label>
            <input id="l-date" name="startsAt" type="date" required value="${esc(datePart)}">
          </div>
          <div class="admin-form__field">
            <label for="l-time">Saat</label>
            <input id="l-time" name="time" type="time" value="${esc(timePart)}">
          </div>
          <div class="admin-form__field">
            <label for="l-status">Durum</label>
            <select id="l-status" name="status">
              <option value="scheduled"${curStatus === 'scheduled' ? ' selected' : ''}>Planlandı</option>
              <option value="live"${curStatus === 'live' ? ' selected' : ''}>Canlı Yayında</option>
              <option value="ended"${curStatus === 'ended' ? ' selected' : ''}>Tamamlandı</option>
            </select>
          </div>
        </div>
        <div class="admin-form__field">
          <label for="l-viewers">İzleyici / Katılımcı Sayısı</label>
          <input id="l-viewers" name="viewers" type="number" min="0" value="${editing?.viewers ?? 0}">
        </div>
        <div class="modal-dialog__foot">
          <button class="btn btn--outline" type="button" data-modal-close>İptal</button>
          <button class="btn btn--primary" type="submit">${isEdit ? 'Değişiklikleri Kaydet' : 'Yayını Planla'}</button>
        </div>
      </form>
    </div>`;
}

/* ==========================================================================
   6. YORUMLAR & GERİ BİLDİRİMLER (#/admin/comments)
   ========================================================================== */
export function renderCommentsSection(data, queryText = '', filterStatus = 'all') {
  const comments = data.adminViews.comments || [];
  const q = normalize(queryText).trim();

  let filtered = comments;
  if (filterStatus !== 'all') filtered = filtered.filter((c) => c.status === filterStatus);
  if (q) {
    filtered = filtered.filter((c) =>
      normalize([c.author, c.school, c.text, c.interview?.title].join(' ')).includes(q),
    );
  }

  const approvedCount = comments.filter((c) => c.status === 'approved').length;
  const reviewCount = comments.length - approvedCount;

  const columns = [
    {
      key: 'author',
      label: 'Kullanıcı / Gönderen',
      render: (r) => `
        <div>
          <strong class="admin-table__title">${esc(r.author)}</strong>
          ${r.school ? `<span class="admin-person__sub">${esc(r.school)}</span>` : ''}
        </div>`,
    },
    {
      key: 'interview',
      label: 'İlgili İçerik',
      render: (r) => `<span class="admin-table__speaker">${esc(r.interview?.title || 'Genel Platform Geri Bildirimi')}</span>`,
    },
    {
      key: 'text',
      label: 'Yorum / Mesaj',
      render: (r) => `<p class="admin-comment-text">${esc(r.text)}</p>`,
    },
    {
      key: 'createdAt',
      label: 'Tarih',
      render: (r) => `<span class="admin-table__date">${formatDate(r.createdAt)}</span>`,
    },
    {
      key: 'status',
      label: 'Durum',
      render: (r) => (r.status === 'approved' ? Badge('Onaylı', 'success') : Badge('İncelemede', 'warning')),
    },
    {
      key: 'actions',
      label: 'İşlemler',
      render: (r) => `
        <div class="admin-table__actions">
          ${r.status === 'review'
            ? `<button class="btn btn--outline btn--xs btn--approve" type="button" data-comment-status="${esc(r.id)}" data-next-status="approved">Onayla</button>`
            : `<button class="btn btn--outline btn--xs" type="button" data-comment-status="${esc(r.id)}" data-next-status="review">Beklemeye Al</button>`}
          <button class="btn btn--outline btn--xs" type="button" data-remove-comment="${esc(r.id)}">Sil</button>
        </div>`,
    },
  ];

  return `
    <div class="admin-dashboard">
      ${renderMiniKpis([
        { label: 'Toplam Geri Bildirim', value: formatCount(comments.length), sub: comments.length ? 'Kayıtlı kullanıcı mesajı' : 'Henüz geri bildirim yok', icon: 'message', tone: 'primary' },
        { label: 'Onaylanan Yorumlar', value: formatCount(approvedCount), sub: 'Yayına uygun görülenler', icon: 'check-square', tone: 'success' },
        { label: 'İnceleme Bekleyen', value: formatCount(reviewCount), sub: 'Editör onayı bekliyor', icon: 'clock', tone: 'accent' },
      ])}
      <section class="card admin-table-card">
        <div class="card__body">
          <div class="admin-card-head">
            <div class="filter-bar__chips" role="group" aria-label="Yorum durumuna göre filtrele">
              ${Chip('Tümü', { active: filterStatus === 'all', value: 'all' })}
              ${Chip('İncelemede', { active: filterStatus === 'review', value: 'review' })}
              ${Chip('Onaylı', { active: filterStatus === 'approved', value: 'approved' })}
            </div>
            ${Button({ label: 'Geri Bildirim Ekle', variant: 'primary', size: 'sm', iconName: 'plus', attrs: 'data-action="new-comment"' })}
          </div>
          ${filtered.length
            ? DataTable({ columns, rows: filtered, caption: 'Yorumlar ve Geri Bildirimler' })
            : `<p class="admin-empty">${esc(q || filterStatus !== 'all' ? 'Seçili filtreye uygun yorum bulunamadı.' : 'Henüz kullanıcı yorumu veya geri bildirim bulunmuyor.')}</p>`}
        </div>
      </section>
    </div>`;
}

export function renderCommentModal(interviews = []) {
  return `
    <div class="modal-dialog card" role="dialog" aria-modal="true" aria-labelledby="admin-modal-title">
      <div class="modal-dialog__head">
        <h2 id="admin-modal-title">Geri Bildirim Kaydet</h2>
        <button class="icon-btn" type="button" aria-label="Pencereyi kapat" data-modal-close>${icon('x', { size: 20 })}</button>
      </div>
      <form class="admin-form" data-comment-form>
        <div class="admin-form__row">
          <div class="admin-form__field">
            <label for="cm-author">Kullanıcı / Gönderen Adı *</label>
            <input id="cm-author" name="author" type="text" required placeholder="Örn: Zeynep Demir">
          </div>
          <div class="admin-form__field">
            <label for="cm-school">Kurum / Eğitim veya Mesleki Durum</label>
            <input id="cm-school" name="school" type="text" placeholder="Örn: Üniversite • Bölüm veya kurum">
          </div>
        </div>
        <div class="admin-form__row">
          <div class="admin-form__field">
            <label for="cm-interview">İlgili Röportaj</label>
            <select id="cm-interview" name="interviewId">
              <option value="">Genel Platform Geri Bildirimi</option>
              ${interviews.map((i) => `<option value="${esc(i.id)}">${esc(i.title)}</option>`).join('')}
            </select>
          </div>
          <div class="admin-form__field">
            <label for="cm-status">Durum</label>
            <select id="cm-status" name="status">
              <option value="review">İncelemede</option>
              <option value="approved">Onaylı</option>
            </select>
          </div>
        </div>
        <div class="admin-form__field">
          <label for="cm-text">Yorum / Geri Bildirim Metni *</label>
          <textarea id="cm-text" name="text" rows="3" required placeholder="Kullanıcının sorusu veya geri bildirimi..."></textarea>
        </div>
        <div class="modal-dialog__foot">
          <button class="btn btn--outline" type="button" data-modal-close>İptal</button>
          <button class="btn btn--primary" type="submit">Kaydet</button>
        </div>
      </form>
    </div>`;
}

/* ==========================================================================
   7. RAPORLAR & ANALİTİK (#/admin/reports)
   ========================================================================== */
export function renderShareRanking(data, limit = 0) {
  const counts = data.admin?.shareCounts || {};
  const shared = databaseStatus().initialized;
  const ranked = data.views.interviews
    .filter((i) => i.status === 'published' && Number(counts[i.id]) > 0)
    .map((i) => ({ ...i, count: Number(counts[i.id]) }))
    .sort((a, b) => b.count - a.count || a.title.localeCompare(b.title, 'tr'));
  const rows = limit ? ranked.slice(0, limit) : ranked;
  const max = rows[0]?.count || 1;
  return `<section class="card admin-table-card" aria-labelledby="share-ranking-title">
    <div class="card__body">
      <h2 class="card__title" id="share-ranking-title">En Çok Paylaşılan Röportajlar</h2>
      <p class="admin-form__hint">${shared ? 'Ortak veritabanında' : 'Bu tarayıcıda'} tamamlanan paylaşım ve bağlantı kopyalama işlemleri sayılır.${data.hasRealData ? '' : ' Örnek videolar için yapılan işlemler de bu görünümde sayılır.'}</p>
      ${rows.length ? `<ol class="share-ranking">${rows.map((i, index) => `<li>
        <div class="share-ranking__head"><span>${index + 1}. <a href="#/roportaj/${esc(i.slug)}">${esc(i.title)}</a></span><strong>${formatCount(i.count)} paylaşım</strong></div>
        <div class="share-ranking__track"><span style="width:${i.count / max * 100}%"></span></div>
      </li>`).join('')}</ol>` : '<p class="share-ranking__empty">Henüz kayıtlı paylaşım yok. Bir röportajda Paylaş düğmesini kullanınca burada görünür.</p>'}
      ${limit && ranked.length > limit ? '<a class="link-btn" href="#/admin/reports">Tüm raporu gör</a>' : ''}
    </div>
  </section>`;
}

export function renderReportsSection(data, { renderKpiRow, computeMonthlyChart, computeSectorShare }) {
  const realInterviews = data.adminViews.interviews;
  const sectorTests = data.admin?.sectorTests || {};
  const professions = data.adminViews.professions || [];

  const sectorRows = data.sectors.map((s) => {
    const sectorVids = realInterviews.filter((i) => i.sector?.id === s.id);
    const published = sectorVids.filter((i) => i.status === 'published');
    const review = sectorVids.length - published.length;
    const views = published.reduce((sum, i) => sum + (Number(i.views) || 0), 0);
    const tests = Number(sectorTests[s.id]) || 0;
    const profCount = professions.filter((p) => p.sectorId === s.id).length;
    return {
      sector: s.name,
      profCount,
      publishedCount: published.length,
      reviewCount: review,
      views,
      tests,
    };
  });

  const columns = [
    { key: 'sector', label: 'Sektör', render: (r) => `<strong class="admin-table__title">${esc(r.sector)}</strong>` },
    { key: 'profCount', label: 'Tanımlı Meslek', render: (r) => String(r.profCount) },
    { key: 'publishedCount', label: 'Yayındaki Video', render: (r) => Badge(String(r.publishedCount), r.publishedCount > 0 ? 'success' : 'neutral') },
    { key: 'reviewCount', label: 'İncelemede', render: (r) => Badge(String(r.reviewCount), r.reviewCount > 0 ? 'warning' : 'neutral') },
    { key: 'views', label: 'Gerçek İzlenme', render: (r) => `<span class="admin-table__views">${formatCount(r.views)}</span>` },
    { key: 'tests', label: 'Test Eşleşmesi', render: (r) => `<span class="admin-table__views">${formatCount(r.tests)}</span>` },
  ];

  return `
    <div class="admin-dashboard">
      <section class="card">
        <div class="card__body admin-report-bar">
          <div>
            <h2 class="card__title">Platform Performans Raporu</h2>
            <p class="admin-form__hint">Tüm metrikler yalnızca doğrulanmış gerçek kayıtlardan üretilir (örnek veriler dahil edilmez).</p>
          </div>
          <div class="admin-card-head__actions">
            ${Button({ label: 'CSV Raporu İndir', variant: 'outline', size: 'sm', iconName: 'bar-chart', attrs: 'data-action="export-csv"' })}
            ${Button({ label: 'JSON Yedeği İndir', variant: 'primary', size: 'sm', iconName: 'check-square', attrs: 'data-action="export-json"' })}
          </div>
        </div>
      </section>

      ${renderKpiRow(data)}
      ${renderShareRanking(data)}

      <div class="admin-charts">
        ${ChartCard({ title: 'Aylık İzlenme ve Kariyer Testi Etkileşimi', kind: 'line', chartData: computeMonthlyChart(data) })}
        ${ChartCard({ title: 'En Çok İlgi Gören Sektörler', kind: 'donut', segments: computeSectorShare(data) })}
      </div>

      <section class="card admin-table-card">
        <div class="card__body">
          <div class="admin-card-head">
            <h2 class="card__title">Sektör Bazlı Dağılım Tablosu</h2>
          </div>
          ${DataTable({ columns, rows: sectorRows, caption: 'Sektör Bazlı Performans Tablosu' })}
        </div>
      </section>
    </div>`;
}

/* ==========================================================================
   8. SİSTEM AYARLARI (#/admin/settings)
   ========================================================================== */
export function renderSettingsSection(data, savedNotice = false) {
  const user = data.admin?.user ?? { name: '', role: '', initials: '' };
  const isReal = Boolean(data.hasRealData);
  const db = databaseStatus();

  return `
    <div class="admin-dashboard">
      <section class="card">
        <div class="card__body">
          <h2 class="card__title">Supabase Bağlantısı</h2>
          <p class="admin-form__hint">${db.enabled
            ? db.initialized ? 'Ortak veritabanı etkin. Güncel kayıtları görmek için sayfayı yenileyebilirsiniz.'
              : 'Veritabanı bağlı. Bu tarayıcıdaki röportaj, kullanıcı, yorum ve diğer kayıtları ortak veritabanına aktarmak için aşağıdaki düğmeyi kullanın.'
            : 'Şu anda yerel moddasınız. Supabase ile başlatmak için proje klasöründeki Supabase-ile-Baslat.command dosyasını açın.'}</p>
          ${db.enabled && !db.initialized ? '<button class="btn btn--primary" type="button" data-db-initialize>Yerel kayıtları Supabase’e aktar</button>' : ''}
          ${db.error ? `<p role="alert">${esc(db.error)}</p>` : ''}
        </div>
      </section>
      <div class="admin-settings-grid">
        <section class="card">
          <div class="card__body">
            <div class="admin-card-head">
              <h2 class="card__title">Yönetici Profil Bilgileri</h2>
              ${savedNotice ? Badge('Değişiklikler Kaydedildi', 'success') : ''}
            </div>
            <form class="admin-form admin-form--inline" data-settings-form>
              <div class="admin-form__field">
                <label for="set-name">Yönetici Adı Soyadı *</label>
                <input id="set-name" name="name" type="text" required value="${esc(user.name)}">
              </div>
              <div class="admin-form__field">
                <label for="set-role">Görev / Ünvan *</label>
                <input id="set-role" name="role" type="text" required value="${esc(user.role)}">
              </div>
              <div class="admin-form__field">
                <label for="set-init">Avatar Baş Harfleri (En fazla 3 karakter)</label>
                <input id="set-init" name="initials" type="text" maxlength="3" value="${esc(user.initials)}">
              </div>
              <div>
                <button class="btn btn--primary" type="submit">Profili Güncelle</button>
              </div>
            </form>
          </div>
        </section>

        <section class="card">
          <div class="card__body">
            <div class="admin-card-head">
              <h2 class="card__title">Veri Mimarisi & Sistem Durumu</h2>
              ${isReal ? Badge('Gerçek Veri Modu (Kilitli)', 'success') : Badge('Başlangıç Modu', 'warning')}
            </div>
            <dl class="admin-status-list">
              <div class="admin-status-list__row">
                <dt>Başlangıç Bayrağı (<code>hasRealData</code>)</dt>
                <dd><code>${String(isReal)}</code></dd>
              </div>
              <div class="admin-status-list__row">
                <dt>Kayıtlı Gerçek Röportaj</dt>
                <dd><strong>${data.adminViews.interviews.length}</strong></dd>
              </div>
              <div class="admin-status-list__row">
                <dt>Kayıtlı Konuşmacı / Uzman</dt>
                <dd><strong>${(data.adminViews.speakers || []).length}</strong></dd>
              </div>
              <div class="admin-status-list__row">
                <dt>Kayıtlı Kullanıcı & Kurum</dt>
                <dd><strong>${(data.adminViews.students || []).length}</strong></dd>
              </div>
              <div class="admin-status-list__row">
                <dt>Planlanan Canlı Yayın</dt>
                <dd><strong>${data.adminViews.liveStreams.length}</strong></dd>
              </div>
              <div class="admin-status-list__row">
                <dt>Kullanıcı Geri Bildirimi</dt>
                <dd><strong>${(data.adminViews.comments || []).length}</strong></dd>
              </div>
            </dl>
            <p class="admin-form__hint" style="margin-top:var(--space-4)">
              ${isReal
                ? 'İlk gerçek röportaj yayımlandı. Örnek röportajlar artık gösterilmiyor.'
                : 'İlk gerçek röportaj yayımlanana kadar örnek röportajlar gösterilir. İncelemedeki kayıtlar yönetici panelinde saklanır.'}
            </p>
            <div style="margin-top:var(--space-4)">
              ${Button({ label: 'Gerçek Veri Yedeğini İndir (JSON)', variant: 'outline', size: 'sm', iconName: 'check-square', attrs: 'data-action="export-json"' })}
            </div>
          </div>
        </section>
      </div>
    </div>`;
}

/* ==========================================================================
   9. ÜST BAR BİLDİRİMLER PENCERESİ
   ========================================================================== */
export function renderNotificationsModal(data) {
  const pendingVideos = data.adminViews.interviews.filter((i) => i.status === 'review');
  const pendingComments = (data.adminViews.comments || []).filter((c) => c.status === 'review');
  const upcomingLives = data.adminViews.liveStreams.filter((l) => l.status !== 'ended');

  const items = [];
  if (pendingVideos.length) {
    items.push({
      tone: 'accent',
      icon: 'video',
      title: `${pendingVideos.length} röportaj yayına onay bekliyor`,
      sub: pendingVideos.map((v) => v.title).slice(0, 2).join(' • '),
      href: '#/admin/interviews',
    });
  }
  if (pendingComments.length) {
    items.push({
      tone: 'primary',
      icon: 'message',
      title: `${pendingComments.length} kullanıcı geri bildirimi inceleme bekliyor`,
      sub: 'Yorumlar & Geri Bildirimler modülünden onaylayabilirsiniz.',
      href: '#/admin/comments',
    });
  }
  if (upcomingLives.length) {
    items.push({
      tone: 'success',
      icon: 'radio',
      title: `${upcomingLives.length} aktif / planlanmış canlı yayın bulunuyor`,
      sub: upcomingLives[0].title,
      href: '#/admin/live',
    });
  }

  return `
    <div class="modal-dialog card" role="dialog" aria-modal="true" aria-labelledby="admin-modal-title">
      <div class="modal-dialog__head">
        <h2 id="admin-modal-title">Yönetim Bildirimleri</h2>
        <button class="icon-btn" type="button" aria-label="Pencereyi kapat" data-modal-close>${icon('x', { size: 20 })}</button>
      </div>
      <div class="analytics-body">
        ${items.length
          ? `<ul class="event-list">
               ${items
                 .map(
                   (it) => `
                 <li>
                   <a class="event-item admin-notif-link" href="${esc(it.href)}" data-modal-close>
                     <span class="event-item__icon event-item__icon--${esc(it.tone)}">${icon(it.icon, { size: 18 })}</span>
                     <div class="event-item__body">
                       <strong>${esc(it.title)}</strong>
                       <span>${esc(it.sub)}</span>
                     </div>
                   </a>
                 </li>`,
                 )
                 .join('')}
             </ul>`
          : `<p class="admin-empty">Şu anda onay bekleyen işlem veya yeni bildirim bulunmuyor.</p>`}
      </div>
      <div class="modal-dialog__foot">
        <button class="btn btn--outline" type="button" data-modal-close>Kapat</button>
      </div>
    </div>`;
}

/** Tarayıcı üzerinden gerçek CSV veya JSON raporu indirir. */
export function triggerDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildInterviewsCsv(data) {
  const rows = data.adminViews.interviews;
  const header = ['ID', 'Baslik', 'Konusmaci', 'Meslek', 'Sektor', 'Sure_Dk', 'Izlenme', 'Durum', 'Tarih', 'YouTube_URL'];
  const escCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const lines = [
    header.join(','),
    ...rows.map((r) =>
      [
        r.id,
        r.title,
        r.speaker?.name ?? '',
        r.profession?.name ?? '',
        r.sector?.name ?? '',
        r.durationMin,
        r.views,
        r.status,
        r.publishedAt,
        r.videoUrl ?? '',
      ]
        .map(escCsv)
        .join(','),
    ),
  ];
  return '\uFEFF' + lines.join('\r\n');
}
