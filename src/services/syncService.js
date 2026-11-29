import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { APP_VERSION } from '../constants/appVersion';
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
export const SYNC_NICKNAME_KEY = '@minha_lista_compras:sync_nickname';
export const SYNC_JOINED_AT_KEY = '@minha_lista_compras:sync_joined_at';
export const SYNC_LAST_SYNCED_AT_KEY = '@minha_lista_compras:sync_last_synced_at';
export const SYNC_PENDING_PUSH_KEY = '@minha_lista_compras:sync_pending_push';
export const SYNC_ROLE_KEY = '@minha_lista_compras:sync_role';
export const SYNC_HOST_DEVICE_ID_KEY = '@minha_lista_compras:sync_host_device_id';

export const SYNC_QR_PREFIX = 'mlc-sync://';
const SYNC_TABLE = 'sync_rooms';
const DEBOUNCE_MS = 400;
const RETRY_INTERVAL_MS = 8000;
const POLLING_INTERVAL_MS = 10000;

const GENERAL_UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMBEDDED_UUID_REGEX =
  /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;

export function getDefaultDeviceNickname() {
  return Platform.OS === 'web' ? 'Navegador Web' : 'Celular Android';
}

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
    (lower.includes('relation') && lower.includes('does not exist')) ||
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

function normalizeParticipants(rawList) {
  if (!Array.isArray(rawList)) return [];
  const byDevice = new Map();
  for (const entry of rawList) {
    if (!entry || typeof entry !== 'object' || !entry.deviceId) continue;
    const deviceId = String(entry.deviceId).trim();
    if (!deviceId) continue;
    const platform =
      entry.platform === 'web' || entry.platform === 'android' || entry.platform === 'ios'
        ? entry.platform
        : 'android';
    const fallbackNick =
      platform === 'web' ? 'Navegador Web' : 'Celular Android';
    byDevice.set(deviceId, {
      deviceId,
      nickname:
        typeof entry.nickname === 'string' && entry.nickname.trim()
          ? entry.nickname.trim().slice(0, 40)
          : fallbackNick,
      platform,
      appVersion:
        typeof entry.appVersion === 'string' && entry.appVersion.trim()
          ? entry.appVersion.trim()
          : null,
      joinedAt: entry.joinedAt || new Date().toISOString(),
    });
  }
  return Array.from(byDevice.values());
}

function upsertSelfParticipant(
  existing = [],
  { deviceId, nickname, joinedAt } = {}
) {
  const normalized = normalizeParticipants(existing).filter(
    (p) => p.deviceId !== deviceId
  );
  if (!deviceId) return normalized;
  normalized.push({
    deviceId,
    nickname:
      typeof nickname === 'string' && nickname.trim()
        ? nickname.trim().slice(0, 40)
        : getDefaultDeviceNickname(),
    platform: Platform.OS,
    appVersion: APP_VERSION,
    joinedAt: joinedAt || new Date().toISOString(),
  });
  return normalized;
}

export function compareSemver(versionA, versionB) {
  const parse = (v) =>
    String(v || '0.0.0')
      .replace(/^v/i, '')
      .split('.')
      .slice(0, 3)
      .map((n) => parseInt(n, 10) || 0);
  const a = parse(versionA);
  const b = parse(versionB);
  for (let i = 0; i < 3; i += 1) {
    if ((a[i] || 0) < (b[i] || 0)) return -1;
    if ((a[i] || 0) > (b[i] || 0)) return 1;
  }
  return 0;
}

