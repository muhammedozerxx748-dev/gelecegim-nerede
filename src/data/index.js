import { readRemoteState, queueRemoteState, recordRemoteMetric, initializeRemoteState } from './remoteStore.js?v=46a065a8b77b';
import { validateAll } from './schema.js?v=46a065a8b77b';
import { normalize } from './queries.js?v=46a065a8b77b';
import {
  localIsoDate,
  initials,
  extractYouTubeId,
  normalizeYouTubeUrl,
  getYouTubeThumbnail,
} from '../utils.js?v=46a065a8b77b';

const FILES = {
  sectors: 'sectors.json',
  professions: 'professions.json',
  speakers: 'speakers.json',
  interviews: 'interviews.json',
  liveStreams: 'liveStreams.json',
  admin: 'admin.json',
  quiz: 'quiz.json',
};

export const STORAGE_KEY = 'gelecegim_nerede_real_store_v1';

/** Yalnızca hasRealData === false iken kullanıcı arayüzünde görünen örnek tanıtım metni. */
const SEED_PROMO_TEXT = '350+ Kariyer Röportajı • 80+ Meslek Tanıtımı • Herkes İçin Tamamen Ücretsiz';

let cache = null;
let seedPool = null;
let realStore = null;
let idSeq = 0;

function nextUniqueToken() {
  idSeq += 1;
  return { token: `${Date.now()}-${idSeq}`, order: Date.now() * 1000 + idSeq };
}

function slugify(text) {
  return (
    normalize(text)
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `kayit-${Date.now()}`
  );
}

function readPersistedStore() {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function persistRealStore({ remote = true } = {}) {
  if (!realStore) return false;
  try {
    if (!globalThis.localStorage) return false;
    globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(realStore));
    if (remote) queueRemoteState(realStore);
    return true;
  } catch {
    return false;
  }
}

function restoreFailedInterviewSave(previousStore, previousSeedPool) {
  realStore = JSON.parse(previousStore);
  seedPool = previousSeedPool;
  syncCache();
}

function createInitialRealStore(persisted, rawAdmin) {
  // Eski sürüm taslak eklerken de geçiş yapıyordu. Yayınlanmış kaydı olmayan
  // eski bir depoyu başlangıç görünümüne döndürerek taslakları koru.
  const legacyDraftOnly = persisted?.hasRealData && !persisted?.publicationGateVersion &&
    Array.isArray(persisted?.interviews) && persisted.interviews.length > 0 &&
    !persisted.interviews.some((i) => i.status === 'published');
  const lockedReal = Boolean(rawAdmin?.hasRealData || (persisted?.hasRealData && !legacyDraftOnly));
  const students = Array.isArray(persisted?.students) ? persisted.students : [];
  return {
    hasRealData: lockedReal,
    publicationGateVersion: 1,
    seedPlacements: persisted?.seedPlacements && typeof persisted.seedPlacements === 'object'
      ? { ...persisted.seedPlacements } : {},
    interviews: Array.isArray(persisted?.interviews) ? persisted.interviews : [],
    speakers: Array.isArray(persisted?.speakers) ? persisted.speakers : [],
    sectors: Array.isArray(persisted?.sectors) ? persisted.sectors : [],
    sectorEdits:
      persisted?.sectorEdits && typeof persisted.sectorEdits === 'object'
        ? { ...persisted.sectorEdits }
        : {},
    professions: Array.isArray(persisted?.professions) ? persisted.professions : [],
    professionEdits:
      persisted?.professionEdits && typeof persisted.professionEdits === 'object'
        ? { ...persisted.professionEdits }
        : {},
    liveStreams: Array.isArray(persisted?.liveStreams) ? persisted.liveStreams : [],
    students,
    comments: Array.isArray(persisted?.comments) ? persisted.comments : [],
    quizOverrides:
      persisted?.quizOverrides && typeof persisted.quizOverrides === 'object'
        ? persisted.quizOverrides
        : null,
    adminUser:
      persisted?.adminUser && typeof persisted.adminUser === 'object'
        ? { ...persisted.adminUser }
        : null,
    adminProfileVersion: Number(persisted?.adminProfileVersion) || 0,
    kpis: {
      students: students.length || (lockedReal ? Number(persisted?.kpis?.students) || 0 : 0),
      completedTests: Number(persisted?.kpis?.completedTests) || 0,
    },
    monthlyTests:
      persisted?.monthlyTests && typeof persisted.monthlyTests === 'object'
        ? { ...persisted.monthlyTests }
        : {},
    shareCounts: persisted?.shareCounts && typeof persisted.shareCounts === 'object' && !Array.isArray(persisted.shareCounts)
      ? { ...persisted.shareCounts } : {},
    monthlyViews: persisted?.monthlyViews && typeof persisted.monthlyViews === 'object' ? { ...persisted.monthlyViews } : {},
    sectorTests:
      persisted?.sectorTests && typeof persisted.sectorTests === 'object'
        ? { ...persisted.sectorTests }
        : {},
  };
}

