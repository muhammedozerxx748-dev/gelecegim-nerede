import { esc } from '../utils.js?v=a516e823d8f8';
import { icon } from '../assets/icons.js?v=a516e823d8f8';
import { Button } from '../components/Button.js?v=a516e823d8f8';
import { InterviewCard } from '../components/Card.js?v=a516e823d8f8';
import { scoreQuiz, getQuizReasons } from '../data/queries.js?v=a516e823d8f8';
import { QuizExplanation } from '../components/QuizExplanation.js?v=a516e823d8f8';
import { recordCompletedTest } from '../data/index.js?v=a516e823d8f8';

const LETTERS = 'ABCDEFGHIJKLMNOP'.split('');

function renderQuestionStep(quiz, step, answers) {
  const total = quiz.questions.length;
  const q = quiz.questions[step];
  const selected = answers[step];
  const pct = Math.round(((step + 1) / total) * 100);
  const isLast = step === total - 1;

  return `
    <div class="quiz-box card">
      <div class="quiz-progress">
        <div class="quiz-progress__top">
          <span class="quiz-progress__step">Soru ${step + 1} / ${total}</span>
          <span class="quiz-progress__pct">%${pct} tamamlandı</span>
        </div>
        <div class="quiz-progress__bar" role="progressbar" aria-valuemin="1" aria-valuemax="${total}" aria-valuenow="${step + 1}" aria-label="Test ilerlemesi">
          <span class="quiz-progress__fill" style="width:${pct}%"></span>
        </div>
      </div>

      ${q.subject ? `<p class="quiz-subject">${esc(q.subject)}</p>` : ''}
      <h2 class="quiz-question" id="quiz-q-title">${esc(q.text)}</h2>

      <div class="quiz-options" role="radiogroup" aria-labelledby="quiz-q-title">
        ${q.options.map((opt, idx) => {
          const checked = selected === idx;
          return `
            <button class="quiz-option${checked ? ' is-selected' : ''}" type="button"
              role="radio" aria-checked="${checked}" data-quiz-option="${idx}">
              <span class="quiz-option__key">${LETTERS[idx] ?? idx + 1}</span>
              <span class="quiz-option__label">${esc(opt.label)}</span>
              <span class="quiz-option__check" aria-hidden="true">${icon('check', { size: 16 })}</span>
            </button>`;
        }).join('')}
      </div>

      <div class="quiz-nav">
        <button class="btn btn--outline" type="button" data-quiz-prev ${step === 0 ? 'disabled' : ''}>
          ${icon('arrow-left', { size: 18 })}Önceki Soru
        </button>
        <button class="btn ${isLast ? 'btn--accent' : 'btn--primary'}" type="button" data-quiz-next ${selected === undefined ? 'disabled' : ''}>
          ${isLast ? 'Sonucumu Gör' : 'Sonraki Soru'}${icon(isLast ? 'compass' : 'arrow-right', { size: 18 })}
        </button>
      </div>
    </div>`;
}

