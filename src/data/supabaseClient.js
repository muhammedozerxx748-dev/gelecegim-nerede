import { supabaseUrl, supabasePublishableKey } from '../runtime-config.js?v=680529afd517';

export const AUTH_STORAGE_KEY = 'gelecegim_supabase_session_v1';

const copy = (value) => JSON.parse(JSON.stringify(value));
const count = (value) => Math.max(0, Math.floor(Number(value) || 0));

export function splitSnapshot(snapshot, previous = null) {
  const state = copy(snapshot);
  const metrics = {};
  if (!previous) {
    const put = (key, value) => { if (count(value)) metrics[key] = count(value); };
    put('test:total', state.kpis?.completedTests);
    for (const [key, value] of Object.entries(state.monthlyTests || {})) put('test:month:' + key, value);
    for (const [key, value] of Object.entries(state.sectorTests || {})) put('test:sector:' + key, value);
    for (const [key, value] of Object.entries(state.monthlyViews || {})) put('view:month:' + key, value);
    for (const [key, value] of Object.entries(state.shareCounts || {})) put('share:' + key, value);
  }
  const oldViews = new Map((previous?.interviews || []).map((item) => [item.id, count(item.views)]));
  state.interviews = (state.interviews || []).map((item) => ({
    ...item,
    views: oldViews.has(item.id) ? oldViews.get(item.id) : count(item.views),
  }));
  state.kpis = { ...(state.kpis || {}), completedTests: 0 };
  state.monthlyTests = {};
  state.monthlyViews = {};
  state.sectorTests = {};
  state.shareCounts = {};
  return { state, metrics };
}

export function combineSnapshot(state, rows = []) {
  if (!state) return null;
  const result = copy(state);
  result.kpis = { ...(result.kpis || {}), completedTests: 0 };
  result.monthlyTests = {};
  result.monthlyViews = {};
  result.sectorTests = {};
  result.shareCounts = {};
  const interviews = new Map((result.interviews || []).map((item) => [item.id, item]));
  const visibleIds = new Set(interviews.keys());
  if (!result.hasRealData) {
    for (const row of rows) {
      if (row.key?.startsWith('share:') && /^r-\d+$/.test(row.key.slice(6))) visibleIds.add(row.key.slice(6));
    }
  }
  for (const row of rows) {
    const key = row.key;
    const value = count(row.value);
    if (!key) continue;
    if (key === 'test:total') result.kpis.completedTests = value;
    else if (key.startsWith('test:month:')) result.monthlyTests[key.slice(11)] = value;
    else if (key.startsWith('test:sector:')) result.sectorTests[key.slice(12)] = value;
    else if (key.startsWith('view:month:')) result.monthlyViews[key.slice(11)] = value;
    else if (key.startsWith('share:') && visibleIds.has(key.slice(6))) result.shareCounts[key.slice(6)] = value;
    else if (key.startsWith('view:interview:') && interviews.has(key.slice(15))) {
      const item = interviews.get(key.slice(15));
      item.views = count(item.views) + value;
    }
  }
  return result;
}

export function metricKeys(event) {
  const month = /^\d{4}-\d{2}$/.test(event?.month || '') ? event.month : null;
  const id = typeof event?.id === 'string' && /^[a-zA-Z0-9_-]{1,120}$/.test(event.id) ? event.id : null;
  if (event?.kind === 'share' && id) return ['share:' + id];
  if (event?.kind === 'view' && id && month) return ['view:interview:' + id, 'view:month:' + month];
  if (event?.kind === 'test' && month) return ['test:total', 'test:month:' + month, ...(id ? ['test:sector:' + id] : [])];
  return [];
}

/**
 * Ziyaretçilere açık `public_state` için güvenli özet üretir.
 * Taslak röportajları, öğrenci/kurum listesini, yönetici profilini ve yorumları dışarıda bırakır.
 */