/** İlişkileri çözülmüş (join edilmiş) hazır görünümler. */
function buildViews({ sectors: sectorRows, professions: profRows, speakers: speakerRows, interviews: interviewRows, liveStreams: liveRows }) {
  const byId = (rows) => new Map(rows.map((r) => [r.id, r]));
  const sectors = byId(sectorRows);
  const speakers = byId(speakerRows);

  const professionViews = profRows.map((p) => ({ ...p, sector: sectors.get(p.sectorId) }));
  const profById = byId(professionViews);

  const interviewViews = interviewRows.map((i) => {
    const profession = profById.get(i.professionId);
    return { ...i, speaker: speakers.get(i.speakerId), profession, sector: profession?.sector };
  });

  const speakerViews = speakerRows.map((sp) => {
    const spInterviews = interviewViews.filter((i) => i.speakerId === sp.id);
    return {
      ...sp,
      interviewCount: spInterviews.length,
      publishedCount: spInterviews.filter((i) => i.status === 'published').length,
      totalViews: spInterviews
        .filter((i) => i.status === 'published')
        .reduce((s, i) => s + (Number(i.views) || 0), 0),
    };
  });

  return {
    professions: professionViews,
    speakers: speakerViews,
    interviews: interviewViews,
    liveStreams: liveRows.map((l) => ({
      ...l,
      speaker: l.speakerId ? speakers.get(l.speakerId) : (l.speakerName ? { name: l.speakerName } : null),
    })),
  };
}

function mergedSectors(baseSectors, customSectors = [], sectorEdits = {}) {
  const map = new Map(
    baseSectors.map((s) => [s.id, sectorEdits[s.id] ? { ...s, ...sectorEdits[s.id], id: s.id } : s]),
  );
  for (const custom of customSectors) {
    const edited = sectorEdits[custom.id] ? { ...custom, ...sectorEdits[custom.id], id: custom.id } : custom;
    map.set(custom.id, edited);
  }
  return [...map.values()];
}

function mergedProfessions(baseProfessions, customProfessions, professionEdits = {}) {
  const customList = customProfessions.map((custom) => {
    const edited = professionEdits[custom.id] ? { ...custom, ...professionEdits[custom.id], id: custom.id } : custom;
    return { ...edited, _isCustom: true };
  });
  const customIds = new Set(customList.map((p) => p.id));
  const baseList = baseProfessions
    .filter((p) => !customIds.has(p.id))
    .map((p) => (professionEdits[p.id] ? { ...p, ...professionEdits[p.id], id: p.id } : p));
  // Yeni eklenen meslekler en önde yer alır; böylece Ana Ekran ve listelerde hemen görünür.
  return [...customList, ...baseList];
}

/** Yeni eklenen sektörler için Kariyer Testi sorularına otomatik seçenek şablonları üretir. */
function buildAutoQuizOptionLabel(questionIndex, sectorName) {
  switch (questionIndex) {
    case 0:
      return `${sectorName} alanındaki gelişmeleri araştırmak ve projeler incelemek`;
    case 1:
      return `${sectorName} ile bağlantılı uygulamalı dersler ve çalışmalar`;
    case 2:
      return `${sectorName} bakış açısıyla araştırma ve planlamayı üstlenen kişi`;
    case 3:
      return `${sectorName} odaklı profesyonel bir çalışma ortamında`;
    case 4:
      return `${sectorName} alanında uzmanlaşıp somut değer üretmek`;
    default:
      return `${sectorName} yöntemleriyle analiz edip çözüm geliştiririm`;
  }
}

function mergedQuiz(baseQuiz, overrides, customSectors = []) {
  const autoResults = {};
  for (const cs of customSectors) {
    autoResults[cs.id] =
      cs.quizResult ||
      `${cs.name} alanındaki konulara ve çalışma biçimine yatkınlığın öne çıkıyor. Bu sektördeki meslekleri ve uzman röportajlarını mutlaka incelemelisin.`;
  }

  const questions = baseQuiz.questions.map((q, qIdx) => {
    const existingScoredSectors = new Set(
      q.options.flatMap((opt) => Object.keys(opt.scores || {})),
    );
    const dynamicOpts = customSectors
      .filter((cs) => !existingScoredSectors.has(cs.id))
      .map((cs) => ({
        label: buildAutoQuizOptionLabel(qIdx, cs.name),
        scores: { [cs.id]: 2 },
      }));

    const combinedOptions = [...q.options, ...dynamicOpts];
    const oq = overrides?.questions?.[q.id];
    if (!oq) {
      return dynamicOpts.length ? { ...q, options: combinedOptions } : q;
    }
    return {
      ...q,
      text: oq.text ?? q.text,
      options: combinedOptions.map((opt, idx) => ({
        ...opt,
        label: oq.optionLabels?.[idx] ?? opt.label,
      })),
    };
  });

  return {
    ...baseQuiz,
    title: overrides?.title ?? baseQuiz.title,
    intro: overrides?.intro ?? baseQuiz.intro,
    questions,
    results: { ...baseQuiz.results, ...autoResults, ...(overrides?.results || {}) },
  };
}

/**
 * `cache` nesnesini mevcut `hasRealData` durumuna göre yerinde (in-place) günceller.
 */
