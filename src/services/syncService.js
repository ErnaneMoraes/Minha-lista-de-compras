import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import {
  loadLists,
  loadReminderLists,
  loadHistory,
  subscribeLocalDataMutations,
  writeSyncedSnapshotSilently,
} from '../storage/shoppingStorage';

export const SYNC_ROOM_ID_KEY = '@minha_lista_compras:sync_room_id';
export const SYNC_DEVICE_ID_KEY = '@minha_lista_compras:sync_device_id';
export const SYNC_LAST_SYNCED_AT_KEY = '@minha_lista_compras:sync_last_synced_at';
export const SYNC_PENDING_PUSH_KEY = '@minha_lista_compras:sync_pending_push';

export const SYNC_QR_PREFIX = 'mlc-sync://';
const SYNC_TABLE = 'sync_rooms';
const DEBOUNCE_MS = 400;
const RETRY_INTERVAL_MS = 8000;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const GENERAL_UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function generateUuidV4() {
  try {
    if (
      typeof globalThis !== 'undefined' &&
      globalThis.crypto &&
      typeof globalThis.crypto.randomUUID === 'function'
    ) {
      return globalThis.crypto.randomUUID().toLowerCase();
    }
    if (
      typeof globalThis !== 'undefined' &&
      globalThis.crypto &&
      typeof globalThis.crypto.getRandomValues === 'function'
    ) {
      const bytes = new Uint8Array(16);
      globalThis.crypto.getRandomValues(bytes);
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'));
      return `${hex.slice(0, 4).join('')}-${hex.slice(4, 6).join('')}-${hex
        .slice(6, 8)
        .join('')}-${hex.slice(8, 10).join('')}-${hex.slice(10, 16).join('')}`;
    }
  } catch {
    // Fallback below
  }

  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function buildSyncQrValue(roomId) {
  if (!roomId) return '';
  return `${SYNC_QR_PREFIX}${String(roomId).trim().toLowerCase()}`;
}

export function parseSyncRoomInput(rawInput) {
  const raw = String(rawInput || '').trim();
  if (!raw) return null;

  let candidate = raw;
  const prefixMatch = raw.match(/mlc-sync:\/\/([0-9a-f-]{36})/i);
  if (prefixMatch && prefixMatch[1]) {
    candidate = prefixMatch[1];
  } else if (raw.toLowerCase().startsWith(SYNC_QR_PREFIX)) {
    candidate = raw.slice(SYNC_QR_PREFIX.length).split(/[/?#\s]/)[0];
  }

  candidate = candidate.trim().toLowerCase();
  if (UUID_REGEX.test(candidate) || GENERAL_UUID_REGEX.test(candidate)) {
    return candidate;
  }
  return null;
}

function getEntityTimestampMs(entity) {
  if (!entity || typeof entity !== 'object') return 0;
  const rawTs =
    entity.updatedAt ||
    entity.completedAt ||
    entity.photoCapturedAt ||
    entity.createdAt ||
    entity.date;
  if (!rawTs) return 0;
  const ms = new Date(rawTs).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

function mergeArrayById(localArr = [], remoteArr = [], mergeMatchedEntity) {
  const map = new Map();

  for (const item of Array.isArray(remoteArr) ? remoteArr : []) {
    if (item && item.id) {
      map.set(item.id, item);
    }
  }

  for (const localItem of Array.isArray(localArr) ? localArr : []) {
    if (!localItem || !localItem.id) continue;
    const remoteItem = map.get(localItem.id);
    if (!remoteItem) {
      map.set(localItem.id, localItem);
    } else if (typeof mergeMatchedEntity === 'function') {
      map.set(localItem.id, mergeMatchedEntity(localItem, remoteItem));
    } else {
      const localTs = getEntityTimestampMs(localItem);
      const remoteTs = getEntityTimestampMs(remoteItem);
      map.set(localItem.id, localTs >= remoteTs ? localItem : remoteItem);
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    const tb = getEntityTimestampMs(b);
    const ta = getEntityTimestampMs(a);
    return tb - ta;
  });
}

function mergeShoppingLists(localLists = [], remoteLists = []) {
  return mergeArrayById(localLists, remoteLists, (localList, remoteList) => {
    const localTs = getEntityTimestampMs(localList);
    const remoteTs = getEntityTimestampMs(remoteList);
    const primary = localTs >= remoteTs ? localList : remoteList;
    const mergedItems = mergeArrayById(localList.items, remoteList.items);

    const importedSet = new Set([
      ...(Array.isArray(localList.importedReminderIds)
        ? localList.importedReminderIds
        : []),
      ...(Array.isArray(remoteList.importedReminderIds)
        ? remoteList.importedReminderIds
        : []),
    ]);

    return {
      ...primary,
      importedReminderIds: Array.from(importedSet),
      items: mergedItems,
    };
  });
}

function mergeReminderLists(localReminders = [], remoteReminders = []) {
  return mergeArrayById(localReminders, remoteReminders, (localRem, remoteRem) => {
    const localTs = getEntityTimestampMs(localRem);
    const remoteTs = getEntityTimestampMs(remoteRem);
    const primary = localTs >= remoteTs ? localRem : remoteRem;
    return {
      ...primary,
      items: mergeArrayById(localRem.items, remoteRem.items),
    };
  });
}

function mergeHistoryRecords(localHistory = [], remoteHistory = []) {
  const map = new Map();
  for (const h of Array.isArray(remoteHistory) ? remoteHistory : []) {
    const key = h?.listId || h?.id;
    if (key) map.set(key, h);
  }
  for (const h of Array.isArray(localHistory) ? localHistory : []) {
    const key = h?.listId || h?.id;
    if (!key) continue;
    const existing = map.get(key);
    if (!existing || getEntityTimestampMs(h) >= getEntityTimestampMs(existing)) {
      map.set(key, h);
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => getEntityTimestampMs(b) - getEntityTimestampMs(a)
  );
}

export function mergeSnapshotsOnJoin(localSnap = {}, remoteSnap = {}) {
  return {
    shoppingLists: mergeShoppingLists(
      localSnap.shoppingLists,
      remoteSnap.shoppingLists
    ),
    reminders: mergeReminderLists(localSnap.reminders, remoteSnap.reminders),
    history: mergeHistoryRecords(localSnap.history, remoteSnap.history),
    updatedAt: new Date().toISOString(),
  };
}

let syncState = {
  initialized: false,
  isLinked: false,
  roomId: null,
  deviceId: null,
  status: 'unlinked', // 'unlinked' | 'synced' | 'syncing' | 'offline' | 'error'
  lastSyncedAt: null,
  pendingPush: false,
  lastError: '',
  isConfigured: isSupabaseConfigured(),
};

const statusListeners = new Set();
let remoteAppliedCallback = null;
let realtimeChannel = null;
let debounceTimer = null;
let retryTimer = null;
let mutationUnsubscribe = null;
let appStateSubscription = null;
let webOnlineHandler = null;
let isSyncOperationInFlight = false;

function notifyStatusListeners() {
  const snapshot = { ...syncState };
  statusListeners.forEach((listener) => {
    try {
      listener(snapshot);
    } catch {
      // ignore listener errors
    }
  });
}

function updateSyncState(partial) {
  syncState = {
    ...syncState,
    ...partial,
    isConfigured: isSupabaseConfigured(),
  };
  notifyStatusListeners();
}

export function getSyncState() {
  return { ...syncState };
}

export function subscribeSyncStatus(listener) {
  if (typeof listener !== 'function') return () => {};
  statusListeners.add(listener);
  listener(getSyncState());
  return () => {
    statusListeners.delete(listener);
  };
}

export async function getOrCreateDeviceId() {
  if (syncState.deviceId) return syncState.deviceId;
  try {
    const stored = await AsyncStorage.getItem(SYNC_DEVICE_ID_KEY);
    if (stored && stored.trim()) {
      syncState.deviceId = stored.trim();
      return syncState.deviceId;
    }
  } catch {
    // ignore read error
  }
  const nextId = generateUuidV4();
  try {
    await AsyncStorage.setItem(SYNC_DEVICE_ID_KEY, nextId);
  } catch {
    // ignore write error
  }
  syncState.deviceId = nextId;
  return nextId;
}

async function readCurrentLocalSnapshot() {
  const [shoppingLists, reminders, history] = await Promise.all([
    loadLists(),
    loadReminderLists(),
    loadHistory(),
  ]);
  return {
    shoppingLists,
    reminders,
    history,
    updatedAt: new Date().toISOString(),
  };
}

async function markPendingPush(flag) {
  updateSyncState({ pendingPush: Boolean(flag) });
  try {
    if (flag) {
      await AsyncStorage.setItem(SYNC_PENDING_PUSH_KEY, 'true');
    } else {
      await AsyncStorage.removeItem(SYNC_PENDING_PUSH_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function setLastSyncedAt(isoStr) {
  updateSyncState({ lastSyncedAt: isoStr });
  try {
    if (isoStr) {
      await AsyncStorage.setItem(SYNC_LAST_SYNCED_AT_KEY, isoStr);
    } else {
      await AsyncStorage.removeItem(SYNC_LAST_SYNCED_AT_KEY);
    }
  } catch {
    // ignore
  }
}

function clearTimers() {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  if (retryTimer) {
    clearInterval(retryTimer);
    retryTimer = null;
  }
}

function ensureRetryLoopActive() {
  if (retryTimer) return;
  retryTimer = setInterval(() => {
    if (syncState.isLinked && syncState.pendingPush && !isSyncOperationInFlight) {
      pushLocalSnapshotToRoom().catch(() => {});
    }
  }, RETRY_INTERVAL_MS);
}

function stopRetryLoop() {
  if (retryTimer) {
    clearInterval(retryTimer);
    retryTimer = null;
  }
}

async function unsubscribeRealtimeChannel() {
  if (realtimeChannel && supabase) {
    try {
      await supabase.removeChannel(realtimeChannel);
    } catch {
      // ignore unsubscribe error
    }
  }
  realtimeChannel = null;
}

async function applyRemoteRowIfNeeded(row) {
  if (!row || typeof row !== 'object') return false;
  const deviceId = await getOrCreateDeviceId();
  if (row.updated_by && row.updated_by === deviceId) {
    return false;
  }

  const payload = row.payload;
  if (!payload || typeof payload !== 'object') return false;

  await writeSyncedSnapshotSilently({
    shoppingLists: Array.isArray(payload.shoppingLists)
      ? payload.shoppingLists
      : [],
    reminders: Array.isArray(payload.reminders) ? payload.reminders : [],
    history: Array.isArray(payload.history) ? payload.history : [],
  });

  const syncedAt = row.updated_at || payload.updatedAt || new Date().toISOString();
  await setLastSyncedAt(syncedAt);
  updateSyncState({
    status: 'synced',
    lastError: '',
  });

  if (typeof remoteAppliedCallback === 'function') {
    try {
      remoteAppliedCallback();
    } catch {
      // ignore UI callback errors
    }
  }
  return true;
}

async function subscribeToRoomRealtime(roomId) {
  await unsubscribeRealtimeChannel();
  if (!supabase || !roomId) return;

  realtimeChannel = supabase
    .channel(`sync_room_${roomId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: SYNC_TABLE,
        filter: `room_id=eq.${roomId}`,
      },
      (change) => {
        if (change?.new) {
          applyRemoteRowIfNeeded(change.new).catch(() => {});
        }
      }
    )
    .subscribe((channelStatus) => {
      if (channelStatus === 'SUBSCRIBED') {
        updateSyncState({
          status: syncState.pendingPush ? 'syncing' : 'synced',
          lastError: '',
        });
      } else if (
        channelStatus === 'CHANNEL_ERROR' ||
        channelStatus === 'TIMED_OUT'
      ) {
        updateSyncState({
          status: 'offline',
          lastError: 'Conexão em tempo real instável. Tentando reconectar...',
        });
      }
    });
}

async function pushLocalSnapshotToRoom(overrideSnapshot = null) {
  const roomId = syncState.roomId;
  if (!syncState.isLinked || !roomId) return { ok: false, reason: 'unlinked' };

  if (!supabase) {
    await markPendingPush(true);
    ensureRetryLoopActive();
    updateSyncState({
      status: 'offline',
      lastError: 'Supabase não configurado neste ambiente.',
    });
    return { ok: false, reason: 'unconfigured' };
  }

  if (isSyncOperationInFlight) {
    await markPendingPush(true);
    return { ok: false, reason: 'busy' };
  }

  isSyncOperationInFlight = true;
  updateSyncState({ status: 'syncing', lastError: '' });

  try {
    const deviceId = await getOrCreateDeviceId();
    const snapshot = overrideSnapshot || (await readCurrentLocalSnapshot());
    const nowIso = new Date().toISOString();

    const { error } = await supabase.from(SYNC_TABLE).upsert(
      {
        room_id: roomId,
        payload: {
          shoppingLists: snapshot.shoppingLists,
          reminders: snapshot.reminders,
          history: snapshot.history,
          updatedAt: nowIso,
        },
        updated_at: nowIso,
        updated_by: deviceId,
      },
      { onConflict: 'room_id' }
    );

    if (error) {
      throw error;
    }

    await markPendingPush(false);
    stopRetryLoop();
    await setLastSyncedAt(nowIso);
    updateSyncState({
      status: 'synced',
      lastError: '',
    });
    return { ok: true, syncedAt: nowIso };
  } catch (err) {
    await markPendingPush(true);
    ensureRetryLoopActive();
    updateSyncState({
      status: 'offline',
      lastError:
        err?.message || 'Sem conexão no momento. Alterações aguardando envio.',
    });
    return { ok: false, reason: 'network', error: err };
  } finally {
    isSyncOperationInFlight = false;
  }
}

function scheduleDebouncedPush() {
  if (!syncState.isLinked || !syncState.roomId) return;
  markPendingPush(true).catch(() => {});
  if (debounceTimer) {
    clearTimeout(debounceTimer);
  }
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    pushLocalSnapshotToRoom().catch(() => {});
  }, DEBOUNCE_MS);
}

export async function initializeSync({ onRemoteDataApplied } = {}) {
  if (typeof onRemoteDataApplied === 'function') {
    remoteAppliedCallback = onRemoteDataApplied;
  }

  if (!mutationUnsubscribe) {
    mutationUnsubscribe = subscribeLocalDataMutations(() => {
      if (syncState.isLinked && syncState.roomId) {
        scheduleDebouncedPush();
      }
    });
  }

  if (!appStateSubscription) {
    appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && syncState.isLinked && syncState.roomId) {
        forceSyncNow().catch(() => {});
      }
    });
  }

  if (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    !webOnlineHandler
  ) {
    webOnlineHandler = () => {
      if (syncState.isLinked && syncState.roomId && syncState.pendingPush) {
        pushLocalSnapshotToRoom().catch(() => {});
      }
    };
    window.addEventListener('online', webOnlineHandler);
  }

  const deviceId = await getOrCreateDeviceId();
  const [storedRoomId, storedLastSynced, storedPending] = await Promise.all([
    AsyncStorage.getItem(SYNC_ROOM_ID_KEY).catch(() => null),
    AsyncStorage.getItem(SYNC_LAST_SYNCED_AT_KEY).catch(() => null),
    AsyncStorage.getItem(SYNC_PENDING_PUSH_KEY).catch(() => null),
  ]);

  const validRoomId = parseSyncRoomInput(storedRoomId);
  const pending = storedPending === 'true';

  if (!validRoomId) {
    updateSyncState({
      initialized: true,
      isLinked: false,
      roomId: null,
      deviceId,
      status: 'unlinked',
      lastSyncedAt: null,
      pendingPush: false,
      lastError: '',
    });
    return getSyncState();
  }

  updateSyncState({
    initialized: true,
    isLinked: true,
    roomId: validRoomId,
    deviceId,
    status: supabase ? (pending ? 'syncing' : 'synced') : 'offline',
    lastSyncedAt: storedLastSynced || null,
    pendingPush: pending,
    lastError: '',
  });

  if (supabase) {
    await subscribeToRoomRealtime(validRoomId);
    if (pending) {
      await pushLocalSnapshotToRoom();
    } else {
      try {
        const { data, error } = await supabase
          .from(SYNC_TABLE)
          .select('room_id, payload, updated_at, updated_by')
          .eq('room_id', validRoomId)
          .maybeSingle();
        if (!error && data) {
          await applyRemoteRowIfNeeded(data);
        }
      } catch {
        updateSyncState({ status: 'offline' });
      }
    }
  } else if (pending) {
    ensureRetryLoopActive();
  }

  return getSyncState();
}

export async function startSharingRoom() {
  if (!supabase) {
    throw new Error(
      'Configuração do Supabase ausente. Defina EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_ANON_KEY para sincronizar.'
    );
  }

  await getOrCreateDeviceId();
  const roomId = syncState.roomId || generateUuidV4();

  await AsyncStorage.setItem(SYNC_ROOM_ID_KEY, roomId);
  updateSyncState({
    initialized: true,
    isLinked: true,
    roomId,
    status: 'syncing',
    lastError: '',
  });

  const pushRes = await pushLocalSnapshotToRoom();
  if (!pushRes.ok && pushRes.reason === 'network') {
    throw new Error(
      'Não foi possível criar a sala de sincronização no servidor. Verifique sua conexão com a internet.'
    );
  }

  await subscribeToRoomRealtime(roomId);
  return getSyncState();
}

export async function joinSyncRoom(rawInput) {
  const roomId = parseSyncRoomInput(rawInput);
  if (!roomId) {
    throw new Error(
      'Código QR inválido. Use um QR Code gerado em "Sincronizar App > Compartilhar QR Code".'
    );
  }

  if (!supabase) {
    throw new Error(
      'Configuração do Supabase ausente. Não foi possível conectar à sala de sincronização.'
    );
  }

  await getOrCreateDeviceId();
  updateSyncState({ status: 'syncing', lastError: '' });

  const { data: remoteRow, error: fetchError } = await supabase
    .from(SYNC_TABLE)
    .select('room_id, payload, updated_at, updated_by')
    .eq('room_id', roomId)
    .maybeSingle();

  if (fetchError) {
    updateSyncState({
      status: syncState.isLinked ? 'offline' : 'unlinked',
      lastError: fetchError.message || 'Erro ao consultar sala no Supabase.',
    });
    throw new Error(
      'Não foi possível acessar o servidor de sincronização. Verifique sua conexão e tente novamente.'
    );
  }

  if (!remoteRow || !remoteRow.payload) {
    updateSyncState({
      status: syncState.isLinked ? 'synced' : 'unlinked',
    });
    throw new Error(
      'Sala de sincronização não encontrada. Confira se o código QR está atualizado no outro aparelho.'
    );
  }

  const localSnap = await readCurrentLocalSnapshot();
  const merged = mergeSnapshotsOnJoin(localSnap, remoteRow.payload);

  await writeSyncedSnapshotSilently(merged);
  await AsyncStorage.setItem(SYNC_ROOM_ID_KEY, roomId);

  updateSyncState({
    initialized: true,
    isLinked: true,
    roomId,
    status: 'syncing',
    lastError: '',
  });

  await pushLocalSnapshotToRoom(merged);
  await subscribeToRoomRealtime(roomId);

  if (typeof remoteAppliedCallback === 'function') {
    try {
      remoteAppliedCallback();
    } catch {
      // ignore
    }
  }

  return getSyncState();
}

export async function forceSyncNow() {
  if (!syncState.isLinked || !syncState.roomId) {
    return {
      ok: false,
      message: 'Nenhum vínculo ativo para sincronizar.',
    };
  }

  if (!supabase) {
    updateSyncState({ status: 'offline' });
    return {
      ok: false,
      message: 'Supabase não configurado neste ambiente.',
    };
  }

  if (syncState.pendingPush) {
    const pushed = await pushLocalSnapshotToRoom();
    if (pushed.ok) {
      return { ok: true, message: 'Dados enviados e sincronizados agora!' };
    }
    return {
      ok: false,
      message: 'Sem internet no momento. Seus dados serão enviados automaticamente ao reconectar.',
    };
  }

  updateSyncState({ status: 'syncing', lastError: '' });
  try {
    const { data: remoteRow, error } = await supabase
      .from(SYNC_TABLE)
      .select('room_id, payload, updated_at, updated_by')
      .eq('room_id', syncState.roomId)
      .maybeSingle();

    if (error) throw error;

    const deviceId = await getOrCreateDeviceId();
    if (remoteRow && remoteRow.payload) {
      const localSnap = await readCurrentLocalSnapshot();
      const merged = mergeSnapshotsOnJoin(localSnap, remoteRow.payload);
      await writeSyncedSnapshotSilently(merged);
      if (remoteRow.updated_by !== deviceId && typeof remoteAppliedCallback === 'function') {
        remoteAppliedCallback();
      }
      await pushLocalSnapshotToRoom(merged);
    } else {
      await pushLocalSnapshotToRoom();
    }

    return { ok: true, message: 'Sincronização concluída com sucesso!' };
  } catch {
    updateSyncState({ status: 'offline' });
    return {
      ok: false,
      message: 'Não foi possível conectar ao servidor agora. Tente novamente em instantes.',
    };
  }
}

export async function unlinkSyncRoom() {
  clearTimers();
  await unsubscribeRealtimeChannel();
  await Promise.all([
    AsyncStorage.removeItem(SYNC_ROOM_ID_KEY).catch(() => {}),
    AsyncStorage.removeItem(SYNC_LAST_SYNCED_AT_KEY).catch(() => {}),
    AsyncStorage.removeItem(SYNC_PENDING_PUSH_KEY).catch(() => {}),
  ]);

  updateSyncState({
    isLinked: false,
    roomId: null,
    status: 'unlinked',
    lastSyncedAt: null,
    pendingPush: false,
    lastError: '',
  });
  return getSyncState();
}
