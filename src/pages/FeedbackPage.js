import { addComment } from '../data/index.js?v=680529afd517';
import { databaseStatus, waitForRemoteWrites } from '../data/remoteStore.js?v=680529afd517';
import { esc } from '../utils.js?v=680529afd517';

export default {
  title: 'Geri Bildirim',

  render({ data, query }) {
    const selected = data.views.interviews.find((item) => item.id === query.roportaj)?.id ?? '';
    const status = databaseStatus();
    const local = !status.initialized;
    const interviews = data.views.interviews.filter((item) => item.status === 'published');
    return `
      <div class="container feedback-page">
        <div class="card feedback-page__card">
          <p class="stub__eyebrow">Görüşleriniz</p>
          <h1>Geri bildirim</h1>
          <p class="feedback-page__intro">Bir röportaj hakkındaki düşüncelerinizi veya platform için önerilerinizi paylaşın.</p>
          ${local ? '<p class="feedback-page__notice" role="note">Bu sürümde mesajlar yalnızca bu tarayıcıda saklanır. Başka cihazlardaki yöneticilere iletilmez.</p>' : ''}
          <form class="feedback-page__form" data-feedback-form>
            <div class="feedback-page__field">
              <label for="feedback-author">Adınız</label>
              <input id="feedback-author" name="author" required maxlength="80" autocomplete="name" placeholder="Adınız veya takma adınız">
            </div>
            <div class="feedback-page__field">
              <label for="feedback-interview">İlgili röportaj <span>(isteğe bağlı)</span></label>
              <select id="feedback-interview" name="interviewId">
                <option value="">Genel geri bildirim</option>
                ${interviews.map((item) => `<option value="${esc(item.id)}"${item.id === selected ? ' selected' : ''}>${esc(item.title)}</option>`).join('')}
              </select>
            </div>
            <div class="feedback-page__field">
              <label for="feedback-text">Mesajınız</label>
              <textarea id="feedback-text" name="text" required minlength="10" maxlength="2000" rows="6" placeholder="Görüşünüzü veya önerinizi yazın."></textarea>
              <small>Kişisel veya hassas bilgiler paylaşmayın.</small>
            </div>
            <button class="btn btn--primary" type="submit">${local ? 'Bu tarayıcıya kaydet' : 'Geri bildirim gönder'}</button>
            <p class="feedback-page__status" role="status" aria-live="polite" data-feedback-status></p>
          </form>
        </div>
      </div>`;
  },

  mount(root, { data }) {
    const form = root.querySelector('[data-feedback-form]');
    const status = form.querySelector('[data-feedback-status]');
    const button = form.querySelector('button[type="submit"]');
    const submit = async (event) => {
      event.preventDefault();
      const fields = new FormData(form);
      const author = String(fields.get('author') ?? '').trim();
      const text = String(fields.get('text') ?? '').trim();
      const requestedId = String(fields.get('interviewId') ?? '');
      const interviewId = data.views.interviews.some((item) => item.id === requestedId && item.status === 'published')
        ? requestedId : '';
      if (!author || author.length > 80 || text.length < 10 || text.length > 2000) {
        status.textContent = 'Adınızı ve en az 10 karakterlik bir mesaj yazın.';
        return;
      }
      button.disabled = true;
      const saved = addComment({ author, text, interviewId, status: 'review' });
      if (!saved) {
        status.textContent = 'Mesaj kaydedilemedi. Tarayıcı depolamasını kontrol edin.';
        button.disabled = false;
        return;
      }
      const remote = await waitForRemoteWrites();
      if (remote.error) {
        status.textContent = 'Mesaj bu tarayıcıda kaldı. Ortak kayda iletilemedi.';
      } else {
        status.textContent = remote.initialized
          ? 'Geri bildiriminiz kaydedildi ve incelemeye alındı.'
          : 'Geri bildiriminiz yalnızca bu tarayıcıya kaydedildi.';
      }
      form.reset();
      button.disabled = false;
    };
    form.addEventListener('submit', submit);
    return () => form.removeEventListener('submit', submit);
  },
};