export function buildPublicSnapshot(fullState) {
  if (!fullState || typeof fullState !== 'object') return null;
  const publishedInterviews = (fullState.interviews || []).filter((i) => i.status === 'published');
  const speakerIds = new Set(publishedInterviews.map((i) => i.speakerId));
  const publishedProfIds = new Set(publishedInterviews.map((i) => i.professionId));
  const publicProfessions = (fullState.professions || []).filter((p) => !p._fromInterview || publishedProfIds.has(p.id));
  const studentCount = Array.isArray(fullState.students) && fullState.students.length
    ? fullState.students.length
    : count(fullState.kpis?.students);

  return {
    hasRealData: Boolean(fullState.hasRealData),
    publicationGateVersion: Number(fullState.publicationGateVersion) || 1,
    seedPlacements: copy(fullState.seedPlacements || {}),
    interviews: copy(publishedInterviews),
    speakers: copy((fullState.speakers || []).filter((s) => speakerIds.has(s.id))),
    sectors: copy(fullState.sectors || []),
    sectorEdits: copy(fullState.sectorEdits || {}),
    professions: copy(publicProfessions),
    professionEdits: copy(fullState.professionEdits || {}),
    liveStreams: [],
    students: [],
    comments: [],
    quizOverrides: fullState.quizOverrides ? copy(fullState.quizOverrides) : null,
    adminUser: null,
    adminProfileVersion: Number(fullState.adminProfileVersion) || 1,
    kpis: {
      students: studentCount,
      completedTests: 0,
    },
    monthlyTests: {},
    monthlyViews: {},
    sectorTests: {},
    shareCounts: {},
  };
}

function mapFeedbackRow(row) {
  return {
    id: row.id,
    author: row.author,
    school: row.school || '',
    interviewId: row.interview_id || null,
    text: row.text,
    status: row.status === 'approved' ? 'approved' : 'review',
    createdAt: row.created_at,
  };
}