function syncCache() {
  if (!cache || !realStore) return cache;

  const isReal = Boolean(realStore.hasRealData);
  const allSectors = mergedSectors(cache._baseSectors, realStore.sectors, realStore.sectorEdits);
  const activeCustomSectors = realStore.sectors.map((cs) =>
    realStore.sectorEdits[cs.id] ? { ...cs, ...realStore.sectorEdits[cs.id], id: cs.id } : cs,
  );
  const allProfessions = mergedProfessions(cache._baseProfessions, realStore.professions, realStore.professionEdits);
  const activeQuiz = mergedQuiz(cache._baseQuiz, realStore.quizOverrides, activeCustomSectors);

  const adminInterviews = realStore.interviews;
  const adminSpeakers = realStore.speakers;
  const adminLiveStreams = realStore.liveStreams;
  const sectorsById = new Map(allSectors.map((s) => [s.id, s]));

  const adminViews = buildViews({
    sectors: allSectors,
    professions: allProfessions,
    speakers: adminSpeakers,
    interviews: adminInterviews,
    liveStreams: adminLiveStreams,
  });

  adminViews.students = realStore.students.map((st) => ({
    ...st,
    sector: sectorsById.get(st.sectorId) ?? null,
  }));
  adminViews.comments = realStore.comments.map((cm) => ({
    ...cm,
    interview: adminViews.interviews.find((i) => i.id === cm.interviewId)
      ?? seedPool?.interviews.find((i) => i.id === cm.interviewId) ?? null,
  }));

  const publishedInterviews = adminInterviews.filter((i) => i.status === 'published');
  const publicProfessions = allProfessions.filter((p) =>
    !p._fromInterview || publishedInterviews.some((i) => i.professionId === p.id),
  );
  const publicViews = isReal
    ? buildViews({
        sectors: allSectors,
        professions: publicProfessions,
        speakers: adminSpeakers.filter((s) => publishedInterviews.some((i) => i.speakerId === s.id)),
        interviews: publishedInterviews,
        liveStreams: adminLiveStreams,
      })
    : buildViews({
        sectors: allSectors,
        professions: publicProfessions,
        speakers: seedPool?.speakers ?? [],
        interviews: seedPool?.interviews ?? [],
        liveStreams: seedPool?.liveStreams ?? [],
      });

  const publishedRealViews = adminInterviews
    .filter((i) => i.status === 'published')
    .reduce((sum, i) => sum + (Number(i.views) || 0), 0);

  const studentCount = realStore.students.length || (isReal ? Number(realStore.kpis.students) || 0 : 0);

  cache.hasRealData = isReal;
  cache.promoText = isReal ? null : (seedPool?.promoText ?? null);
  cache.sectors = allSectors;
  cache.professions = publicProfessions;
  cache.quiz = activeQuiz;
  cache.interviews = isReal ? publishedInterviews : (seedPool?.interviews ?? []);
  cache.speakers = isReal ? publicViews.speakers : (seedPool?.speakers ?? []);
  cache.liveStreams = isReal ? realStore.liveStreams : (seedPool?.liveStreams ?? []);
  cache.views = publicViews;
  cache.adminViews = adminViews;
  cache.admin = {
    ...cache._baseAdmin,
    user: realStore.adminUser ? { ...cache._baseAdmin.user, ...realStore.adminUser } : cache._baseAdmin.user,
    hasRealData: isReal,
    kpis: {
      students: studentCount,
      videos: adminInterviews.length,
      views: isReal ? publishedRealViews : 0,
      completedTests: Number(realStore.kpis.completedTests) || 0,
    },
    shareCounts: { ...realStore.shareCounts },
    monthlyTests: { ...realStore.monthlyTests },
    monthlyViews: { ...realStore.monthlyViews },
    sectorTests: { ...realStore.sectorTests },
  };

  return cache;
}

/** İlk gerçek röportaj yayımlandığında örnek görünümden geçiş yapar. */
function lockRealDataModeOnce() {
  if (!realStore || realStore.hasRealData) return;

  realStore.hasRealData = true;
  realStore.seedPlacements = {};
  realStore.shareCounts = {};
  // Daha önce gerçekleşen gerçek test tamamlamalarını koru.
  realStore.kpis.students = realStore.students.length;

  // Tüm örnek (seed) röportajlar, konuşmacılar, canlı yayınlar ve sabit tanıtım sayıları tek seferlik silinir.
  seedPool = {
    interviews: [],
    speakers: [],
    liveStreams: [],
    promoText: null,
  };
}