export function checkSyncPeerVersions(
  participants = [],
  selfDeviceId = null,
  localVersion = APP_VERSION
) {
  const list = Array.isArray(participants) ? participants : [];
  for (const peer of list) {
    if (!peer || !peer.deviceId || peer.deviceId === selfDeviceId) continue;
    if (!peer.appVersion) continue;
    const cmp = compareSemver(localVersion, peer.appVersion);
    const peerName = peer.nickname || 'Outro aparelho';
    if (cmp < 0) {
      return {
        hasMismatch: true,
        localIsOlder: true,
        remoteIsOlder: false,
        warningMessage: `Atenção: este aparelho está em uma versão mais antiga (v${localVersion}) do que o aparelho de ${peerName} (v${peer.appVersion}). Atualize o aplicativo para evitar incompatibilidades.`,
      };
    }
    if (cmp > 0) {
      return {
        hasMismatch: true,
        localIsOlder: false,
        remoteIsOlder: true,
        warningMessage: `Atenção: o aparelho de ${peerName} está em uma versão mais antiga (v${peer.appVersion}) que a sua (v${localVersion}). Oriente a atualização para evitar incompatibilidades.`,
      };
    }
  }
  return {
    hasMismatch: false,
    localIsOlder: false,
    remoteIsOlder: false,
    warningMessage: '',
  };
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

function mergeDeletedItemMap(localMap = {}, remoteMap = {}) {
  const merged = {};
  const apply = (src) => {
    if (!src || typeof src !== 'object') return;
    Object.entries(src).forEach(([id, ts]) => {
      if (!id || !ts) return;
      const ms = new Date(ts).getTime();
      if (Number.isNaN(ms)) return;
      const prevMs = merged[id] ? new Date(merged[id]).getTime() : 0;
      if (ms >= prevMs) {
        merged[id] = ts;
      }
    });
  };
  apply(remoteMap);
  apply(localMap);
  return merged;
}

function filterOutTombstonedItems(items = [], deletedMap = {}) {
  if (!deletedMap || typeof deletedMap !== 'object') return items;
  return (Array.isArray(items) ? items : []).filter((item) => {
    if (!item?.id) return false;
    const deletedIso = deletedMap[item.id];
    if (!deletedIso) return true;
    const deletedMs = new Date(deletedIso).getTime();
    const itemMs = getEntityTimestampMs(item);
    return itemMs > deletedMs;
  });
}

function mergeShoppingLists(localLists = [], remoteLists = []) {
  return mergeArrayById(localLists, remoteLists, (localList, remoteList) => {
    const localTs = getEntityTimestampMs(localList);
    const remoteTs = getEntityTimestampMs(remoteList);
    const primary = localTs >= remoteTs ? localList : remoteList;
    const mergedDeleted = mergeDeletedItemMap(
      localList.deletedItemIds,
      remoteList.deletedItemIds
    );
    const mergedItems = filterOutTombstonedItems(
      mergeArrayById(localList.items, remoteList.items),
      mergedDeleted
    );

    const importedSet = new Set([
      ...(Array.isArray(localList.importedReminderIds)
        ? localList.importedReminderIds
        : []),
      ...(Array.isArray(remoteList.importedReminderIds)
        ? remoteList.importedReminderIds
        : []),
    ]);

    const ownerDeviceId =
      remoteList.ownerDeviceId ||
      localList.ownerDeviceId ||
      remoteList.createdByDeviceId ||
      localList.createdByDeviceId ||
      null;
    const ownerNickname =
      remoteList.ownerNickname ||
      remoteList.createdByNickname ||
      localList.ownerNickname ||
      localList.createdByNickname ||
      '';

    return {
      ...primary,
      ...(ownerDeviceId
        ? {
            ownerDeviceId,
            createdByDeviceId: ownerDeviceId,
          }
        : {}),
      ...(ownerNickname
        ? {
            ownerNickname,
            createdByNickname: ownerNickname,
          }
        : {}),
      deletedItemIds: mergedDeleted,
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
    const mergedDeleted = mergeDeletedItemMap(
      localRem.deletedItemIds,
      remoteRem.deletedItemIds
    );
    const mergedItems = filterOutTombstonedItems(
      mergeArrayById(localRem.items, remoteRem.items),
      mergedDeleted
    );
    const ownerDeviceId =
      remoteRem.ownerDeviceId ||
      localRem.ownerDeviceId ||
      remoteRem.createdByDeviceId ||
      localRem.createdByDeviceId ||
      null;
    const ownerNickname =
      remoteRem.ownerNickname ||
      remoteRem.createdByNickname ||
      localRem.ownerNickname ||
      localRem.createdByNickname ||
      '';

    return {
      ...primary,
      ...(ownerDeviceId
        ? {
            ownerDeviceId,
            createdByDeviceId: ownerDeviceId,
          }
        : {}),
      ...(ownerNickname
        ? {
            ownerNickname,
            createdByNickname: ownerNickname,
          }
        : {}),
      deletedItemIds: mergedDeleted,
      items: mergedItems,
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
  role: null, // 'host' | 'guest' | null
  hostDeviceId: null,
  roomId: null,
  deviceId: null,
  nickname: '',
  participants: [],
  joinedAt: null,
  status: 'unlinked', // 'unlinked' | 'synced' | 'syncing' | 'reconnecting' | 'offline' | 'error'
  realtimeStatus: 'idle', // 'idle' | 'subscribing' | 'subscribed' | 'reconnecting' | 'error'
  lastSyncedAt: null,
  pendingPush: false,
  lastError: '',
  lastErrorDetail: '',
  peerDisconnectedNotice: '',
  versionWarning: '',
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
let lastRoomPartitions = {};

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
  const next = {
    ...syncState,
    ...partial,
    isConfigured: isSupabaseConfigured(),
  };
  if (partial.participants !== undefined || partial.isLinked !== undefined) {
    if (next.isLinked) {
      const check = checkSyncPeerVersions(
        next.participants,
        next.deviceId,
        APP_VERSION
      );
      next.versionWarning = check.warningMessage;
    } else {
      next.versionWarning = '';
    }
  }
  syncState = next;
  notifyStatusListeners();
}

export function getSyncState() {
  return { ...syncState };
}

export function clearPeerDisconnectedNotice() {
  if (syncState.peerDisconnectedNotice) {
    updateSyncState({ peerDisconnectedNotice: '' });
  }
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

export async function getDeviceNickname() {
  try {
    const stored = await AsyncStorage.getItem(SYNC_NICKNAME_KEY);
    if (stored && stored.trim()) {
      const clean = stored.trim().slice(0, 40);
      syncState.nickname = clean;
      return clean;
    }
  } catch {
    // ignore read error
  }
  syncState.nickname = '';
  return '';
}

export async function setDeviceNickname(rawNickname) {
  const clean = String(rawNickname || '').trim().slice(0, 40);
  try {
    if (clean) {
      await AsyncStorage.setItem(SYNC_NICKNAME_KEY, clean);
    } else {
      await AsyncStorage.removeItem(SYNC_NICKNAME_KEY);
    }
  } catch {
    // ignore storage write error
  }
  updateSyncState({ nickname: clean });
  return clean;
}

function tagSnapshotWithOwner(snapshot, ownerDeviceId, ownerNickname = '') {
  const lists = Array.isArray(snapshot?.shoppingLists)
    ? snapshot.shoppingLists
    : [];
  const reminders = Array.isArray(snapshot?.reminders)
    ? snapshot.reminders
    : [];
  const history = Array.isArray(snapshot?.history) ? snapshot.history : [];

  if (!ownerDeviceId) {
    return {
      shoppingLists: lists,
      reminders,
      history,
      updatedAt: snapshot?.updatedAt || new Date().toISOString(),
    };
  }

  return {
    shoppingLists: lists.map((list) => {
      const resolvedOwner =
        list?.ownerDeviceId || list?.createdByDeviceId || ownerDeviceId;
      return {
        ...list,
        ownerDeviceId: resolvedOwner,
        createdByDeviceId: list?.createdByDeviceId || resolvedOwner,
        createdByNickname: list?.createdByNickname || ownerNickname || '',
      };
    }),
    reminders: reminders.map((rem) => {
      const resolvedOwner =
        rem?.ownerDeviceId || rem?.createdByDeviceId || ownerDeviceId;
      const stampedItems = Array.isArray(rem?.items)
        ? rem.items.map((it) => ({
            ...it,
            ownerDeviceId: it?.ownerDeviceId || resolvedOwner,
          }))
        : [];
      return {
        ...rem,
        ownerDeviceId: resolvedOwner,
        createdByDeviceId: rem?.createdByDeviceId || resolvedOwner,
        ownerNickname: rem?.ownerNickname || rem?.createdByNickname || ownerNickname || '',
        createdByNickname:
          rem?.createdByNickname || rem?.ownerNickname || ownerNickname || '',
        items: stampedItems,
      };
    }),
    history: history.map((h) => ({
      ...h,
      ownerDeviceId: h?.ownerDeviceId || ownerDeviceId,
    })),
    updatedAt: snapshot?.updatedAt || new Date().toISOString(),
  };
}

function extractOwnedSnapshot(snapshot, targetOwnerId) {
  if (!targetOwnerId) {
    return {
      shoppingLists: [],
      reminders: [],
      history: [],
      updatedAt: new Date().toISOString(),
    };
  }
  const matchesOwner = (entity) =>
    (entity?.ownerDeviceId || entity?.createdByDeviceId) === targetOwnerId;

  return {
    shoppingLists: (Array.isArray(snapshot?.shoppingLists)
      ? snapshot.shoppingLists
      : []
    ).filter(matchesOwner),
    reminders: (Array.isArray(snapshot?.reminders)
      ? snapshot.reminders
      : []
    ).filter(matchesOwner),
    history: (Array.isArray(snapshot?.history)
      ? snapshot.history
      : []
    ).filter(matchesOwner),
    updatedAt: snapshot?.updatedAt || new Date().toISOString(),
  };
}

function resolveHostDeviceIdFromPayload(payload, fallbackParticipants = []) {
  if (typeof payload?.hostDeviceId === 'string' && payload.hostDeviceId.trim()) {
    return payload.hostDeviceId.trim();
  }
  const normalized = normalizeParticipants(
    payload?.participants || fallbackParticipants
  );
  return normalized[0]?.deviceId || null;
}

function buildStarFilteredViewFromPayload(
  payload,
  { role, deviceId, hostDeviceId }
) {
  const effectiveHostId =
    hostDeviceId || resolveHostDeviceIdFromPayload(payload) || null;
  const participants = normalizeParticipants(payload?.participants);
  const partitions =
    payload?.partitions && typeof payload.partitions === 'object'
      ? payload.partitions
      : null;

  if (partitions) {
    lastRoomPartitions = { ...partitions };
    const allowedOwnerIds = new Set();
    if (role === 'guest') {
      if (effectiveHostId) allowedOwnerIds.add(effectiveHostId);
      if (deviceId) allowedOwnerIds.add(deviceId);
    } else {
      if (deviceId) allowedOwnerIds.add(deviceId);
      participants.forEach((p) => {
        if (p?.deviceId) allowedOwnerIds.add(p.deviceId);
      });
      Object.keys(partitions).forEach((ownerId) => {
        if (ownerId) allowedOwnerIds.add(ownerId);
      });
    }

    let combined = {
      shoppingLists: [],
      reminders: [],
      history: [],
      updatedAt: payload?.updatedAt || new Date().toISOString(),
    };
    allowedOwnerIds.forEach((ownerId) => {
      const part = partitions[ownerId];
      if (!part || typeof part !== 'object') return;
      combined = mergeSnapshotsOnJoin(combined, part);
    });
    return combined;
  }

  // Fallback for legacy payloads without partitions: strict ownerDeviceId filtering
  const isOwnerAllowed = (entity) => {
    const owner = entity?.ownerDeviceId || entity?.createdByDeviceId || null;
    if (!owner) return true;
    if (role === 'guest') {
      return owner === deviceId || (effectiveHostId && owner === effectiveHostId);
    }
    if (owner === deviceId) return true;
    return participants.some((p) => p?.deviceId === owner);
  };

  return {
    shoppingLists: (Array.isArray(payload?.shoppingLists)
      ? payload.shoppingLists
      : []
    ).filter(isOwnerAllowed),
    reminders: (Array.isArray(payload?.reminders)
      ? payload.reminders
      : []
    ).filter(isOwnerAllowed),
    history: (Array.isArray(payload?.history) ? payload.history : []).filter(
      isOwnerAllowed
    ),
    updatedAt: payload?.updatedAt || new Date().toISOString(),
  };
}

async function readCurrentLocalSnapshot(deviceId = null, nickname = '') {
  const [shoppingLists, reminders, history] = await Promise.all([
    loadLists(),
    loadReminderLists(),
    loadHistory(),
  ]);
  const resolvedDeviceId = deviceId || syncState.deviceId || null;
  const resolvedNickname = nickname || syncState.nickname || '';
  return tagSnapshotWithOwner(
    {
      shoppingLists,
      reminders,
      history,
      updatedAt: new Date().toISOString(),
    },
    resolvedDeviceId,
    resolvedNickname
  );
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

async function finalizeListsOnSyncEnd() {
  try {
    const [deviceId, nickname, lists, reminders, history] = await Promise.all([
      getOrCreateDeviceId(),
      getDeviceNickname(),
      loadLists(),
      loadReminderLists(),
      loadHistory(),
    ]);
    if (!deviceId || !Array.isArray(lists)) return;

    const nowIso = new Date().toISOString();
    const nextLists = [];
    for (const list of lists) {
      if (!list || typeof list !== 'object') continue;
      const owner = list.ownerDeviceId || list.createdByDeviceId || null;
      if (!owner || owner === deviceId) {
        nextLists.push(list);
        continue;
      }
      if (list.saveLocalCopyOnUnlink === true) {
        const remoteNickname =
          (typeof list.createdByNickname === 'string' &&
            list.createdByNickname.trim()) ||
          (typeof list.ownerNickname === 'string' &&
            list.ownerNickname.trim()) ||
          'Outro aparelho';
        const copyBaseName = String(list.name || 'Lista').trim();
        const copySuffix = ` (Cópia de ${remoteNickname})`;
        const nextName = copyBaseName.endsWith(copySuffix)
          ? copyBaseName
          : `${copyBaseName}${copySuffix}`;
        nextLists.push({
          ...list,
          id: generateUuidV4(),
          name: nextName,
          ownerDeviceId: deviceId,
          createdByDeviceId: deviceId,
          ownerNickname: nickname || '',
          createdByNickname: nickname || '',
          saveLocalCopyOnUnlink: false,
          isRemoteSynced: false,
          updatedAt: nowIso,
        });
      }
      // Remote lists without saveLocalCopyOnUnlink are removed when sync ends
    }

    const nextReminders = [];
    for (const rem of Array.isArray(reminders) ? reminders : []) {
      if (!rem || typeof rem !== 'object') continue;
      const owner = rem.ownerDeviceId || rem.createdByDeviceId || null;
      if (!owner || owner === deviceId) {
        nextReminders.push(rem);
        continue;
      }
      if (rem.saveLocalCopyOnUnlink === true) {
        const remoteNickname =
          (typeof rem.createdByNickname === 'string' &&
            rem.createdByNickname.trim()) ||
          (typeof rem.ownerNickname === 'string' &&
            rem.ownerNickname.trim()) ||
          'Outro aparelho';
        const copyBaseName = String(rem.name || 'Lembrete').trim();
        const copySuffix = ` (Cópia de ${remoteNickname})`;
        const nextName = copyBaseName.endsWith(copySuffix)
          ? copyBaseName
          : `${copyBaseName}${copySuffix}`;
        nextReminders.push({
          ...rem,
          id: generateUuidV4(),
          name: nextName,
          ownerDeviceId: deviceId,
          createdByDeviceId: deviceId,
          ownerNickname: nickname || '',
          createdByNickname: nickname || '',
          saveLocalCopyOnUnlink: false,
          isRemoteSynced: false,
          updatedAt: nowIso,
        });
      }
    }

    await writeSyncedSnapshotSilently({
      shoppingLists: nextLists,
      reminders: nextReminders,
      history: Array.isArray(history) ? history : [],
    });

    if (typeof remoteAppliedCallback === 'function') {
      try {
        remoteAppliedCallback();
      } catch {
        // ignore UI callback errors
      }
    }
  } catch (err) {
    console.warn(
      '[SyncService] Aviso ao finalizar listas no encerramento do sync:',
      err?.message || err
    );
  }
}

async function resetLocalSessionState({ peerDisconnectedNotice = '' } = {}) {
  clearTimers();
  await unsubscribeRealtimeChannel();
  await finalizeListsOnSyncEnd();
  lastAppliedRemoteUpdatedAt = null;
  lastRoomPartitions = {};
  await Promise.all([
    AsyncStorage.removeItem(SYNC_ROOM_ID_KEY).catch(() => {}),
    AsyncStorage.removeItem(SYNC_JOINED_AT_KEY).catch(() => {}),
    AsyncStorage.removeItem(SYNC_LAST_SYNCED_AT_KEY).catch(() => {}),
    AsyncStorage.removeItem(SYNC_PENDING_PUSH_KEY).catch(() => {}),
    AsyncStorage.removeItem(SYNC_ROLE_KEY).catch(() => {}),
    AsyncStorage.removeItem(SYNC_HOST_DEVICE_ID_KEY).catch(() => {}),
  ]);

  updateSyncState({
    isLinked: false,
    role: null,
    hostDeviceId: null,
    roomId: null,
    participants: [],
    joinedAt: null,
    status: 'unlinked',
    realtimeStatus: 'idle',
    lastSyncedAt: null,
    pendingPush: false,
    lastError: '',
    lastErrorDetail: '',
    peerDisconnectedNotice,
  });
}

function shouldTriggerBilateralUnlink(payload) {
  if (!payload || typeof payload !== 'object' || !payload.unlinkedAt) {
    return false;
  }
  const remoteParticipants = normalizeParticipants(payload.participants);
  const remoteUnlinkedAtMs = new Date(payload.unlinkedAt).getTime();
  if (Number.isNaN(remoteUnlinkedAtMs) || remoteUnlinkedAtMs <= 0) {
    return false;
  }
  const localJoinedAtMs = syncState.joinedAt
    ? new Date(syncState.joinedAt).getTime()
    : 0;
  const happenedAfterJoin =
    !localJoinedAtMs || remoteUnlinkedAtMs >= localJoinedAtMs;

  return happenedAfterJoin && remoteParticipants.length <= 1;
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

  if (shouldTriggerBilateralUnlink(payload)) {
    const who =
      typeof payload.lastUnlinkedBy === 'string' && payload.lastUnlinkedBy.trim()
        ? payload.lastUnlinkedBy.trim()
        : 'Outro aparelho';
    await resetLocalSessionState({
      peerDisconnectedNotice: `Sincronização encerrada pelo outro dispositivo (${who}).`,
    });
    return true;
  }

  const resolvedHostId =
    syncState.hostDeviceId || resolveHostDeviceIdFromPayload(payload);
  const resolvedRole =
    syncState.role ||
    (resolvedHostId && resolvedHostId === deviceId ? 'host' : 'guest');

  const filteredView = buildStarFilteredViewFromPayload(payload, {
    role: resolvedRole,
    deviceId,
    hostDeviceId: resolvedHostId,
  });

  // Preserve local-only saveLocalCopyOnUnlink flags on remote lists & reminders during live updates
  const [currentLocalLists, currentLocalReminders] = await Promise.all([
    loadLists().catch(() => []),
    loadReminderLists().catch(() => []),
  ]);
  const copyListFlagById = new Map();
  currentLocalLists.forEach((l) => {
    if (l?.id && l.saveLocalCopyOnUnlink === true) {
      copyListFlagById.set(l.id, true);
    }
  });
  const copyReminderFlagById = new Map();
  currentLocalReminders.forEach((r) => {
    if (r?.id && r.saveLocalCopyOnUnlink === true) {
      copyReminderFlagById.set(r.id, true);
    }
  });
  const listsWithPreservedCopyFlag = filteredView.shoppingLists.map((l) =>
    copyListFlagById.has(l.id) ? { ...l, saveLocalCopyOnUnlink: true } : l
  );
  const remindersWithPreservedCopyFlag = filteredView.reminders.map((r) =>
    copyReminderFlagById.has(r.id) ? { ...r, saveLocalCopyOnUnlink: true } : r
  );

  await writeSyncedSnapshotSilently({
    shoppingLists: listsWithPreservedCopyFlag,
    reminders: remindersWithPreservedCopyFlag,
    history: filteredView.history,
  });

  const remoteParticipants = normalizeParticipants(payload.participants);
  const nextParticipants =
    remoteParticipants.length > 0
      ? upsertSelfParticipant(remoteParticipants, {
          deviceId,
          nickname: syncState.nickname,
          joinedAt: syncState.joinedAt,
        })
      : syncState.participants;

  const syncedAt = rowUpdatedAt || new Date().toISOString();
  lastAppliedRemoteUpdatedAt = syncedAt;
  await setLastSyncedAt(syncedAt);
  updateSyncState({
    participants: nextParticipants,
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
        if (!syncState.isLinked) return;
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
        if (!syncState.isLinked || syncState.roomId !== roomId) {
          return;
        }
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
  explicitRoomId = null,
  payloadMeta = null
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
    const nickname = await getDeviceNickname();
    const snapshot =
      overrideSnapshot || (await readCurrentLocalSnapshot(deviceId, nickname));
    const nowIso = new Date().toISOString();

    const participants = Array.isArray(payloadMeta?.participants)
      ? normalizeParticipants(payloadMeta.participants)
      : upsertSelfParticipant(syncState.participants, {
          deviceId,
          nickname,
          joinedAt: syncState.joinedAt || nowIso,
        });

    const effectiveRole = payloadMeta?.role || syncState.role || 'host';
    const effectiveHostId =
      payloadMeta?.hostDeviceId ||
      syncState.hostDeviceId ||
      (effectiveRole === 'host' ? deviceId : null);

    let nextPartitions =
      payloadMeta?.partitions && typeof payloadMeta.partitions === 'object'
        ? { ...payloadMeta.partitions }
        : { ...lastRoomPartitions };

    const ownSnapshot = extractOwnedSnapshot(snapshot, deviceId);

    if (effectiveRole === 'guest') {
      // Guest publishes its own items AND merges any co-edited Host-owned lists/reminders back into Host's partition,
      // while never touching other guests' partitions (preserving Guest-to-Guest isolation).
      if (!payloadMeta?.partitions && supabase && targetRoomId) {
        try {
          const { data: latestRow } = await supabase
            .from(SYNC_TABLE)
            .select('payload')
            .eq('room_id', targetRoomId)
            .maybeSingle();
          if (
            latestRow?.payload?.partitions &&
            typeof latestRow.payload.partitions === 'object'
          ) {
            nextPartitions = { ...latestRow.payload.partitions };
          }
        } catch {
          // keep cached lastRoomPartitions
        }
      }
      nextPartitions[deviceId] = ownSnapshot;
      if (effectiveHostId && effectiveHostId !== deviceId) {
        const hostOwnedFromGuest = extractOwnedSnapshot(
          snapshot,
          effectiveHostId
        );
        const existingHostPart = nextPartitions[effectiveHostId] || {
          shoppingLists: [],
          reminders: [],
          history: [],
        };
        nextPartitions[effectiveHostId] = mergeSnapshotsOnJoin(
          existingHostPart,
          hostOwnedFromGuest
        );
      }
    } else {
      // Host owns the room: partition all allowed lists/reminders/history by ownerDeviceId
      const grouped = {};
      const groupByOwner = (arr, key) => {
        (Array.isArray(arr) ? arr : []).forEach((item) => {
          const owner = item?.ownerDeviceId || item?.createdByDeviceId || deviceId;
          if (!grouped[owner]) {
            grouped[owner] = {
              shoppingLists: [],
              reminders: [],
              history: [],
              updatedAt: nowIso,
            };
          }
          grouped[owner][key].push(item);
        });
      };
      groupByOwner(snapshot.shoppingLists, 'shoppingLists');
      groupByOwner(snapshot.reminders, 'reminders');
      groupByOwner(snapshot.history, 'history');

      if (!grouped[deviceId]) {
        grouped[deviceId] = ownSnapshot;
      }
      nextPartitions = {
        ...nextPartitions,
        ...grouped,
      };
    }

    lastRoomPartitions = { ...nextPartitions };
    const hostPartition =
      (effectiveHostId && nextPartitions[effectiveHostId]) || ownSnapshot;

    const cleanPayload = sanitizeJsonPayload({
      hostDeviceId: effectiveHostId || deviceId,
      partitions: nextPartitions,
      // Backward-compatible top-level arrays contain only Host's own data (never other guests)
      shoppingLists: Array.isArray(hostPartition.shoppingLists)
        ? hostPartition.shoppingLists
        : [],
      reminders: Array.isArray(hostPartition.reminders)
        ? hostPartition.reminders
        : [],
      history: Array.isArray(hostPartition.history)
        ? hostPartition.history
        : [],
      participants,
      lastUnlinkedBy:
        payloadMeta && payloadMeta.lastUnlinkedBy !== undefined
          ? payloadMeta.lastUnlinkedBy
          : null,
      unlinkedAt:
        payloadMeta && payloadMeta.unlinkedAt !== undefined
          ? payloadMeta.unlinkedAt
          : null,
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
      participants,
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
      if (syncState.isLinked && syncState.roomId) {
        if (syncState.pendingPush) {
          pushLocalSnapshotToRoom().catch(() => {});
        } else {
          forceSyncNow().catch(() => {});
        }
      }
    };
    window.addEventListener('online', webOnlineHandler);
  }

  const [
    deviceId,
    nickname,
    storedRoomId,
    storedJoinedAt,
    storedLastSynced,
    storedPending,
    storedRole,
    storedHostDeviceId,
  ] = await Promise.all([
    getOrCreateDeviceId(),
    getDeviceNickname(),
    AsyncStorage.getItem(SYNC_ROOM_ID_KEY).catch(() => null),
    AsyncStorage.getItem(SYNC_JOINED_AT_KEY).catch(() => null),
    AsyncStorage.getItem(SYNC_LAST_SYNCED_AT_KEY).catch(() => null),
    AsyncStorage.getItem(SYNC_PENDING_PUSH_KEY).catch(() => null),
    AsyncStorage.getItem(SYNC_ROLE_KEY).catch(() => null),
    AsyncStorage.getItem(SYNC_HOST_DEVICE_ID_KEY).catch(() => null),
  ]);

  const validRoomId = parseSyncRoomInput(storedRoomId);
  const pending = storedPending === 'true';

  if (!validRoomId) {
    updateSyncState({
      initialized: true,
      isLinked: false,
      role: null,
      hostDeviceId: null,
      roomId: null,
      deviceId,
      nickname,
      participants: [],
      joinedAt: null,
      status: 'unlinked',
      realtimeStatus: 'idle',
      lastSyncedAt: null,
      pendingPush: false,
      lastError: '',
      lastErrorDetail: '',
    });
    return getSyncState();
  }

  const joinedAt = storedJoinedAt || storedLastSynced || new Date().toISOString();
  const resolvedRole =
    storedRole === 'host' || storedRole === 'guest'
      ? storedRole
      : storedHostDeviceId && storedHostDeviceId !== deviceId
        ? 'guest'
        : 'host';
  const resolvedHostId =
    storedHostDeviceId || (resolvedRole === 'host' ? deviceId : null);
  lastAppliedRemoteUpdatedAt = storedLastSynced || null;

  updateSyncState({
    initialized: true,
    isLinked: true,
    role: resolvedRole,
    hostDeviceId: resolvedHostId,
    roomId: validRoomId,
    deviceId,
    nickname,
    joinedAt,
    participants: upsertSelfParticipant([], { deviceId, nickname, joinedAt }),
    status: supabase ? (pending ? 'syncing' : 'synced') : 'offline',
    realtimeStatus: supabase ? 'subscribing' : 'idle',
    lastSyncedAt: storedLastSynced || null,
    pendingPush: pending,
    lastError: supabase ? '' : getSupabaseConfigError() || '',
    lastErrorDetail: '',
    peerDisconnectedNotice: '',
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
        } else if (data && data.payload) {
          if (shouldTriggerBilateralUnlink(data.payload)) {
            const who =
              typeof data.payload.lastUnlinkedBy === 'string' &&
              data.payload.lastUnlinkedBy.trim()
                ? data.payload.lastUnlinkedBy.trim()
                : 'Outro aparelho';
            await resetLocalSessionState({
              peerDisconnectedNotice: `Sincronização encerrada pelo outro dispositivo (${who}).`,
            });
          } else {
            const remoteParticipants = normalizeParticipants(
              data.payload.participants
            );
            const selfEntry = remoteParticipants.find(
              (p) => p?.deviceId === deviceId
            );
            const needsHeartbeatRefresh =
              !selfEntry ||
              selfEntry.appVersion !== APP_VERSION ||
              (nickname && selfEntry.nickname !== nickname);

            const refreshedParticipants = upsertSelfParticipant(
              remoteParticipants,
              {
                deviceId,
                nickname,
                joinedAt,
              }
            );
            updateSyncState({ participants: refreshedParticipants });

            await applyRemoteRowIfNeeded(data);

            if (needsHeartbeatRefresh && syncState.isLinked) {
              await pushLocalSnapshotToRoom(null, validRoomId, {
                role: resolvedRole,
                hostDeviceId: resolvedHostId,
                participants: refreshedParticipants,
                lastUnlinkedBy: null,
                unlinkedAt: null,
              });
            }
          }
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

export async function startSharingRoom(rawNickname) {
  const effectiveNickname =
    rawNickname !== undefined
      ? await setDeviceNickname(rawNickname)
      : await getDeviceNickname();

  if (!effectiveNickname || effectiveNickname.trim().length < 2) {
    throw createSyncError(
      'Informe seu nome ou apelido antes de gerar ou ler um QR Code.',
      'Apelido do dispositivo deve conter ao menos 2 caracteres.',
      'NICKNAME_REQUIRED'
    );
  }

  if (!supabase) {
    const configErrMsg = getSupabaseConfigError();
    const detail =
      'A sincronização em nuvem não está disponível nesta versão do aplicativo.';
    console.error('[SyncService] startSharingRoom config error:', detail);
    updateSyncState({
      status: 'error',
      lastError: configErrMsg,
      lastErrorDetail: detail,
    });
    throw createSyncError(configErrMsg, detail, 'SUPABASE_NOT_CONFIGURED');
  }

  const deviceId = await getOrCreateDeviceId();
  const wasAlreadyHostOfSameRoom = Boolean(
    syncState.isLinked &&
      syncState.roomId &&
      syncState.role === 'host' &&
      syncState.hostDeviceId === deviceId
  );

  // If device was previously a guest in another host's room, always create a fresh Host room
  if (syncState.isLinked && !wasAlreadyHostOfSameRoom) {
    clearTimers();
    await unsubscribeRealtimeChannel();
    lastRoomPartitions = {};
  }

  const roomId = wasAlreadyHostOfSameRoom ? syncState.roomId : generateUuidV4();
  const joinedAt = new Date().toISOString();
  const initialParticipants = upsertSelfParticipant(
    wasAlreadyHostOfSameRoom ? syncState.participants : [],
    {
      deviceId,
      nickname: effectiveNickname,
      joinedAt,
    }
  );

  const localSnap = await readCurrentLocalSnapshot(deviceId, effectiveNickname);
  const ownOnlySnap = extractOwnedSnapshot(localSnap, deviceId);

  const pushRes = await pushLocalSnapshotToRoom(ownOnlySnap, roomId, {
    role: 'host',
    hostDeviceId: deviceId,
    partitions: { [deviceId]: ownOnlySnap },
    participants: initialParticipants,
    lastUnlinkedBy: null,
    unlinkedAt: null,
  });

  if (!pushRes.ok) {
    if (!wasAlreadyHostOfSameRoom) {
      updateSyncState({
        initialized: true,
        isLinked: false,
        role: null,
        hostDeviceId: null,
        roomId: null,
        participants: [],
        joinedAt: null,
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

  await Promise.all([
    AsyncStorage.setItem(SYNC_ROOM_ID_KEY, roomId),
    AsyncStorage.setItem(SYNC_JOINED_AT_KEY, joinedAt),
    AsyncStorage.setItem(SYNC_ROLE_KEY, 'host'),
    AsyncStorage.setItem(SYNC_HOST_DEVICE_ID_KEY, deviceId),
  ]);

  updateSyncState({
    initialized: true,
    isLinked: true,
    role: 'host',
    hostDeviceId: deviceId,
    roomId,
    nickname: effectiveNickname,
    participants: initialParticipants,
    joinedAt,
    status: 'synced',
    lastError: '',
    lastErrorDetail: '',
    peerDisconnectedNotice: '',
  });

  await subscribeToRoomRealtime(roomId);
  return getSyncState();
}

export const createOrShareRoom = startSharingRoom;

export async function joinSyncRoom(rawInput, rawNickname) {
  const effectiveNickname =
    rawNickname !== undefined
      ? await setDeviceNickname(rawNickname)
      : await getDeviceNickname();

  if (!effectiveNickname || effectiveNickname.trim().length < 2) {
    throw createSyncError(
      'Informe seu nome ou apelido antes de gerar ou ler um QR Code.',
      'Apelido do dispositivo deve conter ao menos 2 caracteres.',
      'NICKNAME_REQUIRED'
    );
  }

  const roomId = parseSyncRoomInput(rawInput);
  if (!roomId) {
    throw createSyncError(
      'Código QR inválido. Use um QR Code gerado em "Sincronizar App > Compartilhar QR Code".',
      'O código informado não é um código de sincronização válido.'
    );
  }

  if (!supabase) {
    const configErrMsg = getSupabaseConfigError();
    const detail =
      'A sincronização em nuvem não está disponível nesta versão do aplicativo.';
    console.error('[SyncService] joinSyncRoom config error:', detail);
    throw createSyncError(configErrMsg, detail, 'SUPABASE_NOT_CONFIGURED');
  }

  const deviceId = await getOrCreateDeviceId();
  const wasLinked = syncState.isLinked;
  updateSyncState({
    status: 'syncing',
    lastError: '',
    lastErrorDetail: '',
    peerDisconnectedNotice: '',
  });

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

  const joinedAt = new Date().toISOString();
  const roomHostDeviceId = resolveHostDeviceIdFromPayload(remoteRow.payload);
  const nextParticipants = upsertSelfParticipant(
    remoteRow.payload.participants,
    {
      deviceId,
      nickname: effectiveNickname,
      joinedAt,
    }
  );

  // Guest only receives Host's items + own items (never other guests' items)
  const remoteHostAndSelfView = buildStarFilteredViewFromPayload(
    remoteRow.payload,
    {
      role: 'guest',
      deviceId,
      hostDeviceId: roomHostDeviceId,
    }
  );
  const localSnap = await readCurrentLocalSnapshot(deviceId, effectiveNickname);
  const ownLocalSnap = extractOwnedSnapshot(localSnap, deviceId);
  const merged = mergeSnapshotsOnJoin(ownLocalSnap, remoteHostAndSelfView);

  await writeSyncedSnapshotSilently(merged);

  const existingPartitions =
    remoteRow.payload.partitions &&
    typeof remoteRow.payload.partitions === 'object'
      ? { ...remoteRow.payload.partitions }
      : {};
  existingPartitions[deviceId] = extractOwnedSnapshot(merged, deviceId);

  const pushRes = await pushLocalSnapshotToRoom(ownLocalSnap, roomId, {
    role: 'guest',
    hostDeviceId: roomHostDeviceId,
    partitions: existingPartitions,
    participants: nextParticipants,
    lastUnlinkedBy: null,
    unlinkedAt: null,
  });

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

  await Promise.all([
    AsyncStorage.setItem(SYNC_ROOM_ID_KEY, roomId),
    AsyncStorage.setItem(SYNC_JOINED_AT_KEY, joinedAt),
    AsyncStorage.setItem(SYNC_ROLE_KEY, 'guest'),
    roomHostDeviceId
      ? AsyncStorage.setItem(SYNC_HOST_DEVICE_ID_KEY, roomHostDeviceId)
      : AsyncStorage.removeItem(SYNC_HOST_DEVICE_ID_KEY),
  ]);
  lastAppliedRemoteUpdatedAt =
    pushRes.syncedAt || remoteRow.updated_at || joinedAt;

  updateSyncState({
    initialized: true,
    isLinked: true,
    role: 'guest',
    hostDeviceId: roomHostDeviceId,
    roomId,
    nickname: effectiveNickname,
    participants: nextParticipants,
    joinedAt,
    status: 'synced',
    lastError: '',
    lastErrorDetail: '',
    peerDisconnectedNotice: '',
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

export const joinRoom = joinSyncRoom;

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
    const nickname = await getDeviceNickname();
    let pushRes;

    if (remoteRow && remoteRow.payload) {
      if (shouldTriggerBilateralUnlink(remoteRow.payload)) {
        const who = remoteRow.payload.lastUnlinkedBy || 'Outro aparelho';
        await resetLocalSessionState({
          peerDisconnectedNotice: `Sincronização encerrada pelo outro dispositivo (${who}).`,
        });
        return {
          ok: false,
          message: `Sincronização encerrada pelo outro dispositivo (${who}).`,
          detail: '',
        };
      }

      const nextParticipants = upsertSelfParticipant(
        remoteRow.payload.participants,
        {
          deviceId,
          nickname,
          joinedAt: syncState.joinedAt,
        }
      );

      const resolvedHostId =
        syncState.hostDeviceId ||
        resolveHostDeviceIdFromPayload(remoteRow.payload);
      const resolvedRole =
        syncState.role ||
        (resolvedHostId && resolvedHostId === deviceId ? 'host' : 'guest');

      const remoteFilteredView = buildStarFilteredViewFromPayload(
        remoteRow.payload,
        {
          role: resolvedRole,
          deviceId,
          hostDeviceId: resolvedHostId,
        }
      );

      const localSnap = await readCurrentLocalSnapshot(deviceId, nickname);
      const merged = mergeSnapshotsOnJoin(localSnap, remoteFilteredView);
      await writeSyncedSnapshotSilently(merged);
      if (
        remoteRow.updated_by !== deviceId &&
        typeof remoteAppliedCallback === 'function'
      ) {
        remoteAppliedCallback();
      }
      pushRes = await pushLocalSnapshotToRoom(merged, null, {
        role: resolvedRole,
        hostDeviceId: resolvedHostId,
        participants: nextParticipants,
        lastUnlinkedBy: null,
        unlinkedAt: null,
      });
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
  const activeRoomId = syncState.roomId;
  const deviceId = await getOrCreateDeviceId();
  const effectiveNickname = await getDeviceNickname();

  // Propagate bilateral unlink to peers BEFORE clearing local session state
  if (supabase && activeRoomId) {
    try {
      const { data: currentRow } = await supabase
        .from(SYNC_TABLE)
        .select('*')
        .eq('room_id', activeRoomId)
        .maybeSingle();

      const existingPayload =
        currentRow?.payload && typeof currentRow.payload === 'object'
          ? currentRow.payload
          : await readCurrentLocalSnapshot();

      const remainingParticipants = normalizeParticipants(
        existingPayload.participants
      ).filter((p) => p.deviceId !== deviceId);

      const unlinkedAt = new Date().toISOString();
      const cleanPayload = sanitizeJsonPayload({
        ...existingPayload,
        participants: remainingParticipants,
        lastUnlinkedBy: effectiveNickname,
        unlinkedAt,
        updatedAt: unlinkedAt,
      });

      await supabase
        .from(SYNC_TABLE)
        .upsert(
          {
            room_id: activeRoomId,
            payload: cleanPayload,
            updated_at: unlinkedAt,
            updated_by: deviceId,
          },
          { onConflict: 'room_id' }
        )
        .select()
        .single();
    } catch (err) {
      console.warn(
        '[SyncService] Aviso ao propagar desvinculação bilateral:',
        err?.message || err
      );
    }
  }

  await resetLocalSessionState({ peerDisconnectedNotice: '' });
  return getSyncState();
}

export const unlinkRoom = unlinkSyncRoom;

/**
 * LGPD full erasure: removes this device from any active sync room (or deletes
 * the `sync_rooms` row if this device is Host or the last remaining participant)
 * and clears all local sync identifiers.
 */
export async function purgeSyncRoomOnFullErase() {
  const activeRoomId = syncState.roomId;
  const activeRole = syncState.role;
  const deviceId = await getOrCreateDeviceId();

  if (supabase && activeRoomId) {
    try {
      const { data: currentRow } = await supabase
        .from(SYNC_TABLE)
        .select('*')
        .eq('room_id', activeRoomId)
        .maybeSingle();

      const existingPayload =
        currentRow?.payload && typeof currentRow.payload === 'object'
          ? currentRow.payload
          : null;
      const remainingParticipants = existingPayload
        ? normalizeParticipants(existingPayload.participants).filter(
            (p) => p.deviceId !== deviceId
          )
        : [];

      if (activeRole === 'host' || remainingParticipants.length === 0) {
        await supabase
          .from(SYNC_TABLE)
          .delete()
          .eq('room_id', activeRoomId);
      } else if (existingPayload) {
        const nextPartitions =
          existingPayload.partitions &&
          typeof existingPayload.partitions === 'object'
            ? { ...existingPayload.partitions }
            : {};
        delete nextPartitions[deviceId];

        const nowIso = new Date().toISOString();
        const cleanPayload = sanitizeJsonPayload({
          ...existingPayload,
          partitions: nextPartitions,
          participants: remainingParticipants,
          updatedAt: nowIso,
        });

        await supabase
          .from(SYNC_TABLE)
          .upsert(
            {
              room_id: activeRoomId,
              payload: cleanPayload,
              updated_at: nowIso,
              updated_by: deviceId,
            },
            { onConflict: 'room_id' }
          );
      }
    } catch (err) {
      console.warn(
        '[SyncService] Aviso ao remover sala na exclusão LGPD:',
        err?.message || err
      );
    }
  }

  await resetLocalSessionState({ peerDisconnectedNotice: '' });
  await Promise.all([
    AsyncStorage.removeItem(SYNC_DEVICE_ID_KEY).catch(() => {}),
    AsyncStorage.removeItem(SYNC_NICKNAME_KEY).catch(() => {}),
  ]);
  updateSyncState({ deviceId: null, nickname: '' });
}

export function getListOriginInfo(list, activeSyncState) {
  if (!activeSyncState?.isLinked || !list) return null;
  const selfId = activeSyncState.deviceId || null;
  const ownerId = list.ownerDeviceId || list.createdByDeviceId || null;
  if (!ownerId || !selfId || ownerId === selfId) {
    return { isOwn: true, label: 'Minha lista' };
  }
  const participants = Array.isArray(activeSyncState.participants)
    ? activeSyncState.participants
    : [];
  const peerMatch = participants.find((p) => p?.deviceId === ownerId);
  const ownerName =
    peerMatch?.nickname ||
    list.createdByNickname ||
    list.ownerNickname ||
    'Outro aparelho';
  return { isOwn: false, label: `Lista de ${ownerName}` };
}

export function getReminderOriginInfo(reminder, activeSyncState) {
  if (!activeSyncState?.isLinked || !reminder) return null;
  const selfId = activeSyncState.deviceId || null;
  const ownerId = reminder.ownerDeviceId || reminder.createdByDeviceId || null;
  if (!ownerId || !selfId || ownerId === selfId) {
    return { isOwn: true, label: 'Meu lembrete' };
  }
  const participants = Array.isArray(activeSyncState.participants)
    ? activeSyncState.participants
    : [];
  const peerMatch = participants.find((p) => p?.deviceId === ownerId);
  const ownerName =
    peerMatch?.nickname ||
    reminder.createdByNickname ||
    reminder.ownerNickname ||
    'Outro aparelho';
  return { isOwn: false, label: `Lembrete de ${ownerName}` };
}
