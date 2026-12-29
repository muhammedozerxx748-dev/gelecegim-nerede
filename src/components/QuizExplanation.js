import { esc } from '../utils.js?v=46a065a8b77b';

export function QuizExplanation(reasons, { preview = false } = {}) {
  return `<div class="quiz-explanation">
    <h3>${preview ? 'Örnek puan katkıları' : 'Bu alan neden önerildi?'}</h3>
    <p>${preview
      ? 'Seçeneklerin bu alana verdiği puanlardan örnekler.'
      : 'Seçtiğin yanıtların bu alana yaptığı en yüksek puan katkıları.'}</p>
    ${reasons.length ? `<ul>${reasons.map((reason) => `<li>
      <span>${esc(reason.question)}</span>
      <strong>${esc(reason.answer)}</strong>
      <small>Bu alana +${reason.points} puan</small>
    </li>`).join('')}</ul>` : '<p>Bu alan için puan katkısı bulunmuyor.</p>'}
    ${preview ? '' : '<p class="quiz-explanation__note">Önerilen meslekler, bu alandaki örnek mesleklerdir. Test bir yönlendirme aracıdır.</p>'}
  </div>`;
}
