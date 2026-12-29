import { esc, formatViews, formatDate } from '../utils.js?v=46a065a8b77b';
import { Logo } from '../components/Logo.js?v=46a065a8b77b';
import { Button } from '../components/Button.js?v=46a065a8b77b';
import { Badge, Chip } from '../components/Badge.js?v=46a065a8b77b';
import { Card, InterviewCard } from '../components/Card.js?v=46a065a8b77b';
import { VideoPlayer } from '../components/VideoPlayer.js?v=46a065a8b77b';
import { ChartCard } from '../components/ChartCard.js?v=46a065a8b77b';
import { DataTable } from '../components/DataTable.js?v=46a065a8b77b';

const SWATCHES = [
  ['Koyu Lacivert (Dominant)', '--brand-navy', '#0F172A'],
  ['Ana Mavi (Birincil)', '--brand-blue', '#2563EB'],
  ['Mercan / Kırmızı (İkincil)', '--brand-coral', '#F43F5E'],
  ['Turkuaz / Yeşil (Durum)', '--brand-teal', '#0D9488'],
];

/** GELİŞTİRİCİ SAYFASI (#/stil) — tokenlar ve ortak bileşenler için görsel kontrol. Gerekirse silinebilir. */
export default {
  title: 'Stil Rehberi',
  render: ({ data }) => {
    const interviews = data.views.interviews;
    const columns = [
      { key: 'title', label: 'Röportaj Başlığı' },
      { key: 'speaker', label: 'Konuşmacı', render: (r) => esc(r.speaker.name) },
      { key: 'sector', label: 'Kategori', render: (r) => esc(r.sector.name) },
      { key: 'publishedAt', label: 'Tarih', render: (r) => formatDate(r.publishedAt) },
      { key: 'views', label: 'İzlenme', render: (r) => (r.views ? formatViews(r.views) : '—') },
      { key: 'status', label: 'Durum', render: (r) => (r.status === 'published' ? Badge('Yayında', 'success') : Badge('İncelemede', 'warning')) },
    ];
    return `
      <div class="container">
        <p class="stub__eyebrow">Geliştirici sayfası</p>
        <h1>Stil Rehberi</h1>

        <section class="sg-section"><h2>Renk tokenları</h2>
          <div class="sg-swatches">${SWATCHES.map(([name, token, hex]) => `
            <div class="card sg-swatch"><div class="sg-swatch__color" style="background:var(${token})"></div>
              <div class="sg-swatch__meta"><strong>${esc(name)}</strong><code>${esc(token)} · ${esc(hex)}</code></div></div>`).join('')}
          </div></section>

        <section class="sg-section"><h2>Logo</h2>
          <div class="sg-row">
            <div class="card card__body">${Logo({ variant: 'light' })}</div>
            <div class="sg-dark">${Logo({ variant: 'dark' })}</div>
            <img src="src/assets/favicon.svg" alt="Mobil ikon / favicon" width="64" height="64">
          </div></section>

        <section class="sg-section"><h2>Tipografi</h2>
          <h1>Geleceğini Keşfetmeye Hazır Mısın?</h1>
          <h2 style="margin-top:.5rem">Öne Çıkan Kariyer Röportajları</h2>
          <p style="margin-top:.5rem;color:var(--color-text-soft)">Hayalindeki mesleği uzmanlarından dinle, kendi yolunu çiz ve geleceğine yön ver.</p></section>

        <section class="sg-section"><h2>Butonlar, rozetler, çipler</h2>
          <div class="sg-row">
            ${Button({ label: 'Hemen Keşfet', variant: 'primary' })}
            ${Button({ label: 'Kariyer Testine Başla', variant: 'accent', iconName: 'compass' })}
            ${Button({ label: 'Röportajları İzle', variant: 'primary', iconName: 'play' })}
            ${Button({ label: 'Tamamla', variant: 'success' })}
            ${Button({ label: 'Düzenle', variant: 'outline', size: 'sm' })}
            ${Button({ label: 'Giriş Yap', variant: 'ghost' })}
          </div>
          <div class="sg-row" style="margin-top:1rem">
            ${Badge('Yayında', 'success')} ${Badge('İncelemede', 'warning')} ${Badge('Yazılım & Teknoloji', 'primary')} ${Badge('Canlı', 'accent')} ${Badge('Nötr')}
          </div>
          <div class="sg-row" style="margin-top:1rem">
            ${Chip('Tüm Meslekler', { active: true })} ${Chip('Yazılım & Teknoloji')} ${Chip('Tıp & Sağlık')} ${Chip('Hukuk')}
          </div></section>

        <section class="sg-section"><h2>Röportaj kartları</h2>
          <div class="sg-cards">${(interviews.some((i) => i.featured) ? interviews.filter((i) => i.featured) : interviews).slice(0, 4).map(InterviewCard).join('')}</div></section>

        <section class="sg-section"><h2>Video oynatıcı</h2>
          <div style="max-width:640px">${VideoPlayer({ interview: interviews.find((i) => i.hero) ?? interviews[0] ?? null })}</div></section>

        <section class="sg-section"><h2>Kart, grafik, tablo</h2>
          <div class="sg-cards">
            ${Card({ title: 'Örnek kart', body: '<p style="color:var(--color-text-soft)">Genel amaçlı kart kabı.</p>' })}
            ${ChartCard({ title: 'Aylık İzlenme', kind: 'line', legend: [{ label: 'Video İzlenme', tone: 'primary' }, { label: 'Test Çözme', tone: 'accent' }] })}
            ${ChartCard({ title: 'En Çok İlgi Gören Sektörler', kind: 'donut' })}
          </div>
          <div class="card" style="margin-top:1.25rem">${DataTable({ columns, rows: interviews, caption: 'Röportaj listesi' })}</div></section>
      </div>`;
  },
};
