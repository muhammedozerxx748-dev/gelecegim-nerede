import { esc, formatDuration, formatViews, formatDate, formatClock, initials } from '../utils.js?v=46a065a8b77b';
import { icon } from '../assets/icons.js?v=46a065a8b77b';
import { Button } from '../components/Button.js?v=46a065a8b77b';
import { Badge } from '../components/Badge.js?v=46a065a8b77b';
import { InterviewCard } from '../components/Card.js?v=46a065a8b77b';
import { VideoPlayer, buildChapters, mountVideoPlayer } from '../components/VideoPlayer.js?v=46a065a8b77b';
import { getRelatedInterviews } from '../data/queries.js?v=46a065a8b77b';
import { recordInterviewView } from '../data/index.js?v=46a065a8b77b';
import { ShareInterview, shareInterviewFromButton } from '../components/ShareInterview.js?v=46a065a8b77b';

export default {
  title: 'Röportaj Detayı',
  pageTitle: ({ data, params }) => {
    const item = data.views.interviews.find((i) => i.slug === params.slug);
    return item ? `${item.title} • ${item.speaker.name}` : 'Röportaj Bulunamadı';
  },

  render({ data, params }) {
    const interview = data.views.interviews.find((i) => i.slug === params.slug && i.status === 'published');
    if (!interview) {
      return `
        <div class="container empty-page">
          <div class="card empty-page__box">
            <p class="stub__eyebrow">Röportaj Detayı</p>
            <h1>Röportaj bulunamadı</h1>
            <p>Aradığın röportaj yayında değil veya adresi değişmiş olabilir.</p>
            <div class="empty-page__actions">
              ${Button({ label: 'Keşfet Ana Ekranına Dön', variant: 'primary', href: '#/' })}
              ${Button({ label: 'Meslekleri İncele', variant: 'outline', href: '#/alan' })}
            </div>
          </div>
        </div>`;
    }

    const { speaker, profession, sector } = interview;
    const chapters = buildChapters(interview);
    const related = getRelatedInterviews(data.views.interviews, interview, 4);
    const accent = sector?.colorToken ? `var(${sector.colorToken})` : 'var(--brand-blue)';

    return `
      <div class="container interview-detail">
        <nav class="breadcrumb" aria-label="Sayfa yolu">
          <a class="breadcrumb__back" href="#/roportajlar">${icon('arrow-left', { size: 16 })}Röportajlar</a>
          <span aria-hidden="true">/</span>
          <a href="#/roportajlar?sektor=${esc(sector.id)}">${esc(sector.name)}</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">${esc(interview.title)}</span>
        </nav>

        <div class="interview-detail__layout">
          <div class="interview-detail__main">
            ${VideoPlayer({ interview, variant: 'detail' })}

            <header class="interview-header card">
              <div class="interview-header__badges">
                <a class="badge badge--primary badge-link" href="#/alan/${esc(profession.slug)}">
                  ${icon('briefcase', { size: 14 })}${esc(profession.name)}
                </a>
                <a class="badge badge-link" href="#/alan?sektor=${esc(sector.id)}">
                  ${esc(sector.name)}
                </a>
                ${interview.featured ? Badge('Öne Çıkan Röportaj', 'accent') : ''}
              </div>

              <div class="interview-header__heading">
                <h1 class="interview-header__title">${esc(interview.title)}</h1>
                ${ShareInterview(interview)}
              </div>
              ${interview.id.startsWith('r-real-') ? '<p class="admin-form__hint">Bu kayıt tarayıcıya özeldir. Bağlantı başka bir cihazda açılmayabilir.</p>' : ''}

              <ul class="interview-meta" aria-label="Röportaj bilgileri">
                <li>${icon('clock', { size: 16 })}<span>${formatDuration(interview.durationMin)}</span></li>
                <li>${icon('eye', { size: 16 })}<span data-interview-views>${formatViews(interview.views)} İzlenme</span></li>
                <li>${icon('calendar', { size: 16 })}<span>${formatDate(interview.publishedAt)}</span></li>
              </ul>

              <p class="interview-header__desc">${esc(interview.description)}</p>
              <a class="link-btn" href="#/geri-bildirim?roportaj=${encodeURIComponent(interview.id)}">Bu röportaj hakkında geri bildirim ver</a>

              <div class="chapters">
                <h2 class="chapters__title">Röportaj Bölümleri</h2>
                <div class="chapters__list" role="group" aria-label="Video bölümlerine atla">
                  ${chapters.map((ch) => `
                    <button class="chapter-btn${ch.index === 0 ? ' is-active' : ''}" type="button"
                      data-chapter-seek="${ch.seconds}" data-chapter-index="${ch.index}" aria-current="${ch.index === 0}" ${interview.videoUrl ? '' : 'disabled'}>
                      <span class="chapter-btn__time">${formatClock(ch.seconds)}</span>
                      <span class="chapter-btn__label">${esc(ch.title)}</span>
                      ${icon('play', { size: 14 })}
                    </button>`).join('')}
                </div>
              </div>
            </header>
          </div>

          <aside class="interview-detail__aside" aria-label="Konuşmacı ve meslek bilgisi">
            <section class="card speaker-card" style="--speaker-accent:${esc(accent)}">
              <p class="speaker-card__eyebrow">Konuşmacı Bilgisi</p>
              <div class="speaker-card__head">
                <span class="speaker-card__avatar" aria-hidden="true">${esc(initials(speaker.name))}</span>
                <div>
                  <h2 class="speaker-card__name">${esc(speaker.name)}</h2>
                  <p class="speaker-card__role">${esc(speaker.title)}</p>
                  <p class="speaker-card__org">${esc(speaker.organization)}</p>
                </div>
              </div>
              <p class="speaker-card__bio">${esc(speaker.bio)}</p>
            </section>

            <section class="card role-spotlight">
              <div class="role-spotlight__head">
                <span class="role-spotlight__icon" style="background:${esc(accent)}">${icon(sector.icon || 'briefcase', { size: 20 })}</span>
                <div>
                  <p class="role-spotlight__eyebrow">İlgili Meslek</p>
                  <h2 class="role-spotlight__title">${esc(profession.name)}</h2>
                </div>
              </div>
              <p class="role-spotlight__text">${esc(profession.summary)}</p>
              <ul class="tag-row" aria-label="Meslek etiketleri">
                ${profession.tags.map((t) => `<li class="tag-pill">${esc(t)}</li>`).join('')}
              </ul>
              <div class="role-spotlight__actions">
                ${Button({ label: 'Meslek Detayını İncele', variant: 'outline', href: `#/alan/${profession.slug}`, iconName: 'arrow-right' })}
                ${Button({ label: 'Bu Alan Bana Uyar mı?', variant: 'accent', href: '#/test', iconName: 'compass' })}
              </div>
            </section>
          </aside>
        </div>

        <section class="related-section" aria-labelledby="related-heading">
          <div class="section-head">
            <h2 id="related-heading">Benzer Kariyer Röportajları</h2>
            <a class="link-btn" href="#/roportajlar">Tüm Röportajlar${icon('arrow-right', { size: 16 })}</a>
          </div>
          <div class="interview-grid">
            ${related.length
              ? related.map(InterviewCard).join('')
              : `<div class="card empty-state"><strong>Henüz başka yayında röportaj bulunmuyor</strong><p>Yeni kariyer röportajları eklendikçe benzer içerikler burada listelenecek.</p></div>`}
          </div>
        </section>
      </div>`;
  },

  mount(root, { data, params }) {
    const interview = data.views.interviews.find((i) => i.slug === params.slug && i.status === 'published');
    const onShare = (event) => {
      const button = event.target.closest('[data-share-interview]');
      if (button) void shareInterviewFromButton(button);
    };
    root.addEventListener('click', onShare);
    const cleanupPlayer = mountVideoPlayer(root, interview, {
      onFirstPlay: () => {
        if (!interview) return;
        const updatedViews = recordInterviewView(interview.id);
        if (updatedViews !== null) {
          const viewsEl = root.querySelector('[data-interview-views]');
          if (viewsEl) viewsEl.textContent = `${formatViews(updatedViews)} İzlenme`;
        }
      },
    });
    return () => {
      root.removeEventListener('click', onShare);
      cleanupPlayer?.();
    };
  },
};
