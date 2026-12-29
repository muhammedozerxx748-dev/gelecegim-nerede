import { databaseEnabled } from '../runtime-config.js?v=680529afd517';
import { createSupabaseClient } from './supabaseClient.js?v=680529afd517';

const client = createSupabaseClient();

let initialized = false;
let revision = 0;
let lastSavedDocument = null;
let pending = Promise.resolve();
let failure = '';
let authState = { authenticated: false, email: '', userId: '' };

export function databaseStatus() {
  return {
    enabled: databaseEnabled,
    initialized,
    authenticated: authState.authenticated,
    adminEmail: authState.email,
    error: failure,
  };
}

export function getAdminAuthStatus() {
  return { ...authState, enabled: databaseEnabled };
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

function clearFailure() {
  failure = '';
  if (typeof document === 'undefined') return;
  document.querySelector('[data-database-notice]')?.remove();
}

export async function readRemoteState() {
  if (!databaseEnabled) return null;
  try {
    authState = await client.verifyAdminSession();
    const data = authState.authenticated
      ? await client.readAdminState()
      : await client.readPublicState();
    revision = data.revision;
    lastSavedDocument = data.rawDocument;
    initialized = Boolean(data.state);
    clearFailure();
    return data.state;
  } catch (error) {
    reportFailure(error.message || 'Supabase bağlantısı kurulamadı. Yerel depolama kullanılıyor.');
    return null;
  }
}

export async function signInAdmin(email, password) {
  if (!databaseEnabled) throw new Error('Supabase bağlantısı bu ortamda etkin değil.');
  const info = await client.signIn(email, password);
  authState = { authenticated: true, email: info.email, userId: info.userId };
  clearFailure();
  const data = await client.readAdminState();
  revision = data.revision;
  lastSavedDocument = data.rawDocument;
  initialized = Boolean(data.state);
  return { auth: { ...authState }, state: data.state };
}

export async function signOutAdmin() {
  if (!databaseEnabled) return null;
  await client.signOut();
  authState = { authenticated: false, email: '', userId: '' };
  clearFailure();
  const data = await client.readPublicState();
  revision = data.revision;
  lastSavedDocument = data.rawDocument;
  initialized = Boolean(data.state);
  return data.state;
}

export async function initializeRemoteState(state) {
  if (!databaseEnabled || initialized || !authState.authenticated) return false;
  try {
    const saved = await client.saveState(state, revision, null);
    revision = saved.revision;
    lastSavedDocument = saved.rawDocument;
    initialized = true;
    clearFailure();
    return true;
  } catch (error) {
    reportFailure(error.message || 'Yerel kayıtlar Supabase’e aktarılamadı.');
    return false;
  }
}

export function queueRemoteState(state) {
  if (!databaseEnabled || !initialized || !authState.authenticated || failure) return;
  const snapshot = JSON.parse(JSON.stringify(state));
  pending = pending.then(async () => {
    if (failure) return;
    try {
      const saved = await client.saveState(snapshot, revision, lastSavedDocument);
      revision = saved.revision;
      lastSavedDocument = saved.rawDocument;
    } catch (error) {
      reportFailure(error.message || 'Supabase kaydı tamamlanamadı.');
    }
  });
}

export async function waitForRemoteWrites() {
  await pending;
  return databaseStatus();
}

export function recordRemoteMetric(event) {
  if (!databaseEnabled || !initialized || failure) return;
  client.recordMetric(event).then((ok) => {
    if (!ok) throw new Error();
  }).catch(() => reportFailure('İstatistik Supabase’e kaydedilemedi. Bağlantıyı kontrol edip sayfayı yenileyin.'));
}

export function submitRemoteFeedback(comment) {
  if (!databaseEnabled || !initialized) return;
  const copy = JSON.parse(JSON.stringify(comment));
  pending = pending.then(async () => {
    try {
      await client.submitFeedback(copy);
      clearFailure();
    } catch (error) {
      reportFailure(error.message || 'Geri bildirim Supabase’e gönderilemedi.');
    }
  });
}

export function updateRemoteFeedbackStatus(id, status) {
  if (!databaseEnabled || !initialized || !authState.authenticated) return;
  pending = pending.then(async () => {
    const ok = await client.updateFeedbackStatus(id, status);
    if (!ok) reportFailure('Geri bildirim durumu güncellenemedi.');
  });
}

export function deleteRemoteFeedback(id) {
  if (!databaseEnabled || !initialized || !authState.authenticated) return;
  pending = pending.then(async () => {
    const ok = await client.deleteFeedback(id);
    if (!ok) reportFailure('Geri bildirim silinemedi.');
  });
}
