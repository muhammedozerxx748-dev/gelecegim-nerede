import { esc, formatViews } from '../utils.js?v=a516e823d8f8';

/** Noktalar arasından aşma yapmayan yumuşak kübik Bezier yolu üretir. */
function smoothPath(points) {
  if (!points.length) return '';
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const dx = (p1.x - p0.x) * 0.42;
    d += ` C ${(p0.x + dx).toFixed(1)} ${p0.y.toFixed(1)}, ${(p1.x - dx).toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

/** Verinin tepe değerine göre okunaklı üst sınır ve 5 Y-ekseni adımı üretir. */
function buildYTicks(rawMax) {
  const roughStep = Math.max(1, rawMax / 4);
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const step = [1, 2, 5, 10].find((n) => n * magnitude >= roughStep) * magnitude;
  const maxY = step * 4;
  return {
    maxY,
    yTicks: [1, 0.75, 0.5, 0.25, 0].map((ratio) => {
      const value = Math.round(maxY * ratio);
      return { value, label: rawMax <= 0 && value > 0 ? '—' : formatViews(value) };
    }),
  };
}

function renderLineChart(chart) {
  const months = chart?.months ?? ['Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  const series = chart?.series ?? [
    { key: 'views', label: 'Video İzlenme', colorToken: '--brand-blue', values: [0, 0, 0, 0, 0, 0] },
    { key: 'tests', label: 'Test Çözme', colorToken: '--brand-coral', values: [0, 0, 0, 0, 0, 0] },
  ];
  const peak = Math.max(0, ...series.flatMap((s) => s.values));
  const { maxY, yTicks } = buildYTicks(peak);

  const left = 50;
  const right = 602;
  const top = 16;
  const bottom = 184;
  const plotW = right - left;
  const plotH = bottom - top;

  const yPos = (val) => bottom - (Math.min(maxY, Math.max(0, val)) / maxY) * plotH;
  const xPos = (i) => left + (i / Math.max(1, months.length - 1)) * plotW;

  const defs = series
    .map(
      (s) => `
      <linearGradient id="line-grad-${esc(s.key)}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="var(${esc(s.colorToken)})" stop-opacity="0.18"/>
        <stop offset="100%" stop-color="var(${esc(s.colorToken)})" stop-opacity="0"/>
      </linearGradient>`,
    )
    .join('');

  const grid = yTicks
    .map((t) => {
      const y = yPos(t.value).toFixed(1);
      return `
        <line x1="${left}" y1="${y}" x2="${right}" y2="${y}" class="line-chart__grid"/>
        <text x="${left - 10}" y="${(Number(y) + 4).toFixed(1)}" text-anchor="end" class="line-chart__label">${esc(t.label)}</text>`;
    })
    .join('');

  const xLabels = months
    .map((m, i) => `<text x="${xPos(i).toFixed(1)}" y="${bottom + 24}" text-anchor="middle" class="line-chart__label">${esc(m)}</text>`)
    .join('');

  const paths = series
    .map((s) => {
      const pts = s.values.map((v, i) => ({ x: xPos(i), y: yPos(v), val: v, month: months[i] }));
      const line = smoothPath(pts);
      const area = `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${bottom} L ${pts[0].x.toFixed(1)} ${bottom} Z`;
      const dots = pts
        .map(
          (p) => `
          <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="var(--color-surface)" stroke="var(${esc(s.colorToken)})" stroke-width="2.5">
            <title>${esc(p.month)} • ${esc(s.label)}: ${formatViews(p.val)}</title>
          </circle>`,
        )
        .join('');
      return `
        <path d="${area}" fill="url(#line-grad-${esc(s.key)})"/>
        <path d="${line}" fill="none" stroke="var(${esc(s.colorToken)})" stroke-width="2.6" stroke-linecap="round"/>
        ${dots}`;
    })
    .join('');

  return `
    <div class="line-chart">
      <svg viewBox="0 0 620 218" role="img" aria-label="Aylık izlenme ve kariyer testi etkileşimi çizgi grafiği">
        <defs>${defs}</defs>
        ${grid}
        ${xLabels}
        ${paths}
      </svg>
    </div>`;
}

function renderDonutChart(segments = []) {
  const r = 54;
  const c = 2 * Math.PI * r;
  const gap = 3.2;
  const totalPct = segments.reduce((acc, s) => acc + (s.percent || 0), 0);
  let offset = 0;

  const arcs =
    totalPct <= 0
      ? `<circle cx="80" cy="80" r="${r}" fill="none" stroke="var(--color-border)" stroke-width="24"/>`
      : segments
          .filter((seg) => seg.percent > 0)
          .map((seg) => {
            const slice = (seg.percent / 100) * c;
            const draw = Math.max(2, slice - gap);
            const circle = `
              <circle cx="80" cy="80" r="${r}" fill="none"
                stroke="var(${esc(seg.colorToken)})" stroke-width="24"
                stroke-dasharray="${draw.toFixed(2)} ${c.toFixed(2)}"
                stroke-dashoffset="${(-offset).toFixed(2)}">
                <title>${esc(seg.label)}: %${seg.percent}</title>
              </circle>`;
            offset += slice;
            return circle;
          })
          .join('');

  const bars = segments
    .map(
      (seg) => `
      <li class="donut-list__item">
        <div class="donut-list__head">
          <span>${esc(seg.label)}</span>
          <strong>%${seg.percent}</strong>
        </div>
        <div class="donut-list__track">
          <span style="width:${Math.min(100, seg.percent)}%;background:var(${esc(seg.colorToken)})"></span>
        </div>
      </li>`,
    )
    .join('');

  return `
    <div class="donut-layout">
      <svg class="donut-svg" viewBox="0 0 160 160" width="160" height="160" role="img" aria-label="Sektör dağılımı halka grafiği">
        <g transform="rotate(-90 80 80)">${arcs}</g>
      </svg>
      <ul class="donut-list">${bars || '<li class="donut-list__empty">Henüz sektör verisi yok</li>'}</ul>
    </div>`;
}

/**
 * Grafik kartı bileşeni (Ek 3).
 * Veriler doğrudan mevcut JSON kayıtlarından hesaplanarak geçirilir (sahte sabit içermez).
 */
export function ChartCard({ title, kind = 'line', chartData = null, segments = [], legend = null } = {}) {
  if (kind === 'donut') {
    return `
      <section class="card chart-card" data-chart="donut">
        <div class="card__body">
          <div class="chart-card__head"><h2 class="card__title">${esc(title)}</h2></div>
          ${renderDonutChart(segments)}
        </div>
      </section>`;
  }

  const series = chartData?.series ?? [];
  const legendItems = legend
    ? legend.map((l) => ({ label: l.label, colorToken: l.tone === 'accent' ? '--brand-coral' : '--brand-blue' }))
    : series.map((s) => ({ label: s.label, colorToken: s.colorToken }));

  const legendHtml = legendItems
    .map(
      (l) => `
      <span class="chart-legend__item">
        <span class="chart-legend__dot" style="background:var(${esc(l.colorToken)})"></span>
        ${esc(l.label)}
      </span>`,
    )
    .join('');

  return `
    <section class="card chart-card" data-chart="line">
      <div class="card__body">
        <div class="chart-card__head">
          <h2 class="card__title">${esc(title)}</h2>
          <div class="chart-legend">${legendHtml}</div>
        </div>
        ${renderLineChart(chartData)}
      </div>
    </section>`;
}
