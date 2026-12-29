import { recordInterviewShare } from '../data/index.js?v=a516e823d8f8';
import { esc } from '../utils.js?v=a516e823d8f8';

export function interviewShareUrl(slug, base) {
  const url = new URL(base);
  url.search = '';
  url.hash = '/roportaj/' + encodeURIComponent(slug);
  return url.href;
}

export function ShareInterview(interview, { compact = false } = {}) {
  return `<span class="interview-share${compact ? ' interview-share--compact' : ''}">
    <button class="btn btn--outline btn--sm" type="button" data-share-interview
      data-share-id="${esc(interview.id)}" data-share-slug="${esc(interview.slug)}" data-share-title="${esc(interview.title)}">Paylaş</button>
    <span class="interview-share__status" role="status" data-share-status></span>
  </span>`;
}

export async function shareInterviewFromButton(button) {
  const status = button.parentElement.querySelector('[data-share-status]');
  const url = interviewShareUrl(button.dataset.shareSlug, window.location.href);
  if (status) status.textContent = '';
  if (navigator.share) {
    try {
      await navigator.share({ title: button.dataset.shareTitle, url });
      recordInterviewShare(button.dataset.shareId);
      if (status) status.textContent = 'Paylaşım işlemi tamamlandı.';
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Kopyalama kullanılamıyor');
    await navigator.clipboard.writeText(url);
    recordInterviewShare(button.dataset.shareId);
    if (status) status.textContent = 'Bağlantı kopyalandı.';
  } catch {
    window.prompt('Röportaj bağlantısını kopyalayın', url);
  }
}