function resolveOrCreateProfession(professionName, sector) {
  const targetNorm = normalize(professionName);
  const allProfessions = mergedProfessions(cache._baseProfessions, realStore.professions, realStore.professionEdits);
  const existing = allProfessions.find(
    (p) => normalize(p.name) === targetNorm && p.sectorId === sector.id,
  );
  if (existing) return existing;

  const { token } = nextUniqueToken();
  const baseSlug = slugify(professionName);
  const slugTaken = allProfessions.some((p) => p.slug === baseSlug);
  const customProf = {
    id: `prof-custom-${token}`,
    _fromInterview: true,
    slug: slugTaken ? `${baseSlug}-${idSeq}` : baseSlug,
    name: professionName,
    sectorId: sector.id,
    summary: `${sector.name} alanında uzmanlık gerektiren kariyer rolü.`,
    education: `${sector.name} ile ilgili lisans programları ve mesleki gelişim.`,
    tags: [sector.name.toLocaleLowerCase('tr')],
  };
  realStore.professions.unshift(customProf);
  return customProf;
}

function resolveOrCreateSpeaker(speakerName, professionName, sector) {
  const targetNorm = normalize(speakerName);
  const existing = realStore.speakers.find((s) => normalize(s.name) === targetNorm);
  if (existing) return existing;

  const { token } = nextUniqueToken();
  const speaker = {
    id: `sp-real-${token}`,
    name: speakerName,
    title: professionName,
    organization: `${sector.name} Alanı`,
    bio: `${professionName} olarak görev yapan sektör uzmanı.`,
    photo: null,
  };
  realStore.speakers.push(speaker);
  return speaker;
}

function publishRealInterview(item) {
  const wasPublished = item.status === 'published';
  const hasOtherPublished = realStore.interviews.some((i) => i.id !== item.id && i.status === 'published');
  lockRealDataModeOnce();
  item.status = 'published';
  if (!wasPublished) item.publishedAt = localIsoDate();
  if (!wasPublished && !hasOtherPublished) {
    item.featured = true;
    item.hero = true;
  }
}

/**
 * Tüm JSON verilerini yükler (bir kez), doğrular ve hasRealData ayrımına göre görünümleri kurar.
 */
export async function loadData() {
  if (cache) return cache;
  const base = new URL('./', import.meta.url);
  const entries = await Promise.all(
    Object.entries(FILES).map(async ([key, file]) => {
      const res = await fetch(new URL(file, base), { cache: 'no-cache' });
      if (!res.ok) throw new Error(`${file} yüklenemedi (HTTP ${res.status})`);
      return [key, await res.json()];
    }),
  );
  const raw = Object.fromEntries(entries);

  const errors = validateAll(raw);
  if (errors.length) console.warn('[veri doğrulama]\n' + errors.join('\n'));

  const remoteState = await readRemoteState();
  const persisted = remoteState ?? readPersistedStore();
  realStore = createInitialRealStore(persisted, raw.admin);
  if (realStore.adminProfileVersion < 1) {
    if (realStore.adminUser) {
      realStore.adminUser = { ...realStore.adminUser, name: 'Muhammed Özer', initials: 'MÖ' };
    }
    realStore.adminProfileVersion = 1;
    if (persisted) persistRealStore();
  }

  seedPool = realStore.hasRealData
    ? { interviews: [], speakers: [], liveStreams: [], promoText: null }
    : {
        interviews: raw.interviews.map((item) => ({
          ...item,
          ...(realStore.seedPlacements[item.id] || {}),
        })),
        speakers: raw.speakers,
        liveStreams: raw.liveStreams,
        promoText: SEED_PROMO_TEXT,
      };

  cache = {
    _baseSectors: raw.sectors,
    sectors: raw.sectors,
    _baseProfessions: raw.professions,
    _baseQuiz: raw.quiz,
    _baseAdmin: raw.admin,
    professions: raw.professions,
    speakers: [],
    interviews: [],
    liveStreams: [],
    admin: raw.admin,
    quiz: raw.quiz,
    hasRealData: realStore.hasRealData,
    promoText: null,
    views: null,
    adminViews: null,
    validationErrors: errors,
  };

  return syncCache();
}

/**
 * Admin panelinden yeni gerçek röportaj ekler.
 * İlk yayında örnek röportaj görünümünden gerçek verilere geçer.
 */
export function addInterview({ title, speakerName, professionName, sectorId, durationMin = 20, status = 'review', description = '', videoUrl = null, thumbnail = null }) {
  if (!cache || !realStore) return null;

  const previousStore = JSON.stringify(realStore);
  const previousSeedPool = seedPool;
  const sector = cache.sectors.find((s) => s.id === sectorId) ?? cache.sectors[0];
  const { token, order } = nextUniqueToken();
  const speaker = resolveOrCreateSpeaker(speakerName, professionName, sector);
  const profession = resolveOrCreateProfession(professionName, sector);

  const baseSlug = slugify(title);
  const slugTaken = realStore.interviews.some((i) => i.slug === baseSlug);
  const todayIso = localIsoDate();

  const ytId = extractYouTubeId(videoUrl);
  const cleanVideoUrl = ytId ? normalizeYouTubeUrl(ytId) : (videoUrl ? String(videoUrl).trim() : null);
  const resolvedThumbnail = thumbnail ? String(thumbnail).trim() : getYouTubeThumbnail(ytId);

  const rawInterview = {
    id: `r-real-${token}`,
    slug: slugTaken ? `${baseSlug}-${idSeq}` : baseSlug,
    title,
    speakerId: speaker.id,
    professionId: profession.id,
    durationMin: Math.max(1, Number(durationMin) || 20),
    views: 0,
    featured: false,
    hero: false,
    status: 'review',
    publishedAt: todayIso,
    videoUrl: cleanVideoUrl,
    thumbnail: resolvedThumbnail,
    customThumbnail: thumbnail || null,
    description:
      String(description ?? '').trim() ||
      `${professionName} alanında ${speakerName} ile kariyer yolculuğu ve deneyim paylaşımı.`,
    _addedOrder: order,
  };

  realStore.interviews.unshift(rawInterview);
  if (status === 'published') publishRealInterview(rawInterview);

  if (!persistRealStore()) {
    restoreFailedInterviewSave(previousStore, previousSeedPool);
    return null;
  }
  syncCache();
  return cache.adminViews.interviews.find((i) => i.id === rawInterview.id) ?? null;
}