function renderResult(data, answers) {
  const result = scoreQuiz(
    data.quiz,
    data.sectors,
    data.views.professions,
    data.views.interviews,
    answers,
  );
  const { topSector, secondSector, summaryText, ranked, matchingProfessions, recommendedInterviews } = result;
  if (!topSector) return `
    <section class="card quiz-winner">
      <h2>Henüz belirgin bir ilgi alanı çıkmadı</h2>
      <p class="quiz-winner__desc">Daha fazla alanı deneyimledikten sonra testi yeniden çözebilir veya meslekleri kendin keşfedebilirsin.</p>
      <div class="quiz-winner__actions">
        ${Button({ label: 'Meslekleri Keşfet', href: '#/alan' })}
        <button class="btn btn--outline" type="button" data-quiz-restart>Testi Yeniden Çöz</button>
      </div>
    </section>`;
  const accent = topSector.colorToken ? `var(${topSector.colorToken})` : 'var(--brand-blue)';
  const topThree = ranked.slice(0, 3);

  return `
    <div class="quiz-result">
      <section class="card quiz-winner" style="--winner-accent:${esc(accent)}">
        <div class="quiz-winner__main">
          <span class="quiz-winner__icon">${icon(topSector.icon || 'compass', { size: 30 })}</span>
          <div class="quiz-winner__copy">
            <p class="quiz-winner__eyebrow">Kariyer Testi Sonucun</p>
            <h2>Sana En Uygun Alan: <span>${esc(topSector.name)}</span></h2>
            <p class="quiz-winner__desc">${esc(summaryText)}</p>
            ${secondSector
              ? `<p class="quiz-winner__second">Yakın ikinci alanın: <a href="#/alan?sektor=${esc(secondSector.id)}"><strong>${esc(secondSector.name)}</strong></a></p>`
              : ''}
          </div>
        </div>

        <div class="quiz-breakdown">
          <h3 class="quiz-breakdown__title">Alan Uyum Dağılımın</h3>
          <p class="quiz-breakdown__hint">Yüzdeler, en yüksek alan puanına göre hesaplanır.</p>
          <ul class="quiz-bars">
            ${topThree.map(({ sector, percent }) => {
              const barColor = sector.colorToken ? `var(${sector.colorToken})` : 'var(--brand-blue)';
              return `
                <li class="quiz-bar">
                  <div class="quiz-bar__head">
                    <span>${esc(sector.name)}</span>
                    <strong>%${percent}</strong>
                  </div>
                  <div class="quiz-bar__track"><span style="width:${percent}%;background:${esc(barColor)}"></span></div>
                </li>`;
            }).join('')}
          </ul>
        </div>

        ${QuizExplanation(getQuizReasons(data.quiz, topSector.id, answers))}

        <div class="quiz-winner__roles">
          <span>Bu alandaki örnek meslekler:</span>
          ${matchingProfessions.map((p) => `<a class="tag-pill tag-pill--link" href="#/alan/${esc(p.slug)}">${esc(p.name)}</a>`).join('')}
        </div>

        <div class="quiz-winner__actions">
          ${Button({ label: `${topSector.filterLabel} Mesleklerini İncele`, variant: 'primary', href: `#/alan?sektor=${topSector.id}`, iconName: 'briefcase' })}
          <button class="btn btn--outline" type="button" data-quiz-restart>
            ${icon('refresh', { size: 18 })}Testi Yeniden Çöz
          </button>
        </div>
      </section>

      <section class="detail-block" aria-labelledby="quiz-rec-heading">
        <div class="section-head">
          <h2 id="quiz-rec-heading">Senin İçin Önerilen Kariyer Röportajları</h2>
          <a class="link-btn" href="#/roportajlar">Tüm Röportajlar${icon('arrow-right', { size: 16 })}</a>
        </div>
        <div class="interview-grid quiz-rec-grid">
          ${recommendedInterviews.length
            ? recommendedInterviews.map(InterviewCard).join('')
            : `<div class="card empty-state"><strong>Henüz yayında röportaj bulunmuyor</strong><p>Yeni kariyer röportajları yayınlandığında öneriler burada listelenecek.</p></div>`}
        </div>
      </section>
    </div>`;
}

export default {
  title: 'Kariyer ve İlgi Alanı Testi',

  render({ data }) {
    const { quiz } = data;
    return `
      <div class="container quiz-page">
        <header class="quiz-intro">
          <p class="stub__eyebrow">Etkileşimli Kariyer Eğilim Testi</p>
          <h1>${esc(quiz.title)}</h1>
          <p class="quiz-intro__desc">${esc(quiz.intro)}</p>
        </header>
        <div data-quiz-stage>
          ${renderQuestionStep(quiz, 0, [])}
        </div>
      </div>`;
  },

  mount(root, { data }) {
    const { quiz } = data;
    const stage = root.querySelector('[data-quiz-stage]');
    if (!stage) return;

    let step = 0;
    let finished = false;
    let answers = [];

    function paint(focusHeading = false) {
      stage.innerHTML = finished
        ? renderResult(data, answers)
        : renderQuestionStep(quiz, step, answers);

      if (focusHeading) {
        const heading = stage.querySelector('h2');
        if (heading) {
          heading.setAttribute('tabindex', '-1');
          heading.focus({ preventScroll: true });
        }
      }
    }

    stage.addEventListener('click', (e) => {
      const optBtn = e.target.closest('[data-quiz-option]');
      if (optBtn) {
        answers[step] = Number(optBtn.dataset.quizOption);
        paint();
        return;
      }

      if (e.target.closest('[data-quiz-prev]')) {
        if (step > 0) {
          step -= 1;
          paint(true);
        }
        return;
      }

      if (e.target.closest('[data-quiz-next]')) {
        if (answers[step] === undefined) return;
        if (step < quiz.questions.length - 1) {
          step += 1;
        } else {
          finished = true;
          const res = scoreQuiz(data.quiz, data.sectors, data.views.professions, data.views.interviews, answers);
          recordCompletedTest(res.topSector?.id ?? '');
          window.scrollTo(0, 0);
        }
        paint(true);
        return;
      }

      if (e.target.closest('[data-quiz-restart]')) {
        step = 0;
        finished = false;
        answers = [];
        paint(true);
      }
    });

    stage.addEventListener('keydown', (e) => {
      if (finished) return;
      const optBtn = e.target.closest('[data-quiz-option]');
      if (!optBtn) return;
      const totalOpts = quiz.questions[step]?.options?.length ?? 0;
      if (!totalOpts) return;

      const currentIdx = Number(optBtn.dataset.quizOption);
      let nextIdx = null;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') nextIdx = (currentIdx + 1) % totalOpts;
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') nextIdx = (currentIdx - 1 + totalOpts) % totalOpts;

      if (nextIdx !== null) {
        e.preventDefault();
        answers[step] = nextIdx;
        paint();
        stage.querySelector(`[data-quiz-option="${nextIdx}"]`)?.focus();
      }
    });
  },
};
