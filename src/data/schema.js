/**
 * Veri şemaları — mock/JSON verilerinin sözleşmesi.
 *
 * Tip sözdizimi:
 *   'string' | 'number' | 'boolean' | 'string[]'   zorunlu alan
 *   'string?'                                       null olabilir (alan yine de bulunmalı)
 *   ['a', 'b']                                      izin verilen değerler (enum)
 *
 * İlişkiler (foreign key) REFS içinde tanımlıdır; validateAll() bunları da denetler.
 * Backend eklendiğinde aynı şemalar API yanıtlarını doğrulamak için kullanılabilir.
 */

/**
 * @typedef {{id:string, slug:string, name:string, filterLabel:string, colorToken:string, icon:string}} Sector
 * @typedef {{id:string, slug:string, name:string, sectorId:string, summary:string, education:string, tags:string[]}} Profession
 * @typedef {{id:string, name:string, title:string, organization:string, bio:string, photo:(string|null)}} Speaker
 * @typedef {{id:string, slug:string, title:string, speakerId:string, professionId:string, durationMin:number,
 *            views:number, featured:boolean, hero:boolean, status:('published'|'review'), publishedAt:string,
 *            videoUrl:(string|null), thumbnail:(string|null), description:string}} Interview
 * @typedef {{id:string, title:string, speakerId:(string|null), startsAt:string,
 *            status:('live'|'scheduled'|'ended'), viewers:number}} LiveStream
 */

export const SCHEMAS = {
  sectors: { id: 'string', slug: 'string', name: 'string', filterLabel: 'string', colorToken: 'string', icon: 'string' },
  professions: { id: 'string', slug: 'string', name: 'string', sectorId: 'string', summary: 'string', education: 'string', tags: 'string[]' },
  speakers: { id: 'string', name: 'string', title: 'string', organization: 'string', bio: 'string', photo: 'string?' },
  interviews: {
    id: 'string', slug: 'string', title: 'string', speakerId: 'string', professionId: 'string',
    durationMin: 'number', views: 'number', featured: 'boolean', hero: 'boolean',
    status: ['published', 'review'], publishedAt: 'string', videoUrl: 'string?', thumbnail: 'string?', description: 'string',
  },
  liveStreams: {
    id: 'string', title: 'string', speakerId: 'string?', startsAt: 'string',
    status: ['live', 'scheduled', 'ended'], viewers: 'number',
  },
};

/** Koleksiyon → [alan, hedef koleksiyon] ilişkileri */
export const REFS = {
  professions: [['sectorId', 'sectors']],
  interviews: [['speakerId', 'speakers'], ['professionId', 'professions']],
  liveStreams: [['speakerId', 'speakers']],
};

function checkType(type, value) {
  if (Array.isArray(type)) return type.includes(value);
  const nullable = type.endsWith('?');
  const base = nullable ? type.slice(0, -1) : type;
  if (value === null) return nullable;
  if (base === 'string[]') return Array.isArray(value) && value.every((v) => typeof v === 'string');
  return typeof value === base;
}

/** Tek bir koleksiyonu doğrular. Hata mesajlarının listesini döndürür. */
export function validateCollection(name, rows) {
  const schema = SCHEMAS[name];
  const errors = [];
  if (!schema) return [`${name}: şema bulunamadı`];
  if (!Array.isArray(rows)) return [`${name}: dizi bekleniyordu`];
  const seen = new Set();
  rows.forEach((row, i) => {
    const where = `${name}[${i}]${row?.id ? ` (${row.id})` : ''}`;
    for (const [field, type] of Object.entries(schema)) {
      if (!(field in row)) errors.push(`${where}: "${field}" alanı eksik`);
      else if (!checkType(type, row[field])) errors.push(`${where}: "${field}" geçersiz tip/değer (${JSON.stringify(row[field])})`);
    }
    if (row.id) {
      if (seen.has(row.id)) errors.push(`${where}: yinelenen id`);
      seen.add(row.id);
    }
  });
  return errors;
}

/** Kariyer testi verisini doğrular: her soru seçenekli, her puan geçerli bir sektöre ait, her sektörün sonuç metni var. */
export function validateQuiz(quiz, sectors) {
  const errors = [];
  const ids = new Set(sectors.map((s) => s.id));
  if (!quiz || !Array.isArray(quiz.questions) || !quiz.questions.length) return ['quiz: soru listesi boş veya geçersiz'];
  quiz.questions.forEach((q, i) => {
    if (typeof q.text !== 'string') errors.push(`quiz.questions[${i}]: "text" eksik`);
    if (!Array.isArray(q.options) || q.options.length < 2) errors.push(`quiz.questions[${i}]: en az 2 seçenek gerekli`);
    (q.options || []).forEach((o, j) => {
      for (const [sid, pts] of Object.entries(o.scores || {})) {
        if (!ids.has(sid)) errors.push(`quiz.questions[${i}].options[${j}]: bilinmeyen sektör "${sid}"`);
        if (typeof pts !== 'number') errors.push(`quiz.questions[${i}].options[${j}]: puan sayı olmalı`);
      }
    });
  });
  for (const id of ids) if (!quiz.results?.[id]) errors.push(`quiz.results: "${id}" için sonuç metni eksik`);
  return errors;
}

/** Admin panel yapılandırmasını doğrular. */
export function validateAdmin(admin) {
  const errors = [];
  if (typeof admin?.hasRealData !== 'boolean') errors.push('admin.hasRealData: boolean olmalı');
  if (!admin?.user?.name) errors.push('admin.user: "name" eksik');
  for (const key of ['students', 'videos', 'views', 'completedTests']) {
    if (typeof admin?.kpis?.[key] !== 'number') errors.push(`admin.kpis: "${key}" sayı olmalı`);
  }
  return errors;
}

/** Tüm koleksiyonları ve ilişkileri doğrular. */
export function validateAll(data) {
  const errors = Object.keys(SCHEMAS).flatMap((name) => validateCollection(name, data[name]));
  for (const [collection, refs] of Object.entries(REFS)) {
    for (const [field, target] of refs) {
      const ids = new Set((data[target] || []).map((r) => r.id));
      (data[collection] || []).forEach((row) => {
        if (row[field] !== null && !ids.has(row[field])) errors.push(`${collection}(${row.id}): "${field}" → ${target} içinde "${row[field]}" bulunamadı`);
      });
    }
  }
  if (data.quiz) errors.push(...validateQuiz(data.quiz, data.sectors || []));
  if (data.admin) errors.push(...validateAdmin(data.admin));
  return errors;
}