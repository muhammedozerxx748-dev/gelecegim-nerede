import { esc, formatViews, formatDuration } from '../utils.js?v=a516e823d8f8';
import { icon } from '../assets/icons.js?v=a516e823d8f8';
import { Badge } from './Badge.js?v=a516e823d8f8';

/** Genel amaçlı kart kabı. */
export function Card({ title = '', body = '', className = '' } = {}) {
  return `
    <section class="card ${esc(className)}">
      <div class="card__body">
        ${title ? `<h2 class="card__title">${esc(title)}</h2>` : ''}
        ${body}
      </div>
    </section>`;
}

/** Röportaj başlığı, konuşmacı, meslek ve kapak görseli. */
export function InterviewCard(interview) {
  const { profession, speaker, sector } = interview;
  const accent = sector?.colorToken ? `var(${sector.colorToken})` : 'var(--brand-blue)';
  const title = interview.title || profession.name;
  const visual = interview.thumbnail
    ? `<img class="interview-card__img" src="${esc(interview.thumbnail)}" alt="" loading="lazy">`
    : `<span class="interview-card__art" aria-hidden="true">${icon(sector?.icon || 'briefcase', { size: 54 })}</span>`;
  return `
    <article class="interview-card" style="--card-accent:${esc(accent)}">
      <a class="interview-card__link" href="#/roportaj/${esc(interview.slug)}" aria-label="${esc(title)} — ${esc(speaker.name)} röportajını incele">
        <div class="interview-card__media">
          ${visual}
          <span class="interview-card__badge">${Badge(sector?.name ?? '', 'glass')}</span>
          <span class="interview-card__play" aria-hidden="true">${icon('play')}</span>
        </div>
        <div class="interview-card__info">
          <h3 class="interview-card__title">${esc(title)}</h3>
          <p class="interview-card__speaker">${esc(speaker.name)} · ${esc(profession.name)}</p>
          <p class="interview-card__meta">${icon('clock', { size: 14 })}${formatDuration(interview.durationMin)} <span aria-hidden="true">·</span> ${icon('eye', { size: 14 })}${formatViews(interview.views)} izlenme</p>
        </div>
      </a>
    </article>`;
}

/**
 * Meslek kartı (Adım 2 — Meslekler sekmesi):
 * Sektör rozeti & ikonu, meslek adı, kısa açıklama, yetkinlik etiketleri,
 * kısa meslek detayına (#/alan/:slug) ve varsa doğrudan röportaja (#/roportaj/:slug) bağlantı.
 */
export function ProfessionCard(profession) {
  const { sector, interviews = [] } = profession;
  const accent = sector?.colorToken ? `var(${sector.colorToken})` : 'var(--brand-blue)';
  const primaryInterview = interviews[0] ?? null;

  return `
    <article class="card profession-card" style="--prof-accent:${esc(accent)}">
      <div class="profession-card__top">
        <span class="profession-card__icon">${icon(sector?.icon || 'briefcase', { size: 22 })}</span>
        ${Badge(sector?.name ?? '', 'neutral')}
      </div>
      <h3 class="profession-card__title">
        <a href="#/alan/${esc(profession.slug)}">${esc(profession.name)}</a>
      </h3>
      <p class="profession-card__summary">${esc(profession.summary)}</p>
      <ul class="profession-card__tags" aria-label="Öne çıkan yetkinlikler">
        ${profession.tags.map((t) => `<li class="profession-card__tag">${esc(t)}</li>`).join('')}
      </ul>
      <div class="profession-card__footer">
        <a class="btn btn--outline btn--sm" href="#/alan/${esc(profession.slug)}">Meslek Detayı</a>
        ${primaryInterview
          ? `<a class="btn btn--primary btn--sm" href="#/roportaj/${esc(primaryInterview.slug)}">${icon('play', { size: 14 })}Röportajı İzle</a>`
          : `<span class="badge">Röportaj Hazırlanıyor</span>`}
      </div>
    </article>`;
}