/** Mevcut bir gerçek röportaj kaydını günceller. */
export function updateInterview(id, { title, speakerName, professionName, sectorId, durationMin, status, description, videoUrl, thumbnail }) {
  if (!cache || !realStore) return null;

  const rawItem = realStore.interviews.find((i) => i.id === id);
  if (!rawItem) return null;
  const previousStore = JSON.stringify(realStore);
  const previousSeedPool = seedPool;

  const sector = cache.sectors.find((s) => s.id === sectorId) ?? cache.sectors[0];
  const speaker = realStore.speakers.find((s) => s.id === rawItem.speakerId);
  if (speakerName && speaker && normalize(speaker.name) !== normalize(speakerName)) {
    rawItem.speakerId = resolveOrCreateSpeaker(speakerName, professionName || speaker.title, sector).id;
  }

  if (professionName) {
    const profession = resolveOrCreateProfession(professionName, sector);
    rawItem.professionId = profession.id;
  }

  let videoPatch = {};
  if (videoUrl !== undefined) {
    const ytId = extractYouTubeId(videoUrl);
    const cleanVideoUrl = ytId ? normalizeYouTubeUrl(ytId) : (videoUrl ? String(videoUrl).trim() : null);
    videoPatch = { videoUrl: cleanVideoUrl };
  }
  const customThumbnail = thumbnail === undefined
    ? (rawItem.customThumbnail || (rawItem.thumbnail?.startsWith('data:image/') ? rawItem.thumbnail : null))
    : thumbnail || null;
  const nextVideoUrl = videoPatch.videoUrl !== undefined ? videoPatch.videoUrl : rawItem.videoUrl;
  const nextYouTubeId = extractYouTubeId(nextVideoUrl);

  Object.assign(rawItem, {
    title: title ?? rawItem.title,
    durationMin: Math.max(1, Number(durationMin) || rawItem.durationMin),
    description: description ?? rawItem.description,
    ...videoPatch,
    customThumbnail,
    thumbnail: customThumbnail || getYouTubeThumbnail(nextYouTubeId),
  });
  if (status === 'published') publishRealInterview(rawItem);
  else if (status === 'review') rawItem.status = 'review';

  if (!persistRealStore()) {
    restoreFailedInterviewSave(previousStore, previousSeedPool);
    return null;
  }
  syncCache();
  return cache.adminViews.interviews.find((i) => i.id === id) ?? null;
}

/** Yayındaki bir röportajın ana ekrandaki yerini kaydeder. Tek bir ana vitrin seçilebilir. */
export function setInterviewPlacement(id, placement) {
  if (!cache || !realStore || !['normal', 'featured', 'hero'].includes(placement)) return false;
  const rows = realStore.hasRealData ? realStore.interviews : (seedPool?.interviews ?? []);
  const target = rows.find((item) => item.id === id && item.status === 'published');
  if (!target) return false;

  function apply(item, featured, hero) {
    item.featured = featured;
    item.hero = hero;
    if (!realStore.hasRealData) {
      realStore.seedPlacements[item.id] = { featured, hero };
    }
  }

  if (placement === 'hero') {
    for (const item of rows) {
      if (item.id !== id && item.hero) apply(item, Boolean(item.featured), false);
    }
  }
  apply(target, placement !== 'normal', placement === 'hero');
  persistRealStore();
  syncCache();
  return true;
}

/** İncelemedeki gerçek röportajı yayına alır. */
export function approveInterview(id) {
  if (!cache || !realStore) return null;

  const rawItem = realStore.interviews.find((i) => i.id === id);
  if (!rawItem) return null;

  publishRealInterview(rawItem);
  persistRealStore();
  syncCache();
  return cache.adminViews.interviews.find((i) => i.id === id) ?? null;
}

