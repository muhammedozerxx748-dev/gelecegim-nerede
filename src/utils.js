/** Ortak yardımcılar */

export const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function formatViews(n) {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1).replace(/\.0$/, '')}K`;
  return String(n);
}

/** 48250 → "48,250" (Ek 3 KPI biçimi) */
export const formatCount = (n) => new Intl.NumberFormat('en-US').format(Number(n) || 0);

export const formatDuration = (min) => `${min} dk`;

/** 754 → "12:34" */
export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** "Dr. Elif Kaya" → "EK" (unvanlar atlanır) */
export function initials(name) {
  const parts = String(name).replace(/\b(?:Dr|Doç|Prof)\.\s*/gi, '').trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toLocaleUpperCase('tr');
}

/** Yerel takvime göre YYYY-MM-DD üretir (UTC saat farkı nedeniyle gün kaymasını önler). */
export function localIsoDate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const formatDate = (iso) => {
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(String(iso ?? '')) ? `${iso}T00:00:00` : iso;
  return new Date(normalized).toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

export const formatLongDate = (date = new Date()) =>
  date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });

/**
 * YouTube bağlantılarından (watch?v=, youtu.be/, embed/, shorts/, live/) 11 karakterlik video ID'sini ayıklar.
 * Geçerli bir YouTube bağlantısı değilse null döndürür.
 */
export function extractYouTubeId(rawUrl) {
  const str = String(rawUrl ?? '').trim();
  if (!str) return null;
  const withProto = /^https?:\/\//i.test(str) ? str : `https://${str}`;
  try {
    const u = new URL(withProto);
    const host = u.hostname.replace(/^(www\.|m\.)/i, '').toLowerCase();
    let id = null;
    if (host === 'youtu.be') {
      id = u.pathname.split('/').filter(Boolean)[0] ?? null;
    } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') {
        id = u.searchParams.get('v');
      } else {
        const parts = u.pathname.split('/').filter(Boolean);
        if (['embed', 'shorts', 'live', 'v'].includes(parts[0])) {
          id = parts[1] ?? null;
        }
      }
    }
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export const normalizeYouTubeUrl = (videoId) =>
  videoId ? `https://www.youtube.com/watch?v=${videoId}` : null;

export const getYouTubeThumbnail = (videoId) =>
  videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null;

export function getYouTubeEmbedUrl(videoId, { startSec = 0, autoplay = false } = {}) {
  if (!videoId) return null;
  const params = new URLSearchParams({
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
    enablejsapi: '1',
  });
  if (startSec > 0) params.set('start', String(Math.floor(startSec)));
  if (autoplay) params.set('autoplay', '1');
  return `https://www.youtube.com/embed/${videoId}?${params.toString()}`;
}
