import { databaseEnabled } from '../runtime-config.js?v=a516e823d8f8';

let initialized = false;
let revision = 0;
let pending = Promise.resolve();
let failure = '';

export function databaseStatus() {
  return { enabled: databaseEnabled, initialized, error: failure };
}

function reportFailure(message) {
  failure = message;
  if (typeof document === 'undefined') return;
  let notice = document.querySelector('[data-database-notice]');
  if (!notice) {
    notice = document.createElement('div');
    notice.className = 'database-notice';
    notice.dataset.databaseNotice = '';
    notice.setAttribute('role', 'alert');
    document.body.append(notice);
  }
  notice.textContent = message;
}

export async function readRemoteState() {
  if (!databaseEnabled) return null;
  const response = await fetch('/api/state', { cache: 'no-store' });
  if (!response.ok) throw new Error('Supabase kayıtları yüklenemedi. Yerel sunucuyu yeniden başlatın.');
  const data = await response.json();
  revision = data.revision;
  initialized = Boolean(data.state);
  return data.state;
}

async function putState(state, expected) {
  const response = await fetch('/api/state', {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ state, revision: expected }),
  });
  if (!response.ok) throw new Error(response.status === 409
    ? 'Kayıt başka bir oturumda değişti. Sayfayı yenileyin ve değişikliğinizi tekrar yapın.'
    : 'Supabase kaydı tamamlanamadı. Sayfayı yenilemeden önce yerel verilerinizi dışa aktarın.');
  return (await response.json()).revision;
}

export async function initializeRemoteState(state) {
  if (!databaseEnabled || initialized) return false;
  try {
    revision = await putState(state, revision);
    initialized = true;
    failure = '';
    return true;
  } catch (error) {
    reportFailure(error.message);
    return false;
  }
}

export function queueRemoteState(state) {
  if (!databaseEnabled || !initialized || failure) return;
  const snapshot = JSON.parse(JSON.stringify(state));
  pending = pending.then(async () => {
    if (failure) return;
    try { revision = await putState(snapshot, revision); }
    catch (error) { reportFailure(error.message); }
  });
}

export async function waitForRemoteWrites() {
  await pending;
  return { enabled: databaseEnabled, initialized, error: failure };
}

export function recordRemoteMetric(event) {
  if (!databaseEnabled || !initialized || failure) return;
  fetch('/api/metrics', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(event),
  }).then((response) => {
    if (!response.ok) throw new Error();
  }).catch(() => reportFailure('İstatistik Supabase’e kaydedilemedi. Bağlantıyı kontrol edip sayfayı yenileyin.'));
}