/** Konuşmacı / Uzman ekler veya günceller. */
export function saveSpeaker({ id = '', name, title, organization, bio }) {
  if (!cache || !realStore) return null;
  const cleanName = String(name ?? '').trim();
  const cleanTitle = String(title ?? '').trim();
  if (!cleanName || !cleanTitle) return null;

  if (id) {
    const existing = realStore.speakers.find((s) => s.id === id);
    if (!existing) return null;
    Object.assign(existing, {
      name: cleanName,
      title: cleanTitle,
      organization: String(organization ?? '').trim() || existing.organization,
      bio: String(bio ?? '').trim() || existing.bio,
    });
  } else {
    const { token } = nextUniqueToken();
    realStore.speakers.unshift({
      id: `sp-real-${token}`,
      name: cleanName,
      title: cleanTitle,
      organization: String(organization ?? '').trim() || 'Bağımsız Uzman',
      bio: String(bio ?? '').trim() || `${cleanTitle} olarak görev yapan sektör uzmanı.`,
      photo: null,
    });
  }

  persistRealStore();
  syncCache();
  return cache.adminViews.speakers;
}

const ALLOWED_SECTOR_COLORS = [
  '--brand-blue',
  '--brand-coral',
  '--brand-teal',
  '--chart-purple',
  '--chart-orange',
  '--slate-600',
];

const ALLOWED_SECTOR_ICONS = [
  'briefcase',
  'code',
  'heart',
  'pen',
  'scale',
  'cog',
  'rocket',
  'graduation',
  'compass',
  'trending-up',
];

/** Yeni sektör ekler veya mevcut bir sektörü (ve kariyer testi sonuç metnini) günceller. */
export function saveSector({ id = '', name, filterLabel = '', colorToken = '--brand-blue', iconName = 'briefcase', quizResult = '' }) {
  if (!cache || !realStore) return null;
  const cleanName = String(name ?? '').trim();
  if (!cleanName) return null;

  const cleanFilter = String(filterLabel ?? '').trim() || cleanName;
  const safeColor = ALLOWED_SECTOR_COLORS.includes(colorToken) ? colorToken : '--brand-blue';
  const safeIcon = ALLOWED_SECTOR_ICONS.includes(iconName) ? iconName : 'briefcase';
  const cleanResult = String(quizResult ?? '').trim();

  let targetId = id;
  if (id) {
    realStore.sectorEdits[id] = {
      name: cleanName,
      filterLabel: cleanFilter,
      colorToken: safeColor,
      icon: safeIcon,
    };
  } else {
    const allSecs = mergedSectors(cache._baseSectors, realStore.sectors, realStore.sectorEdits);
    const baseSlug = slugify(cleanName);
    const existingSame = allSecs.find((s) => normalize(s.name) === normalize(cleanName));
    if (existingSame) {
      targetId = existingSame.id;
      realStore.sectorEdits[targetId] = {
        name: cleanName,
        filterLabel: cleanFilter,
        colorToken: safeColor,
        icon: safeIcon,
      };
    } else {
      const { token } = nextUniqueToken();
      const slugTaken = allSecs.some((s) => s.slug === baseSlug || s.id === baseSlug);
      targetId = slugTaken ? `${baseSlug}-${token}` : baseSlug;
      realStore.sectors.push({
        id: targetId,
        slug: slugTaken ? `${baseSlug}-${idSeq}` : baseSlug,
        name: cleanName,
        filterLabel: cleanFilter,
        colorToken: safeColor,
        icon: safeIcon,
      });
    }
  }

  if (cleanResult && targetId) {
    if (!realStore.quizOverrides) realStore.quizOverrides = { questions: {}, results: {} };
    realStore.quizOverrides.results = {
      ...(realStore.quizOverrides.results || {}),
      [targetId]: cleanResult,
    };
  }

  persistRealStore();
  syncCache();
  return cache.sectors.find((s) => s.id === targetId) ?? null;
}

