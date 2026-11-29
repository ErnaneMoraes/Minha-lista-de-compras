import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  supabase,
  isSupabaseConfigured,
  getSupabaseConfigError,
} from './supabaseClient';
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
const POLLING_INTERVAL_MS = 10000;

const GENERAL_UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMBEDDED_UUID_REGEX =
  /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;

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
  const raw = String(rawInput || '')
    .trim()
    .replace(/^["'`]+|["'`]+$/g, '')
    .trim();
  if (!raw) return null;

  let candidate = raw;
  const prefixMatch = raw.match(/mlc-sync:\/\/([0-9a-f-]{36})/i);
  if (prefixMatch && prefixMatch[1]) {
    candidate = prefixMatch[1];
  } else if (raw.toLowerCase().startsWith(SYNC_QR_PREFIX)) {
    candidate = raw.slice(SYNC_QR_PREFIX.length).split(/[/?#\s]/)[0];
  } else {
    const embeddedMatch = raw.match(EMBEDDED_UUID_REGEX);
    if (embeddedMatch && embeddedMatch[1]) {
      candidate = embeddedMatch[1];
    }
  }

  candidate = candidate.trim().toLowerCase();
  if (GENERAL_UUID_REGEX.test(candidate)) {
    return candidate;
  }
  return null;
}

function sanitizeJsonPayload(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function createSyncError(friendlyMessage, detail = '', code = '') {
  const err = new Error(friendlyMessage);
  err.detail = detail || '';
  err.code = code ? String(code) : '';
  return err;
}

function formatSyncError(
  err,
  fallbackFriendly = 'Erro ao comunicar com o servidor de sincronização.'
) {
  console.error('[SyncService]', err);

  const code = String(err?.code || err?.status || err?.statusCode || '').trim();
  const rawMessage = String(
    err?.message ||
      err?.error_description ||
      (typeof err === 'string' ? err : '')
  ).trim();
  const extraParts = [err?.details, err?.hint]
    .filter((v) => typeof v === 'string' && v.trim())
    .map((v) => v.trim());

  const detailSegments = [];
  if (code) detailSegments.push(`[${code}]`);
  if (rawMessage) detailSegments.push(rawMessage);
  if (extraParts.length > 0) detailSegments.push(extraParts.join(' — '));
  const detail = detailSegments.join(' ').trim();

  const lower = `${code} ${rawMessage} ${extraParts.join(' ')}`.toLowerCase();
  let friendlyMessage = fallbackFriendly;

  if (
    lower.includes('expo_public_supabase') ||
    lower.includes('configuração do supabase ausente')
  ) {
    friendlyMessage =
      getSupabaseConfigError() ||
      'Configuração do Supabase ausente neste build (EXPO_PUBLIC_SUPABASE_URL / ANON_KEY).';
  } else if (
    code === '42P01' ||
    code === 'PGRST205' ||
    lower.includes('relation') && lower.includes('does not exist') ||
    lower.includes('could not find the table')
  ) {
    friendlyMessage =
      'A tabela public.sync_rooms não foi encontrada no Supabase. Execute o SQL de configuração no servidor.';
  } else if (
    code === '42501' ||
    lower.includes('row-level security') ||
    lower.includes('permission denied')
  ) {
    friendlyMessage =
      'Permissão negada no Supabase (RLS). Verifique as políticas de acesso anônimo da tabela sync_rooms.';
  } else if (
    lower.includes('failed to fetch') ||
    lower.includes('network request failed') ||
    lower.includes('networkerror') ||
    lower.includes('timeout') ||
    lower.includes('aborted')
  ) {
    friendlyMessage =
      'Falha de rede ao conectar ao servidor de sincronização. Verifique sua internet e tente novamente.';
  }

  return { friendlyMessage, detail, code };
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
  status: 'unlinked', // 'unlinked' | 'synced' | 'syncing' | 'reconnecting' | 'offline' | 'error'
  realtimeStatus: 'idle', // 'idle' | 'subscribing' | 'subscribed' | 'reconnecting' | 'error'
  lastSyncedAt: null,
  pendingPush: false,
  lastError: '',
  lastErrorDetail: '',
  isConfigured: isSupabaseConfigured(),
};

const statusListeners = new Set();
let remoteAppliedCallback = null;
let realtimeChannel = null;
let debounceTimer = null;
let retryTimer = null;
let pollingTimer = null;
let mutationUnsubscribe = null;
let appStateSubscription = null;
let webOnlineHandler = null;
let isSyncOperationInFlight = false;
let lastAppliedRemoteUpdatedAt = null;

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

function stopPollingFallback() {
  if (pollingTimer) {
    clearInterval(pollingTimer);
    pollingTimer = null;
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
  stopPollingFallback();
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

  const rowUpdatedAt = row.updated_at || row?.payload?.updatedAt || null;
  if (
    rowUpdatedAt &&
    lastAppliedRemoteUpdatedAt &&
    new Date(rowUpdatedAt).getTime() <=
      new Date(lastAppliedRemoteUpdatedAt).getTime()
  ) {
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

  const syncedAt = rowUpdatedAt || new Date().toISOString();
  lastAppliedRemoteUpdatedAt = syncedAt;
  await setLastSyncedAt(syncedAt);
  updateSyncState({
    status: syncState.realtimeStatus === 'subscribed' ? 'synced' : syncState.status,
    lastError: syncState.realtimeStatus === 'subscribed' ? '' : syncState.lastError,
    lastErrorDetail:
      syncState.realtimeStatus === 'subscribed' ? '' : syncState.lastErrorDetail,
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

function startPollingFallback(roomId) {
  if (!supabase || !roomId) return;
  if (pollingTimer) return;

  pollingTimer = setInterval(async () => {
    if (
      !syncState.isLinked ||
      syncState.roomId !== roomId ||
      isSyncOperationInFlight ||
      !supabase
    ) {
      return;
    }
    try {
      const { data, error } = await supabase
        .from(SYNC_TABLE)
        .select('*')
        .eq('room_id', roomId)
        .maybeSingle();

      if (error) {
        const formatted = formatSyncError(
          error,
          'Erro na atualização periódica de sincronização.'
        );
        updateSyncState({
          status: 'offline',
          lastError: formatted.friendlyMessage,
          lastErrorDetail: formatted.detail,
        });
        return;
      }

      if (data) {
        await applyRemoteRowIfNeeded(data);
      }

      if (syncState.pendingPush) {
        await pushLocalSnapshotToRoom();
      } else if (syncState.realtimeStatus === 'subscribed') {
        stopPollingFallback();
        updateSyncState({
          status: 'synced',
          lastError: '',
          lastErrorDetail: '',
        });
      }
    } catch (err) {
      console.error('[SyncService] Polling fallback error:', err);
      const formatted = formatSyncError(
        err,
        'Sem conexão no momento. Aguardando retorno da rede.'
      );
      updateSyncState({
        status: 'offline',
        lastError: formatted.friendlyMessage,
        lastErrorDetail: formatted.detail,
      });
    }
  }, POLLING_INTERVAL_MS);
}

async function subscribeToRoomRealtime(roomId) {
  await unsubscribeRealtimeChannel();
  stopPollingFallback();
  if (!supabase || !roomId) return;

  updateSyncState({ realtimeStatus: 'subscribing' });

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
          applyRemoteRowIfNeeded(change.new).catch((err) => {
            console.error('[SyncService] Realtime payload apply error:', err);
          });
        }
      }
    )
    .subscribe((channelStatus, channelErr) => {
      if (channelStatus === 'SUBSCRIBED') {
        stopPollingFallback();
        updateSyncState({
          realtimeStatus: 'subscribed',
          status: syncState.pendingPush ? 'syncing' : 'synced',
          lastError: '',
          lastErrorDetail: '',
        });
      } else if (
        channelStatus === 'CHANNEL_ERROR' ||
        channelStatus === 'TIMED_OUT' ||
        channelStatus === 'CLOSED'
      ) {
        console.error(
          '[SyncService] Realtime channel status:',
          channelStatus,
          channelErr
        );
        const formatted = formatSyncError(
          channelErr || `Canal Realtime retornou estado ${channelStatus}.`,
          'Conexão em tempo real instável. Ativando atualização automática a cada 10s.'
        );
        startPollingFallback(roomId);
        updateSyncState({
          realtimeStatus:
            channelStatus === 'TIMED_OUT' ? 'reconnecting' : 'error',
          status: 'reconnecting',
          lastError:
            'Conexão em tempo real instável. Sincronizando automaticamente a cada 10s.',
          lastErrorDetail: formatted.detail,
        });
      }
    });
}

async function pushLocalSnapshotToRoom(
  overrideSnapshot = null,
  explicitRoomId = null
) {
  const targetRoomId = explicitRoomId || syncState.roomId;
  if (!targetRoomId || (!explicitRoomId && !syncState.isLinked)) {
    return { ok: false, reason: 'unlinked' };
  }

  if (!supabase) {
    const configMsg = getSupabaseConfigError();
    if (!explicitRoomId && syncState.isLinked) {
      await markPendingPush(true);
      ensureRetryLoopActive();
    }
    updateSyncState({
      status: explicitRoomId ? 'error' : 'offline',
      lastError: configMsg,
      lastErrorDetail:
        'EXPO_PUBLIC_SUPABASE_URL ou EXPO_PUBLIC_SUPABASE_ANON_KEY ausentes.',
    });
    return {
      ok: false,
      reason: 'unconfigured',
      error: createSyncError(
        configMsg,
        'EXPO_PUBLIC_SUPABASE_URL ou EXPO_PUBLIC_SUPABASE_ANON_KEY ausentes.'
      ),
      errorDetail:
        'EXPO_PUBLIC_SUPABASE_URL ou EXPO_PUBLIC_SUPABASE_ANON_KEY ausentes.',
    };
  }

  if (isSyncOperationInFlight) {
    if (!explicitRoomId && syncState.isLinked) {
      await markPendingPush(true);
    }
    return { ok: false, reason: 'busy' };
  }

  isSyncOperationInFlight = true;
  updateSyncState({ status: 'syncing', lastError: '', lastErrorDetail: '' });

  try {
    const deviceId = await getOrCreateDeviceId();
    const snapshot = overrideSnapshot || (await readCurrentLocalSnapshot());
    const nowIso = new Date().toISOString();

    const cleanPayload = sanitizeJsonPayload({
      shoppingLists: Array.isArray(snapshot.shoppingLists)
        ? snapshot.shoppingLists
        : [],
      reminders: Array.isArray(snapshot.reminders) ? snapshot.reminders : [],
      history: Array.isArray(snapshot.history) ? snapshot.history : [],
      updatedAt: nowIso,
    });

    const { data, error } = await supabase
      .from(SYNC_TABLE)
      .upsert(
        {
          room_id: targetRoomId,
          payload: cleanPayload,
          updated_at: nowIso,
          updated_by: deviceId,
        },
        { onConflict: 'room_id' }
      )
      .select()
      .single();

    if (error) {
      throw error;
    }

    lastAppliedRemoteUpdatedAt = data?.updated_at || nowIso;
    await markPendingPush(false);
    stopRetryLoop();
    await setLastSyncedAt(data?.updated_at || nowIso);
    updateSyncState({
      status:
        syncState.realtimeStatus === 'error' ||
        syncState.realtimeStatus === 'reconnecting'
          ? 'reconnecting'
          : 'synced',
      lastError: '',
      lastErrorDetail: '',
    });
    return { ok: true, syncedAt: data?.updated_at || nowIso, row: data };
  } catch (err) {
    const formatted = formatSyncError(
      err,
      'Não foi possível enviar os dados para a sala de sincronização.'
    );
    if (!explicitRoomId && syncState.isLinked) {
      await markPendingPush(true);
      ensureRetryLoopActive();
    }
    updateSyncState({
      status: explicitRoomId ? 'error' : 'offline',
      lastError: formatted.friendlyMessage,
      lastErrorDetail: formatted.detail,
    });
    return {
      ok: false,
      reason: 'network',
      error: createSyncError(
        formatted.friendlyMessage,
        formatted.detail,
        formatted.code
      ),
      errorDetail: formatted.detail,
    };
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
      realtimeStatus: 'idle',
      lastSyncedAt: null,
      pendingPush: false,
      lastError: '',
      lastErrorDetail: '',
    });
    return getSyncState();
  }

  lastAppliedRemoteUpdatedAt = storedLastSynced || null;

  updateSyncState({
    initialized: true,
    isLinked: true,
    roomId: validRoomId,
    deviceId,
    status: supabase ? (pending ? 'syncing' : 'synced') : 'offline',
    realtimeStatus: supabase ? 'subscribing' : 'idle',
    lastSyncedAt: storedLastSynced || null,
    pendingPush: pending,
    lastError: supabase ? '' : getSupabaseConfigError() || '',
    lastErrorDetail: '',
  });

  if (supabase) {
    await subscribeToRoomRealtime(validRoomId);
    if (pending) {
      await pushLocalSnapshotToRoom();
    } else {
      try {
        const { data, error } = await supabase
          .from(SYNC_TABLE)
          .select('*')
          .eq('room_id', validRoomId)
          .maybeSingle();
        if (error) {
          const formatted = formatSyncError(
            error,
            'Erro ao consultar sala de sincronização.'
          );
          updateSyncState({
            status: 'offline',
            lastError: formatted.friendlyMessage,
            lastErrorDetail: formatted.detail,
          });
        } else if (data) {
          await applyRemoteRowIfNeeded(data);
        }
      } catch (err) {
        const formatted = formatSyncError(
          err,
          'Sem conexão ao inicializar sincronização.'
        );
        updateSyncState({
          status: 'offline',
          lastError: formatted.friendlyMessage,
          lastErrorDetail: formatted.detail,
        });
      }
    }
  } else if (pending) {
    ensureRetryLoopActive();
  }

  return getSyncState();
}

export async function startSharingRoom() {
  if (!supabase) {
    const configErrMsg = getSupabaseConfigError();
    const detail =
      'Variáveis EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_ANON_KEY não encontradas neste build.';
    console.error('[SyncService] startSharingRoom config error:', detail);
    updateSyncState({
      status: 'error',
      lastError: configErrMsg,
      lastErrorDetail: detail,
    });
    throw createSyncError(configErrMsg, detail, 'SUPABASE_NOT_CONFIGURED');
  }

  await getOrCreateDeviceId();
  const wasAlreadyLinked = Boolean(syncState.isLinked && syncState.roomId);
  const roomId = syncState.roomId || generateUuidV4();

  const pushRes = await pushLocalSnapshotToRoom(null, roomId);
  if (!pushRes.ok) {
    if (!wasAlreadyLinked) {
      updateSyncState({
        initialized: true,
        isLinked: false,
        roomId: null,
        status: 'error',
        realtimeStatus: 'idle',
        lastError:
          pushRes.error?.message ||
          'Não foi possível criar a sala de sincronização no servidor.',
        lastErrorDetail: pushRes.errorDetail || '',
      });
    }
    throw (
      pushRes.error ||
      createSyncError(
        'Não foi possível criar a sala de sincronização no servidor.',
        pushRes.errorDetail || ''
      )
    );
  }

  await AsyncStorage.setItem(SYNC_ROOM_ID_KEY, roomId);
  updateSyncState({
    initialized: true,
    isLinked: true,
    roomId,
    status: 'synced',
    lastError: '',
    lastErrorDetail: '',
  });

  await subscribeToRoomRealtime(roomId);
  return getSyncState();
}

export async function joinSyncRoom(rawInput) {
  const roomId = parseSyncRoomInput(rawInput);
  if (!roomId) {
    throw createSyncError(
      'Código QR inválido. Use um QR Code gerado em "Sincronizar App > Compartilhar QR".',
      `Entrada não corresponde a um UUID válido: "${String(rawInput || '').slice(0, 60)}"`
    );
  }

  if (!supabase) {
    const configErrMsg = getSupabaseConfigError();
    const detail =
      'Variáveis EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_ANON_KEY não encontradas neste build.';
    console.error('[SyncService] joinSyncRoom config error:', detail);
    throw createSyncError(configErrMsg, detail, 'SUPABASE_NOT_CONFIGURED');
  }

  await getOrCreateDeviceId();
  const wasLinked = syncState.isLinked;
  updateSyncState({ status: 'syncing', lastError: '', lastErrorDetail: '' });

  const { data: remoteRow, error: fetchError } = await supabase
    .from(SYNC_TABLE)
    .select('*')
    .eq('room_id', roomId)
    .maybeSingle();

  if (fetchError) {
    const formatted = formatSyncError(
      fetchError,
      'Não foi possível acessar o servidor de sincronização. Verifique sua conexão e tente novamente.'
    );
    updateSyncState({
      status: wasLinked ? 'offline' : 'error',
      lastError: formatted.friendlyMessage,
      lastErrorDetail: formatted.detail,
    });
    throw createSyncError(
      formatted.friendlyMessage,
      formatted.detail,
      formatted.code
    );
  }

  if (!remoteRow || !remoteRow.payload) {
    const notFoundMsg =
      'Sala não encontrada no servidor. Verifique se o QR Code ainda está ativo.';
    const notFoundDetail = `Sala "${roomId}" não encontrada em public.sync_rooms.`;
    updateSyncState({
      status: wasLinked ? 'synced' : 'unlinked',
      lastError: wasLinked ? '' : notFoundMsg,
      lastErrorDetail: wasLinked ? '' : notFoundDetail,
    });
    throw createSyncError(notFoundMsg, notFoundDetail, 'ROOM_NOT_FOUND');
  }

  const localSnap = await readCurrentLocalSnapshot();
  const merged = mergeSnapshotsOnJoin(localSnap, remoteRow.payload);

  await writeSyncedSnapshotSilently(merged);

  const pushRes = await pushLocalSnapshotToRoom(merged, roomId);
  if (!pushRes.ok) {
    updateSyncState({
      status: wasLinked ? 'offline' : 'error',
      lastError:
        pushRes.error?.message ||
        'Falha ao enviar dados mesclados para a sala de sincronização.',
      lastErrorDetail: pushRes.errorDetail || '',
    });
    throw (
      pushRes.error ||
      createSyncError(
        'Falha ao concluir o pareamento com o servidor.',
        pushRes.errorDetail || ''
      )
    );
  }

  await AsyncStorage.setItem(SYNC_ROOM_ID_KEY, roomId);
  lastAppliedRemoteUpdatedAt =
    pushRes.syncedAt || remoteRow.updated_at || new Date().toISOString();

  updateSyncState({
    initialized: true,
    isLinked: true,
    roomId,
    status: 'synced',
    lastError: '',
    lastErrorDetail: '',
  });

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
      detail: '',
    };
  }

  if (!supabase) {
    const configMsg = getSupabaseConfigError();
    updateSyncState({
      status: 'offline',
      lastError: configMsg,
      lastErrorDetail:
        'EXPO_PUBLIC_SUPABASE_URL ou EXPO_PUBLIC_SUPABASE_ANON_KEY não definidas.',
    });
    return {
      ok: false,
      message: configMsg,
      detail:
        'EXPO_PUBLIC_SUPABASE_URL ou EXPO_PUBLIC_SUPABASE_ANON_KEY não definidas.',
    };
  }

  if (syncState.pendingPush) {
    const pushed = await pushLocalSnapshotToRoom();
    if (pushed.ok) {
      return {
        ok: true,
        message: 'Dados enviados e sincronizados agora!',
        detail: '',
      };
    }
    return {
      ok: false,
      message:
        pushed.error?.message ||
        'Não foi possível enviar suas alterações ao servidor.',
      detail: pushed.errorDetail || syncState.lastErrorDetail || '',
    };
  }

  updateSyncState({ status: 'syncing', lastError: '', lastErrorDetail: '' });
  try {
    const { data: remoteRow, error } = await supabase
      .from(SYNC_TABLE)
      .select('*')
      .eq('room_id', syncState.roomId)
      .maybeSingle();

    if (error) throw error;

    const deviceId = await getOrCreateDeviceId();
    let pushRes;
    if (remoteRow && remoteRow.payload) {
      const localSnap = await readCurrentLocalSnapshot();
      const merged = mergeSnapshotsOnJoin(localSnap, remoteRow.payload);
      await writeSyncedSnapshotSilently(merged);
      if (
        remoteRow.updated_by !== deviceId &&
        typeof remoteAppliedCallback === 'function'
      ) {
        remoteAppliedCallback();
      }
      pushRes = await pushLocalSnapshotToRoom(merged);
    } else {
      pushRes = await pushLocalSnapshotToRoom();
    }

    if (pushRes && !pushRes.ok) {
      return {
        ok: false,
        message:
          pushRes.error?.message || 'Não foi possível concluir a sincronização.',
        detail: pushRes.errorDetail || '',
      };
    }

    if (syncState.realtimeStatus !== 'subscribed') {
      await subscribeToRoomRealtime(syncState.roomId);
    }

    return {
      ok: true,
      message: 'Sincronização concluída com sucesso!',
      detail: '',
    };
  } catch (err) {
    const formatted = formatSyncError(
      err,
      'Não foi possível conectar ao servidor agora. Tente novamente em instantes.'
    );
    updateSyncState({
      status: 'offline',
      lastError: formatted.friendlyMessage,
      lastErrorDetail: formatted.detail,
    });
    return {
      ok: false,
      message: formatted.friendlyMessage,
      detail: formatted.detail,
    };
  }
}

export async function unlinkSyncRoom() {
  clearTimers();
  await unsubscribeRealtimeChannel();
  lastAppliedRemoteUpdatedAt = null;
  await Promise.all([
    AsyncStorage.removeItem(SYNC_ROOM_ID_KEY).catch(() => {}),
    AsyncStorage.removeItem(SYNC_LAST_SYNCED_AT_KEY).catch(() => {}),
    AsyncStorage.removeItem(SYNC_PENDING_PUSH_KEY).catch(() => {}),
  ]);

  updateSyncState({
    isLinked: false,
    roomId: null,
    status: 'unlinked',
    realtimeStatus: 'idle',
    lastSyncedAt: null,
    pendingPush: false,
    lastError: '',
    lastErrorDetail: '',
  });
  return getSyncState();
}
