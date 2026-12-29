/** Arama, filtre, benzer içerik ve kariyer testi sorguları (saf fonksiyonlar, DOM'a dokunmaz). */

/** Türkçe karakterleri sadeleştirip küçük harfe çevirir: "Yazılım" → "yazilim". */
export const normalize = (s) =>
  String(s ?? '')
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i');

function haystack(i) {
  return normalize(
    [i.title, i.description, i.speaker.name, i.speaker.title, i.profession.name, i.profession.tags.join(' '), i.sector.name].join(' '),
  );
}

/**
 * Ana ekran röportaj listesi.
 * state: { sector: 'all' | sectorId, q: string, showAll: boolean }
 */
export function filterInterviews(interviews, { sector = 'all', q = '', showAll = false } = {}) {
  const terms = normalize(q).split(/\s+/).filter(Boolean);
  const filtering = sector !== 'all' || terms.length > 0;

  let list = interviews.filter((i) => i.status === 'published');
  if (sector !== 'all') list = list.filter((i) => i.sector.id === sector);
  if (terms.length) list = list.filter((i) => terms.every((t) => haystack(i).includes(t)));

  if (!filtering && !showAll) {
    list = list.filter((i) => i.featured && !i.hero);
  } else if (filtering) {
    list = [...list].sort((a, b) => b.views - a.views);
  }

  return { list, filtering };
}

/**
 * Röportajlar arşivi (#/roportajlar): yayındaki tüm röportajları sektör, arama ve sıralamaya göre döndürür.
 * sort: 'newest' | 'popular' | 'shortest'
 */
export function queryCatalogInterviews(interviews, { sector = 'all', q = '', sort = 'newest' } = {}) {
  const terms = normalize(q).split(/\s+/).filter(Boolean);
  let list = interviews.filter((i) => i.status === 'published');

  if (sector !== 'all') list = list.filter((i) => i.sector?.id === sector);
  if (terms.length) list = list.filter((i) => terms.every((t) => haystack(i).includes(t)));

  list = [...list].sort((a, b) => {
    if (sort === 'popular') return (Number(b.views) || 0) - (Number(a.views) || 0);
    if (sort === 'shortest') return (Number(a.durationMin) || 0) - (Number(b.durationMin) || 0);
    if (a._addedOrder || b._addedOrder) return (b._addedOrder || 0) - (a._addedOrder || 0);
    return String(b.publishedAt).localeCompare(String(a.publishedAt));
  });

  return {
    list,
    filtering: sector !== 'all' || terms.length > 0 || sort !== 'newest',
  };
}

/**
 * Meslekler listesi (sektör ve arama filtreli) + her mesleğin yayındaki röportajları.
 */
export function filterProfessions(professions, interviews, { sector = 'all', q = '' } = {}) {
  const terms = normalize(q).split(/\s+/).filter(Boolean);
  const publishedByProf = new Map();
  for (const item of interviews) {
    if (item.status !== 'published') continue;
    const arr = publishedByProf.get(item.professionId) ?? [];
    arr.push(item);
    publishedByProf.set(item.professionId, arr);
  }

  let list = professions.map((p) => ({
    ...p,
    interviews: publishedByProf.get(p.id) ?? [],
  }));

  if (sector !== 'all') list = list.filter((p) => p.sectorId === sector);
  if (terms.length) {
    list = list.filter((p) => {
      const text = normalize([p.name, p.summary, p.education, p.tags.join(' '), p.sector?.name].join(' '));
      return terms.every((t) => text.includes(t));
    });
  }
  return list;
}

/**
 * Benzer röportajlar: aynı sektör ve ortak yetkinlik etiketlerine öncelik verir.
 */
export function getRelatedInterviews(interviews, current, limit = 4) {
  const currentTags = new Set(current.profession?.tags ?? []);
  return interviews
    .filter((i) => i.status === 'published' && i.id !== current.id)
    .map((i) => {
      let score = i.sector?.id === current.sector?.id ? 10 : 0;
      for (const tag of i.profession?.tags ?? []) {
        if (currentTags.has(tag)) score += 3;
      }
      return { item: i, score };
    })
    .sort((a, b) => b.score - a.score || b.item.views - a.item.views)
    .slice(0, limit)
    .map((x) => x.item);
}

/**
 * Kariyer testi puanlama ve öneri motoru.
 * answers: her soru için seçilen seçeneğin dizini (number[]).
 */
export function scoreQuiz(quiz, sectors, professions, interviews, answers) {
  const totals = Object.fromEntries(sectors.map((s) => [s.id, 0]));

  quiz.questions.forEach((q, qi) => {
    const opt = q.options[answers[qi]];
    if (!opt) return;
    for (const [sectorId, pts] of Object.entries(opt.scores || {})) {
      if (sectorId in totals) totals[sectorId] += pts;
    }
  });

  const maxScore = Math.max(1, ...Object.values(totals));
  const ranked = sectors
    .map((s) => ({
      sector: s,
      score: totals[s.id] ?? 0,
      percent: Math.round(((totals[s.id] ?? 0) / maxScore) * 100),
    }))
    .sort((a, b) => b.score - a.score);

  if (!ranked.length || ranked[0].score <= 0) {
    return { topSector: null, secondSector: null, summaryText: '', ranked, matchingProfessions: [], recommendedInterviews: [] };
  }

  const topSector = ranked[0].sector;
  const secondSector = ranked[1]?.score > 0 ? ranked[1].sector : null;

  const matchingProfessions = professions.filter((p) => p.sectorId === topSector.id);

  // Önce kazanan sektörün röportajları, azsa yakın sektörlerden tamamla (en az 3 öneri).
  const published = interviews.filter((i) => i.status === 'published');
  const primaryInterviews = published.filter((i) => i.sector.id === topSector.id);
  const fallbackIds = new Set(primaryInterviews.map((i) => i.id));
  const secondaryInterviews = ranked
    .slice(1)
    .flatMap((r) => published.filter((i) => i.sector.id === r.sector.id && !fallbackIds.has(i.id)));

  const recommendedInterviews = [...primaryInterviews, ...secondaryInterviews].slice(0, 3);

  return {
    topSector,
    secondSector,
    summaryText: quiz.results[topSector.id] ?? '',
    ranked,
    matchingProfessions,
    recommendedInterviews,
  };
}

/** Seçilen yanıtların belirli bir alana yaptığı gerçek puan katkıları. */
export function getQuizReasons(quiz, sectorId, answers, limit = 3) {
  return quiz.questions.flatMap((question, index) => {
    const option = question.options[answers[index]];
    const points = Number(option?.scores?.[sectorId]) || 0;
    return option && points > 0
      ? [{ question: question.text, answer: option.label, points, index }]
      : [];
  }).sort((a, b) => b.points - a.points || a.index - b.index).slice(0, limit);
}