/** Meslek ekler veya mevcut bir meslek tanımını günceller. */
export function saveProfession({ id = '', name, sectorId, summary, education, tags = [] }) {
  if (!cache || !realStore) return null;
  const cleanName = String(name ?? '').trim();
  if (!cleanName) return null;
  const sector = cache.sectors.find((s) => s.id === sectorId) ?? cache.sectors[0];
  const cleanTags = Array.isArray(tags)
    ? tags.map((t) => String(t).trim()).filter(Boolean)
    : String(tags ?? '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
  const finalTags = cleanTags.length ? cleanTags : [sector.name.toLocaleLowerCase('tr')];

  if (id) {
    realStore.professionEdits[id] = {
      _fromInterview: false,
      name: cleanName,
      sectorId: sector.id,
      summary: String(summary ?? '').trim() || `${sector.name} alanında uzmanlık gerektiren kariyer rolü.`,
      education: String(education ?? '').trim() || `${sector.name} ile ilgili lisans programları.`,
      tags: finalTags,
    };
  } else {
    const allProfs = mergedProfessions(cache._baseProfessions, realStore.professions, realStore.professionEdits);
    const { token } = nextUniqueToken();
    const baseSlug = slugify(cleanName);
    const slugTaken = allProfs.some((p) => p.slug === baseSlug);
    realStore.professions.unshift({
      id: `prof-custom-${token}`,
      slug: slugTaken ? `${baseSlug}-${idSeq}` : baseSlug,
      _fromInterview: false,
      name: cleanName,
      sectorId: sector.id,
      summary: String(summary ?? '').trim() || `${sector.name} alanında uzmanlık gerektiren kariyer rolü.`,
      education: String(education ?? '').trim() || `${sector.name} ile ilgili lisans programları.`,
      tags: finalTags,
    });
  }

  persistRealStore();
  syncCache();
  return cache.adminViews.professions;
}

/** Kullanıcı ve kurum kaydını ekler, günceller veya kaldırır. */
export function saveStudent({ id = '', name, school, grade = '', sectorId = '' }) {
  if (!cache || !realStore) return null;
  const cleanName = String(name ?? '').trim();
  const cleanSchool = String(school ?? '').trim();
  if (!cleanName) return null;
  const sector = cache.sectors.find((s) => s.id === sectorId) ?? cache.sectors[0];

  if (id) {
    const existing = realStore.students.find((s) => s.id === id);
    if (!existing) return null;
    Object.assign(existing, { name: cleanName, school: cleanSchool, grade, sectorId: sector.id });
  } else {
    const { token } = nextUniqueToken();
    realStore.students.unshift({
      id: `st-real-${token}`,
      name: cleanName,
      school: cleanSchool,
      grade,
      sectorId: sector.id,
      registeredAt: localIsoDate(),
    });
  }
  realStore.kpis.students = realStore.students.length;
  persistRealStore();
  syncCache();
  return cache.adminViews.students;
}

export function removeStudent(id) {
  if (!cache || !realStore) return;
  realStore.students = realStore.students.filter((s) => s.id !== id);
  realStore.kpis.students = realStore.students.length;
  persistRealStore();
  syncCache();
}

/** Canlı yayın ekler, günceller, durumunu değiştirir veya kaldırır. */
export function addLiveStream({ title, startsAt, time = '20:00', speakerName = '', status = 'scheduled', viewers = 0 }) {
  if (!cache || !realStore) return null;

  const { token } = nextUniqueToken();
  const isoStarts = startsAt.includes('T') ? startsAt : `${startsAt}T${time || '20:00'}:00+03:00`;
  const entry = {
    id: `ls-real-${token}`,
    title: String(title ?? '').trim(),
    speakerId: null,
    speakerName: String(speakerName ?? '').trim() || null,
    startsAt: isoStarts,
    status: ['live', 'scheduled', 'ended'].includes(status) ? status : 'scheduled',
    viewers: Math.max(0, Number(viewers) || 0),
  };

  realStore.liveStreams.unshift(entry);
  persistRealStore();
  syncCache();
  return cache.adminViews.liveStreams.find((l) => l.id === entry.id) ?? null;
}

export function updateLiveStream(id, patch = {}) {
  if (!cache || !realStore) return null;
  const item = realStore.liveStreams.find((l) => l.id === id);
  if (!item) return null;

  if (patch.title !== undefined) item.title = String(patch.title).trim() || item.title;
  if (patch.speakerName !== undefined) item.speakerName = String(patch.speakerName).trim() || null;
  if (patch.startsAt !== undefined) {
    const time = patch.time || '20:00';
    item.startsAt = patch.startsAt.includes('T') ? patch.startsAt : `${patch.startsAt}T${time}:00+03:00`;
  }
  if (patch.status && ['live', 'scheduled', 'ended'].includes(patch.status)) {
    item.status = patch.status;
  }
  if (patch.viewers !== undefined) {
    item.viewers = Math.max(0, Number(patch.viewers) || 0);
  }

  persistRealStore();
  syncCache();
  return cache.adminViews.liveStreams.find((l) => l.id === id) ?? null;
}

export function removeLiveStream(id) {
  if (!cache || !realStore) return;
  realStore.liveStreams = realStore.liveStreams.filter((l) => l.id !== id);
  persistRealStore();
  syncCache();
}

/** Yorum & geri bildirim ekler, durumunu değiştirir veya siler. */
export function addComment({ author, school = '', interviewId = '', text, status = 'review' }) {
  if (!cache || !realStore) return null;
  const cleanAuthor = String(author ?? '').trim();
  const cleanText = String(text ?? '').trim();
  if (!cleanAuthor || !cleanText) return null;

  const { token } = nextUniqueToken();
  const comment = {
    id: `cm-real-${token}`,
    author: cleanAuthor,
    school: String(school ?? '').trim(),
    interviewId: interviewId || null,
    text: cleanText,
    status: status === 'approved' ? 'approved' : 'review',
    createdAt: localIsoDate(),
  };
  realStore.comments.unshift(comment);
  if (!persistRealStore()) {
    realStore.comments.shift();
    return null;
  }
  syncCache();
  return cache.adminViews.comments;
}

export function setCommentStatus(id, status) {
  if (!cache || !realStore) return;
  const item = realStore.comments.find((c) => c.id === id);
  if (!item) return;
  item.status = status === 'approved' ? 'approved' : 'review';
  persistRealStore();
  syncCache();
}

export function removeComment(id) {
  if (!cache || !realStore) return;
  realStore.comments = realStore.comments.filter((c) => c.id !== id);
  persistRealStore();
  syncCache();
}

/** Kariyer testi sorusunu veya sektör sonuç metnini günceller. */
export function saveQuizQuestion(questionId, { text, optionLabels }) {
  if (!cache || !realStore) return null;
  if (!realStore.quizOverrides) realStore.quizOverrides = { questions: {}, results: {} };
  if (!realStore.quizOverrides.questions) realStore.quizOverrides.questions = {};
  realStore.quizOverrides.questions[questionId] = {
    text: String(text ?? '').trim(),
    optionLabels: Array.isArray(optionLabels) ? optionLabels.map((l) => String(l).trim()) : undefined,
  };
  persistRealStore();
  syncCache();
  return cache.quiz;
}

export function saveQuizResults(resultsMap) {
  if (!cache || !realStore || !resultsMap) return null;
  if (!realStore.quizOverrides) realStore.quizOverrides = { questions: {}, results: {} };
  realStore.quizOverrides.results = { ...(realStore.quizOverrides.results || {}), ...resultsMap };
  persistRealStore();
  syncCache();
  return cache.quiz;
}

/** Sistem Ayarları — Yönetici profilini günceller. */
export function saveAdminProfile({ name, role, userInitials = '' }) {
  if (!cache || !realStore) return null;
  const cleanName = String(name ?? '').trim();
  const cleanRole = String(role ?? '').trim();
  if (!cleanName || !cleanRole) return null;
  const computedInitials = String(userInitials ?? '').trim().toLocaleUpperCase('tr').slice(0, 3) || initials(cleanName);
  realStore.adminUser = {
    name: cleanName,
    role: cleanRole,
    initials: computedInitials,
  };
  persistRealStore();
  syncCache();
  return cache.admin.user;
}

/** Gerçek veri yedek nesnesini dışa aktarmak için döndürür. */
export function exportRealStoreSnapshot() {
  if (!cache || !realStore) return {};
  return {
    exportedAt: new Date().toISOString(),
    hasRealData: Boolean(realStore.hasRealData),
    kpis: { ...cache.admin.kpis },
    shareCounts: { ...realStore.shareCounts },
    monthlyViews: { ...realStore.monthlyViews },
    monthlyTests: { ...realStore.monthlyTests },
    sectorTests: { ...realStore.sectorTests },
    sectorEdits: { ...realStore.sectorEdits },
    professionEdits: { ...realStore.professionEdits },
    quizOverrides: realStore.quizOverrides,
    adminUser: realStore.adminUser,
    adminProfileVersion: realStore.adminProfileVersion,
    interviews: [...realStore.interviews],
    speakers: [...realStore.speakers],
    customSectors: [...realStore.sectors],
    customProfessions: [...realStore.professions],
    liveStreams: [...realStore.liveStreams],
    students: [...realStore.students],
    comments: [...realStore.comments],
  };
}

/** Yerel kayıtları kullanıcının seçimiyle ortak veritabanına aktarır. */
export async function initializeDatabase() {
  if (!realStore) return false;
  return initializeRemoteState(realStore);
}

/** Başarılı paylaşım veya bağlantı kopyalama işlemini sayar. */
export function recordInterviewShare(id) {
  if (!cache || !realStore || !cache.views.interviews.some((i) => i.id === id && i.status === 'published')) return null;
  const previous = Number(realStore.shareCounts[id]) || 0;
  realStore.shareCounts[id] = previous + 1;
  if (!persistRealStore({ remote: false })) {
    if (previous) realStore.shareCounts[id] = previous;
    else delete realStore.shareCounts[id];
    return null;
  }
  recordRemoteMetric({ kind: 'share', id });
  syncCache();
  return realStore.shareCounts[id];
}

/** Gerçek veri modunda yayındaki bir röportaj izlendiğinde izlenme sayısını kalıcı olarak artırır. */
export function recordInterviewView(id) {
  if (!cache || !realStore || !realStore.hasRealData) return null;

  const rawItem = realStore.interviews.find((i) => i.id === id && i.status === 'published');
  if (!rawItem) return null;

  rawItem.views = (Number(rawItem.views) || 0) + 1;
  const ym = localIsoDate().slice(0, 7);
  realStore.monthlyViews[ym] = (Number(realStore.monthlyViews[ym]) || 0) + 1;
  persistRealStore({ remote: false });
  recordRemoteMetric({ kind: 'view', id, month: ym });
  syncCache();
  return rawItem.views;
}

/** Gerçek veri modunda tamamlanan kariyer testi sayısını (ve kazanan sektörü) kalıcı olarak kaydeder. */
export function recordCompletedTest(topSectorId = '') {
  if (!cache || !realStore) return 0;

  realStore.kpis.completedTests = (Number(realStore.kpis.completedTests) || 0) + 1;
  const ym = localIsoDate().slice(0, 7);
  realStore.monthlyTests[ym] = (Number(realStore.monthlyTests[ym]) || 0) + 1;
  if (topSectorId) {
    realStore.sectorTests[topSectorId] = (Number(realStore.sectorTests[topSectorId]) || 0) + 1;
  }

  persistRealStore({ remote: false });
  recordRemoteMetric({ kind: 'test', id: topSectorId, month: ym });
  syncCache();
  return realStore.kpis.completedTests;
}