export function createSupabaseClient({
  url = supabaseUrl,
  publishableKey = supabasePublishableKey,
  fetchImpl = (...args) => globalThis.fetch(...args),
  storage = null,
} = {}) {
  const baseUrl = String(url || '').replace(/\/+$/, '');
  const getStorage = () => storage ?? globalThis.localStorage ?? null;

  function readSession() {
    try {
      const raw = getStorage()?.getItem(AUTH_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed?.access_token && parsed?.user?.id ? parsed : null;
    } catch {
      return null;
    }
  }

  function writeSession(session) {
    try {
      const store = getStorage();
      if (!store) return;
      if (!session) store.removeItem?.(AUTH_STORAGE_KEY);
      else store.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Depolama erişilemiyorsa oturumu yalnızca bellekte tutma hatası yutulur.
    }
  }

  function buildHeaders({ accessToken = null, extra = {} } = {}) {
    const headers = {
      apikey: publishableKey,
      ...extra,
    };
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    return headers;
  }

  async function parseError(response, fallback) {
    try {
      const body = await response.json();
      return body?.error_description || body?.msg || body?.message || body?.hint || fallback;
    } catch {
      return fallback;
    }
  }

  async function refreshSession(current) {
    if (!current?.refresh_token) return null;
    const response = await fetchImpl(`${baseUrl}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: buildHeaders({ extra: { 'Content-Type': 'application/json' } }),
      body: JSON.stringify({ refresh_token: current.refresh_token }),
    });
    if (!response.ok) {
      writeSession(null);
      return null;
    }
    const data = await response.json();
    const next = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: data.expires_at ?? Math.floor(Date.now() / 1000) + (Number(data.expires_in) || 3600),
      user: data.user,
    };
    writeSession(next);
    return next;
  }

  async function ensureValidSession() {
    const current = readSession();
    if (!current) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (current.expires_at && current.expires_at - nowSec > 60) return current;
    try {
      return await refreshSession(current);
    } catch {
      return null;
    }
  }

  async function rest(path, { method = 'GET', body = undefined, headers = {}, accessToken = null } = {}) {
    const reqHeaders = buildHeaders({
      accessToken,
      extra: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
    });
    return fetchImpl(`${baseUrl}/rest/v1/${path}`, {
      method,
      headers: reqHeaders,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  }

  async function checkIsAdmin(session) {
    if (!session?.access_token || !session?.user?.id) return false;
    const res = await rest(
      `admin_users?select=user_id,email&user_id=eq.${encodeURIComponent(session.user.id)}`,
      { accessToken: session.access_token },
    );
    if (!res.ok) return false;
    const rows = await res.json();
    return Array.isArray(rows) && rows.length > 0;
  }

  async function signIn(email, password) {
    const response = await fetchImpl(`${baseUrl}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: buildHeaders({ extra: { 'Content-Type': 'application/json' } }),
      body: JSON.stringify({ email: String(email || '').trim(), password: String(password || '') }),
    });
    if (!response.ok) {
      const msg = await parseError(response, 'E-posta veya şifre hatalı.');
      throw new Error(
        /invalid login credentials/i.test(msg)
          ? 'E-posta veya şifre hatalı.'
          : /email not confirmed/i.test(msg)
            ? 'E-posta adresi henüz doğrulanmamış.'
            : msg,
      );
    }
    const data = await response.json();
    const session = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: data.expires_at ?? Math.floor(Date.now() / 1000) + (Number(data.expires_in) || 3600),
      user: data.user,
    };
    const isAdmin = await checkIsAdmin(session);
    if (!isAdmin) {
      await fetchImpl(`${baseUrl}/auth/v1/logout`, {
        method: 'POST',
        headers: buildHeaders({ accessToken: session.access_token }),
      }).catch(() => {});
      writeSession(null);
      throw new Error('Bu hesap yönetici olarak yetkilendirilmemiş. Supabase admin_users tablosuna eklenmelidir.');
    }
    writeSession(session);
    return { email: session.user.email || '', userId: session.user.id };
  }

  async function signOut() {
    const session = readSession();
    if (session?.access_token) {
      await fetchImpl(`${baseUrl}/auth/v1/logout`, {
        method: 'POST',
        headers: buildHeaders({ accessToken: session.access_token }),
      }).catch(() => {});
    }
    writeSession(null);
  }

  async function verifyAdminSession() {
    const session = await ensureValidSession();
    if (!session) return { authenticated: false, email: '', userId: '' };
    const isAdmin = await checkIsAdmin(session);
    if (!isAdmin) {
      writeSession(null);
      return { authenticated: false, email: '', userId: '' };
    }
    return { authenticated: true, email: session.user.email || '', userId: session.user.id };
  }

  async function readPublicState() {
    const [stateRes, metricsRes] = await Promise.all([
      rest('public_state?id=eq.1&select=revision,document'),
      rest('metric_totals?select=key,value'),
    ]);
    if (!stateRes.ok) throw new Error(await parseError(stateRes, 'Supabase kayıtları yüklenemedi.'));
    const [stateRows, metricRows] = await Promise.all([
      stateRes.json(),
      metricsRes.ok ? metricsRes.json() : [],
    ]);
    const row = stateRows?.[0] ?? { revision: 0, document: null };
    return {
      revision: Number(row.revision) || 0,
      rawDocument: row.document ?? null,
      state: combineSnapshot(row.document, metricRows),
    };
  }

  async function readAdminState() {
    const session = await ensureValidSession();
    if (!session) throw new Error('Yönetici oturumu bulunamadı.');
    const [stateRes, metricsRes, feedbackRes] = await Promise.all([
      rest('admin_state?id=eq.1&select=revision,document', { accessToken: session.access_token }),
      rest('metric_totals?select=key,value', { accessToken: session.access_token }),
      rest('feedback_submissions?select=id,author,school,interview_id,text,status,created_at&order=inserted_at.desc', {
        accessToken: session.access_token,
      }),
    ]);
    if (!stateRes.ok) throw new Error(await parseError(stateRes, 'Yönetici verileri yüklenemedi.'));
    const [stateRows, metricRows, feedbackRows] = await Promise.all([
      stateRes.json(),
      metricsRes.ok ? metricsRes.json() : [],
      feedbackRes.ok ? feedbackRes.json() : [],
    ]);
    const row = stateRows?.[0] ?? { revision: 0, document: null };
    const combined = combineSnapshot(row.document, metricRows);
    if (combined && Array.isArray(feedbackRows)) {
      const remoteComments = feedbackRows.map(mapFeedbackRow);
      const seen = new Set(remoteComments.map((c) => c.id));
      const legacy = (combined.comments || []).filter((c) => !seen.has(c.id));
      combined.comments = [...remoteComments, ...legacy];
    }
    return {
      revision: Number(row.revision) || 0,
      rawDocument: row.document ?? null,
      state: combined,
    };
  }

  async function saveState(snapshot, expectedRevision, previousDocument = null) {
    const session = await ensureValidSession();
    if (!session) throw new Error('Değişiklikleri kaydetmek için yönetici girişi yapın.');
    const { state, metrics } = splitSnapshot(snapshot, previousDocument);
    const nextRevision = expectedRevision + 1;
    const nowIso = new Date().toISOString();

    if (!previousDocument && Object.keys(metrics).length) {
      const baselineRows = Object.entries(metrics).map(([metric_key, amount]) => ({ metric_key, amount }));
      const metricRes = await rest('metric_events', {
        method: 'POST',
        body: baselineRows,
        headers: { Prefer: 'return=minimal' },
        accessToken: session.access_token,
      });
      if (!metricRes.ok) {
        throw new Error(await parseError(metricRes, 'Sayaç başlangıç değerleri aktarılamadı.'));
      }
    }

    if (!previousDocument && Array.isArray(snapshot.comments) && snapshot.comments.length) {
      const feedbackRows = snapshot.comments
        .filter((c) => c?.id && c?.author && String(c?.text || '').trim().length >= 10)
        .map((c) => ({
          id: c.id,
          author: String(c.author).trim().slice(0, 80),
          school: String(c.school || '').trim().slice(0, 120),
          interview_id: c.interviewId || null,
          text: String(c.text).trim().slice(0, 2000),
          status: c.status === 'approved' ? 'approved' : 'review',
          created_at: c.createdAt || nowIso.slice(0, 10),
        }));
      if (feedbackRows.length) {
        await rest('feedback_submissions?on_conflict=id', {
          method: 'POST',
          body: feedbackRows,
          headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
          accessToken: session.access_token,
        });
      }
    }

    const adminRes = await rest(`admin_state?id=eq.1&revision=eq.${expectedRevision}`, {
      method: 'PATCH',
      body: { revision: nextRevision, document: state, updated_at: nowIso },
      headers: { Prefer: 'return=representation' },
      accessToken: session.access_token,
    });
    if (!adminRes.ok) throw new Error(await parseError(adminRes, 'Supabase kaydı tamamlanamadı.'));
    const updatedRows = await adminRes.json();
    if (!Array.isArray(updatedRows) || updatedRows.length === 0) {
      const err = new Error('Kayıt başka bir oturumda değişti. Sayfayı yenileyin ve değişikliğinizi tekrar yapın.');
      err.status = 409;
      throw err;
    }

    const publicDoc = buildPublicSnapshot(state);
    const publicRes = await rest('public_state?id=eq.1', {
      method: 'PATCH',
      body: { revision: nextRevision, document: publicDoc, updated_at: nowIso },
      headers: { Prefer: 'return=minimal' },
      accessToken: session.access_token,
    });
    if (!publicRes.ok) throw new Error(await parseError(publicRes, 'Herkese açık içerik güncellenemedi.'));

    return { revision: nextRevision, rawDocument: state };
  }

  async function recordMetric(event) {
    const keys = metricKeys(event);
    if (!keys.length) return false;
    const rows = keys.map((metric_key) => ({ metric_key, amount: 1 }));
    const res = await rest('metric_events', {
      method: 'POST',
      body: rows,
      headers: { Prefer: 'return=minimal' },
    });
    return res.ok;
  }

  async function submitFeedback(comment) {
    const session = await ensureValidSession();
    const row = {
      id: comment.id,
      author: String(comment.author || '').trim().slice(0, 80),
      school: String(comment.school || '').trim().slice(0, 120),
      interview_id: comment.interviewId || null,
      text: String(comment.text || '').trim().slice(0, 2000),
      status: session ? (comment.status === 'approved' ? 'approved' : 'review') : 'review',
      created_at: comment.createdAt || new Date().toISOString().slice(0, 10),
    };
    const res = await rest('feedback_submissions', {
      method: 'POST',
      body: row,
      headers: { Prefer: 'return=minimal' },
      accessToken: session?.access_token ?? null,
    });
    if (!res.ok) throw new Error(await parseError(res, 'Geri bildirim Supabase’e gönderilemedi.'));
    return true;
  }

  async function updateFeedbackStatus(id, status) {
    const session = await ensureValidSession();
    if (!session) return false;
    const res = await rest(`feedback_submissions?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: { status: status === 'approved' ? 'approved' : 'review' },
      headers: { Prefer: 'return=minimal' },
      accessToken: session.access_token,
    });
    return res.ok;
  }

  async function deleteFeedback(id) {
    const session = await ensureValidSession();
    if (!session) return false;
    const res = await rest(`feedback_submissions?id=eq.${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Prefer: 'return=minimal' },
      accessToken: session.access_token,
    });
    return res.ok;
  }

  return {
    signIn,
    signOut,
    verifyAdminSession,
    readPublicState,
    readAdminState,
    saveState,
    recordMetric,
    submitFeedback,
    updateFeedbackStatus,
    deleteFeedback,
  };
}
