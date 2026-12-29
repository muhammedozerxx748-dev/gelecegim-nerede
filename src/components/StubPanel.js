import { esc } from '../utils.js?v=46a065a8b77b';

/** Adım 0 sayfa iskeleti: sayfanın hangi adımda hangi bölümlerle dolacağını gösterir. */
export function StubPanel({ eyebrow, title, description, slots = [], extra = '' }) {
  return `
    <section class="container stub">
      <p class="stub__eyebrow">${esc(eyebrow)}</p>
      <h1>${esc(title)}</h1>
      <p class="stub__desc">${esc(description)}</p>
      ${slots.length ? `<ul class="stub__slots">${slots.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
      ${extra}
    </section>`;
}

/** Veri katmanının bağlandığını gösteren küçük özet. */
export function DataSummary(data) {
  const stats = [
    ['Röportaj', data.interviews.length],
    ['Meslek', data.professions.length],
    ['Sektör', data.sectors.length],
    ['Konuşmacı', data.speakers.length],
    ['Canlı yayın', data.liveStreams.length],
  ];
  return `<div class="stub__summary" aria-label="Yüklenen mock veri">${stats
    .map(([label, n]) => `<div class="card stub__stat"><strong>${n}</strong><span>${esc(label)}</span></div>`)
    .join('')}</div>`;
}
