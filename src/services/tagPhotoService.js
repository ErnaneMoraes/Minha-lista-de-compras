import { Platform, Image } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LegacyFileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import {
  supabase,
  SUPABASE_TAG_BUCKET,
  SUPABASE_TAG_PHOTOS_TABLE,
} from './supabaseClient';

export const RETENTION_DAY_OPTIONS = [30, 60, 90, 120];
export const DEFAULT_RETENTION_DAYS = 60;

const DEVICE_ID_STORAGE_KEY = '@minha_lista_compras:sync_device_id';
export const SOFT_DELETED_TAG_PATHS_KEY =
  '@minha_lista_compras:soft_deleted_tag_paths';

const MAX_TAG_WIDTH = 800;
const JPEG_COMPRESS = 0.75;

export const TAG_PHOTOS_DIR = LegacyFileSystem.documentDirectory
  ? `${LegacyFileSystem.documentDirectory}tag_photos/`
  : null;

const BASE64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function base64ToUint8Array(base64) {
  const clean = String(base64 || '')
    .replace(/^data:[^;]+;base64,/, '')
    .replace(/[^A-Za-z0-9+/=]/g, '');
  if (!clean) return new Uint8Array(0);

  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  const byteLength = Math.floor((clean.length * 3) / 4) - padding;
  const bytes = new Uint8Array(Math.max(0, byteLength));

  let byteIdx = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const c1 = BASE64_CHARS.indexOf(clean[i]);
    const c2 = BASE64_CHARS.indexOf(clean[i + 1]);
    const c3 = clean[i + 2] === '=' ? 0 : BASE64_CHARS.indexOf(clean[i + 2]);
    const c4 = clean[i + 3] === '=' ? 0 : BASE64_CHARS.indexOf(clean[i + 3]);

    const triplet = (c1 << 18) | (c2 << 12) | (c3 << 6) | c4;
    if (byteIdx < byteLength) bytes[byteIdx++] = (triplet >> 16) & 0xff;
    if (byteIdx < byteLength && clean[i + 2] !== '=') {
      bytes[byteIdx++] = (triplet >> 8) & 0xff;
    }
    if (byteIdx < byteLength && clean[i + 3] !== '=') {
      bytes[byteIdx++] = triplet & 0xff;
    }
  }
  return bytes;
}

function uint8ArrayToBase64(bytes) {
  if (!bytes || bytes.length === 0) return '';
  let result = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b1 = bytes[i];
    const hasB2 = i + 1 < bytes.length;
    const hasB3 = i + 2 < bytes.length;
    const b2 = hasB2 ? bytes[i + 1] : 0;
    const b3 = hasB3 ? bytes[i + 2] : 0;

    const triplet = (b1 << 16) | (b2 << 8) | b3;
    result += BASE64_CHARS[(triplet >> 18) & 0x3f];
    result += BASE64_CHARS[(triplet >> 12) & 0x3f];
    result += hasB2 ? BASE64_CHARS[(triplet >> 6) & 0x3f] : '=';
    result += hasB3 ? BASE64_CHARS[triplet & 0x3f] : '=';
  }
  return result;
}

function generateLocalUuidV4() {
  try {
    if (
      typeof globalThis !== 'undefined' &&
      globalThis.crypto &&
      typeof globalThis.crypto.randomUUID === 'function'
    ) {
      return globalThis.crypto.randomUUID().toLowerCase();
    }
  } catch {
    // fallback below
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

async function getAuditDeviceId() {
  try {
    const stored = await AsyncStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (stored && stored.trim()) return stored.trim();
  } catch {
    // ignore read error
  }
  const generated = generateLocalUuidV4();
  try {
    await AsyncStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
  } catch {
    // ignore write error
  }
  return generated;
}

function sanitizeFilename(filename) {
  if (!filename || typeof filename !== 'string') return null;
  const base = filename.replace(/\\/g, '/').split('/').pop();
  if (!base || !/^[a-zA-Z0-9._-]+$/.test(base)) return null;
  return base;
}

function sanitizePathSegment(value, fallback = 'geral') {
  const cleaned = String(value || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

function isRemoteOrDataUri(value) {
  if (typeof value !== 'string') return false;
  return /^(https?:\/\/|data:image\/)/i.test(value.trim());
}

function extractStoragePathFromUrl(url) {
  if (typeof url !== 'string') return null;
  const marker = `/${SUPABASE_TAG_BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  const candidate = url.slice(idx + marker.length).split('?')[0].trim();
  return candidate ? candidate.replace(/^\/+/, '') : null;
}

function getSupabasePublicUrl(storagePath) {
  if (!supabase || !storagePath) return null;
  try {
    const cleanPath = String(storagePath).replace(/^\/+/, '');
    const { data } = supabase.storage
      .from(SUPABASE_TAG_BUCKET)
      .getPublicUrl(cleanPath);
    return data?.publicUrl || null;
  } catch {
    return null;
  }
}

async function loadSoftDeletedTagPaths() {
  try {
    const raw = await AsyncStorage.getItem(SOFT_DELETED_TAG_PATHS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((p) => typeof p === 'string' && p.trim()));
  } catch {
    return new Set();
  }
}

async function recordSoftDeletedTagPaths(paths = []) {
  const valid = (Array.isArray(paths) ? paths : [])
    .map((p) => String(p || '').trim().replace(/^\/+/, ''))
    .filter(Boolean);
  if (valid.length === 0) return;

  try {
    const existing = await loadSoftDeletedTagPaths();
    valid.forEach((p) => existing.add(p));
    await AsyncStorage.setItem(
      SOFT_DELETED_TAG_PATHS_KEY,
      JSON.stringify(Array.from(existing))
    );
  } catch {
    // ignore local soft-delete ledger errors
  }
}

async function unmarkSoftDeletedTagPath(storagePath) {
  const clean = String(storagePath || '').trim().replace(/^\/+/, '');
  if (!clean) return;
  try {
    const existing = await loadSoftDeletedTagPaths();
    if (existing.delete(clean)) {
      await AsyncStorage.setItem(
        SOFT_DELETED_TAG_PATHS_KEY,
        JSON.stringify(Array.from(existing))
      );
    }
  } catch {
    // ignore
  }
}

export async function upsertTagPhotoAudit({
  storagePath,
  publicUrl = null,
  deviceId = null,
  productName = null,
  extractedPrice = null,
  consentAccepted = true,
} = {}) {
  if (!supabase || !storagePath) return false;
  const cleanPath = String(storagePath).trim().replace(/^\/+/, '');
  if (!cleanPath) return false;

  try {
    const resolvedDeviceId = deviceId || (await getAuditDeviceId());
    const numericPrice = Number(extractedPrice);
    const { error } = await supabase
      .from(SUPABASE_TAG_PHOTOS_TABLE)
      .upsert(
        {
          storage_path: cleanPath,
          public_url: publicUrl || getSupabasePublicUrl(cleanPath) || '',
          device_id: resolvedDeviceId,
          product_name:
            productName && String(productName).trim()
              ? String(productName).trim()
              : null,
          extracted_price:
            Number.isFinite(numericPrice) && numericPrice > 0
              ? numericPrice
              : null,
          consent_accepted: Boolean(consentAccepted),
          deleted_at: null,
        },
        { onConflict: 'storage_path' }
      );
    if (error) {
      console.warn(
        '[TagPhotoService] Aviso ao registrar auditoria em tag_photos:',
        error.message || error
      );
      return false;
    }
    return true;
  } catch (err) {
    console.warn(
      '[TagPhotoService] Erro ignorado ao registrar tag_photos:',
      err?.message || err
    );
    return false;
  }
}

export async function updateTagPhotoAuditMetadata(
  storagePath,
  { productName = null, extractedPrice = null } = {}
) {
  if (!supabase || !storagePath) return false;
  const cleanPath = String(storagePath).trim().replace(/^\/+/, '');
  if (!cleanPath) return false;

  const patch = {};
  if (productName && String(productName).trim()) {
    patch.product_name = String(productName).trim();
  }
  const numericPrice = Number(extractedPrice);
  if (Number.isFinite(numericPrice) && numericPrice > 0) {
    patch.extracted_price = numericPrice;
  }
  if (Object.keys(patch).length === 0) return false;

  try {
    const { error } = await supabase
      .from(SUPABASE_TAG_PHOTOS_TABLE)
      .update(patch)
      .eq('storage_path', cleanPath);
    if (error) {
      console.warn(
        '[TagPhotoService] Aviso ao atualizar metadados em tag_photos:',
        error.message || error
      );
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function softDeleteMultipleTagPhotos(storagePaths = []) {
  const cleanPaths = Array.from(
    new Set(
      (Array.isArray(storagePaths) ? storagePaths : [storagePaths])
        .map((p) => String(p || '').trim().replace(/^\/+/, ''))
        .filter(Boolean)
    )
  );
  if (cleanPaths.length === 0) return false;

  await recordSoftDeletedTagPaths(cleanPaths);

  if (!supabase) return true;
  try {
    const deletedAtIso = new Date().toISOString();
    const { error } = await supabase
      .from(SUPABASE_TAG_PHOTOS_TABLE)
      .update({ deleted_at: deletedAtIso })
      .in('storage_path', cleanPaths);
    if (error) {
      console.warn(
        '[TagPhotoService] Aviso no soft delete em tag_photos (arquivo preservado no bucket):',
        error.message || error
      );
      return false;
    }
    return true;
  } catch (err) {
    console.warn(
      '[TagPhotoService] Erro ignorado no soft delete em tag_photos:',
      err?.message || err
    );
    return false;
  }
}

export async function softDeleteTagPhoto(storagePath) {
  return softDeleteMultipleTagPhotos([storagePath]);
}

export function getTagPhotoUri(photoOrFilename) {
  if (!photoOrFilename) return null;

  if (typeof photoOrFilename === 'object') {
    if (isRemoteOrDataUri(photoOrFilename.tagPhotoUrl)) {
      return photoOrFilename.tagPhotoUrl.trim();
    }
    if (photoOrFilename.tagPhotoPath) {
      const publicUrl = getSupabasePublicUrl(photoOrFilename.tagPhotoPath);
      if (publicUrl) return publicUrl;
    }
    if (Platform.OS !== 'web' && photoOrFilename.photoFilename) {
      const safe = sanitizeFilename(photoOrFilename.photoFilename);
      if (safe && TAG_PHOTOS_DIR) {
        return `${TAG_PHOTOS_DIR}${safe}`;
      }
    }
    return null;
  }

  const str = String(photoOrFilename).trim();
  if (!str) return null;
  if (isRemoteOrDataUri(str)) {
    return str;
  }
  if (str.startsWith('tags/')) {
    const publicUrl = getSupabasePublicUrl(str);
    if (publicUrl) return publicUrl;
  }
  if (Platform.OS !== 'web' && TAG_PHOTOS_DIR) {
    const safe = sanitizeFilename(str);
    if (safe) return `${TAG_PHOTOS_DIR}${safe}`;
  }
  return null;
}

export async function ensureTagPhotosDir() {
  if (!TAG_PHOTOS_DIR || Platform.OS === 'web') return false;
  try {
    const info = await LegacyFileSystem.getInfoAsync(TAG_PHOTOS_DIR);
    if (!info.exists) {
      await LegacyFileSystem.makeDirectoryAsync(TAG_PHOTOS_DIR, {
        intermediates: true,
      });
    }
    return true;
  } catch (err) {
    console.warn('Erro ao criar pasta tag_photos:', err);
    return false;
  }
}

function getImageDimensions(uri) {
  return new Promise((resolve) => {
    Image.getSize(
      uri,
      (width, height) => resolve({ width, height }),
      () => resolve({ width: 0, height: 0 })
    );
  });
}

function compressWebImageToJpeg(sourceUri) {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined' || typeof window === 'undefined') {
      reject(new Error('Ambiente Web indisponível para compressão de imagem.'));
      return;
    }
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const naturalW = img.naturalWidth || img.width || MAX_TAG_WIDTH;
        const naturalH = img.naturalHeight || img.height || MAX_TAG_WIDTH;
        const scale = naturalW > MAX_TAG_WIDTH ? MAX_TAG_WIDTH / naturalW : 1;
        const targetW = Math.max(1, Math.round(naturalW * scale));
        const targetH = Math.max(1, Math.round(naturalH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Contexto Canvas 2D indisponível.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const dataUrl = canvas.toDataURL('image/jpeg', JPEG_COMPRESS);
        const base64 = dataUrl.split(',')[1] || '';
        const bytes = base64ToUint8Array(base64);
        resolve({ bytes, dataUrl, base64, tempUri: null });
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => {
      reject(new Error('Não foi possível carregar a imagem na Web.'));
    };
    img.src = sourceUri;
  });
}

async function compressTagImageToJpeg(sourceUri) {
  if (Platform.OS === 'web') {
    return compressWebImageToJpeg(sourceUri);
  }

  const { width } = await getImageDimensions(sourceUri);
  const actions =
    width > MAX_TAG_WIDTH ? [{ resize: { width: MAX_TAG_WIDTH } }] : [];

  const manipulated = await ImageManipulator.manipulateAsync(
    sourceUri,
    actions,
    {
      compress: JPEG_COMPRESS,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    }
  );

  let base64 = manipulated?.base64 || '';
  if (!base64 && manipulated?.uri) {
    base64 = await LegacyFileSystem.readAsStringAsync(manipulated.uri, {
      encoding: 'base64',
    });
  }
  const bytes = base64ToUint8Array(base64);
  return {
    bytes,
    base64,
    dataUrl: null,
    tempUri: manipulated?.uri || null,
  };
}

export async function saveCompressedTagPhoto(sourceUri, options = {}) {
  if (!sourceUri) return null;
  if (options?.allowCloudUpload === false) {
    return null;
  }

  let tempManipulatedUri = null;
  try {
    const safeListId = sanitizePathSegment(options?.listId, 'geral');
    const safeItemPrefix = sanitizePathSegment(options?.itemId, 'tag');
    const rand = Math.random().toString(36).slice(2, 6);
    const photoFilename = `${safeItemPrefix}_${Date.now()}_${rand}.jpg`;
    const tagPhotoPath = `tags/${safeListId}/${photoFilename}`;
    const photoCapturedAt = new Date().toISOString();

    const compressed = await compressTagImageToJpeg(sourceUri);
    tempManipulatedUri = compressed.tempUri;
    const bytes = compressed.bytes;
    const photoBytes = bytes?.byteLength || 0;

    if (supabase && bytes && bytes.length > 0) {
      try {
        const { error: uploadError } = await supabase.storage
          .from(SUPABASE_TAG_BUCKET)
          .upload(tagPhotoPath, bytes, {
            contentType: 'image/jpeg',
            upsert: true,
          });

        if (!uploadError) {
          const publicUrl = getSupabasePublicUrl(tagPhotoPath);
          if (
            Platform.OS !== 'web' &&
            tempManipulatedUri &&
            tempManipulatedUri !== sourceUri
          ) {
            LegacyFileSystem.deleteAsync(tempManipulatedUri, {
              idempotent: true,
            }).catch(() => {});
          }
          if (publicUrl) {
            unmarkSoftDeletedTagPath(tagPhotoPath).catch(() => {});
            upsertTagPhotoAudit({
              storagePath: tagPhotoPath,
              publicUrl,
              productName: options?.productName || null,
              extractedPrice: options?.extractedPrice ?? null,
              consentAccepted: options?.consentAccepted !== false,
            }).catch(() => {});

            return {
              photoFilename,
              tagPhotoUrl: publicUrl,
              tagPhotoPath,
              photoCapturedAt,
              photoBytes,
              uri: publicUrl,
              storageProvider: 'supabase',
            };
          }
        } else {
          console.warn(
            'Falha no upload para o Supabase Storage; usando fallback local:',
            uploadError.message || uploadError
          );
        }
      } catch (uploadErr) {
        console.warn(
          'Erro inesperado ao enviar foto para Supabase Storage; usando fallback local:',
          uploadErr?.message || uploadErr
        );
      }
    }

    // Fallback offline/local
    if (Platform.OS === 'web') {
      const dataUrl =
        compressed.dataUrl ||
        (compressed.base64
          ? `data:image/jpeg;base64,${compressed.base64}`
          : null);
      if (!dataUrl) return null;
      return {
        photoFilename,
        tagPhotoUrl: dataUrl,
        tagPhotoPath: null,
        photoCapturedAt,
        photoBytes,
        uri: dataUrl,
        storageProvider: 'local_web',
      };
    }

    if (!TAG_PHOTOS_DIR) return null;
    const ok = await ensureTagPhotosDir();
    if (!ok) return null;

    const destUri = `${TAG_PHOTOS_DIR}${photoFilename}`;
    if (tempManipulatedUri) {
      await LegacyFileSystem.copyAsync({
        from: tempManipulatedUri,
        to: destUri,
      });
      if (tempManipulatedUri !== sourceUri) {
        LegacyFileSystem.deleteAsync(tempManipulatedUri, {
          idempotent: true,
        }).catch(() => {});
      }
    } else if (compressed.base64) {
      await LegacyFileSystem.writeAsStringAsync(destUri, compressed.base64, {
        encoding: 'base64',
      });
    }

    return {
      photoFilename,
      tagPhotoUrl: null,
      tagPhotoPath: null,
      photoCapturedAt,
      photoBytes,
      uri: destUri,
      storageProvider: 'local',
    };
  } catch (err) {
    console.warn('Erro ao salvar foto compactada da etiqueta:', err);
    if (
      Platform.OS !== 'web' &&
      tempManipulatedUri &&
      tempManipulatedUri !== sourceUri
    ) {
      LegacyFileSystem.deleteAsync(tempManipulatedUri, {
        idempotent: true,
      }).catch(() => {});
    }
    return null;
  }
}

function normalizePhotoRefs(photoRefs) {
  const rawList = Array.isArray(photoRefs) ? photoRefs : [photoRefs];
  const localFilenames = new Set();
  const remotePaths = new Set();

  for (const ref of rawList) {
    if (!ref) continue;
    if (typeof ref === 'string') {
      const trimmed = ref.trim();
      if (!trimmed) continue;
      if (trimmed.startsWith('tags/')) {
        remotePaths.add(trimmed);
      } else {
        const extracted = extractStoragePathFromUrl(trimmed);
        if (extracted) {
          remotePaths.add(extracted);
        } else {
          const safe = sanitizeFilename(trimmed);
          if (safe) localFilenames.add(safe);
        }
      }
    } else if (typeof ref === 'object') {
      if (typeof ref.tagPhotoPath === 'string' && ref.tagPhotoPath.trim()) {
        remotePaths.add(ref.tagPhotoPath.trim().replace(/^\/+/, ''));
      } else if (typeof ref.tagPhotoUrl === 'string' && ref.tagPhotoUrl.trim()) {
        const extracted = extractStoragePathFromUrl(ref.tagPhotoUrl.trim());
        if (extracted) remotePaths.add(extracted);
      }
      if (typeof ref.photoFilename === 'string' && ref.photoFilename.trim()) {
        const safe = sanitizeFilename(ref.photoFilename);
        if (safe) localFilenames.add(safe);
      }
    }
  }

  return {
    localFilenames: Array.from(localFilenames),
    remotePaths: Array.from(remotePaths),
  };
}

export async function deleteTagPhotoFile(photoRef) {
  await deleteMultipleTagPhotoFiles([photoRef]);
}

export async function deleteMultipleTagPhotoFiles(photoRefs) {
  const { localFilenames, remotePaths } = normalizePhotoRefs(photoRefs);

  const tasks = [];

  // Policy: NEVER call supabase.storage.from('etiquetas').remove(...)
  // Only execute Soft Delete in local ledger + public.tag_photos (deleted_at)
  if (remotePaths.length > 0) {
    tasks.push(softDeleteMultipleTagPhotos(remotePaths).catch(() => {}));
  }

  if (Platform.OS !== 'web' && TAG_PHOTOS_DIR && localFilenames.length > 0) {
    for (const filename of localFilenames) {
      tasks.push(
        LegacyFileSystem.deleteAsync(`${TAG_PHOTOS_DIR}${filename}`, {
          idempotent: true,
        }).catch(() => {})
      );
    }
  }

  await Promise.all(tasks);
}

/**
 * LGPD full erasure: permanently removes cloud tag photos uploaded by this deviceId
 * from Supabase Storage (`etiquetas`) and deletes corresponding rows in `public.tag_photos`,
 * plus clears local soft-delete ledger and local photo directory.
 */
export async function purgeAllCloudTagPhotosForDevice(
  deviceId,
  localPhotoRefs = []
) {
  const { localFilenames, remotePaths } = normalizePhotoRefs(localPhotoRefs);
  const pathSet = new Set(remotePaths);

  if (supabase && deviceId) {
    try {
      const { data: rowsByDevice } = await supabase
        .from(SUPABASE_TAG_PHOTOS_TABLE)
        .select('storage_path')
        .eq('device_id', deviceId);
      if (Array.isArray(rowsByDevice)) {
        rowsByDevice.forEach((row) => {
          if (row?.storage_path) pathSet.add(row.storage_path);
        });
      }
    } catch {
      // Ignore if device_id column is not present
    }

    try {
      const { data: listed } = await supabase.storage
        .from(SUPABASE_TAG_BUCKET)
        .list(deviceId, { limit: 1000 });
      if (Array.isArray(listed)) {
        listed.forEach((entry) => {
          if (entry?.name) pathSet.add(`${deviceId}/${entry.name}`);
        });
      }
    } catch {
      // Ignore listing error
    }

    const allRemotePaths = Array.from(pathSet);
    if (allRemotePaths.length > 0) {
      const BATCH_SIZE = 100;
      for (let i = 0; i < allRemotePaths.length; i += BATCH_SIZE) {
        const chunk = allRemotePaths.slice(i, i + BATCH_SIZE);
        try {
          const { error: storageErr } = await supabase.storage
            .from(SUPABASE_TAG_BUCKET)
            .remove(chunk);
          if (storageErr) {
            console.warn(
              '[TagPhotoService] Aviso ao remover arquivos do bucket:',
              storageErr.message || storageErr
            );
          }
        } catch (storageCatchErr) {
          console.warn(
            '[TagPhotoService] Erro ao remover arquivos do bucket:',
            storageCatchErr?.message || storageCatchErr
          );
        }

        try {
          const { error: dbErr } = await supabase
            .from(SUPABASE_TAG_PHOTOS_TABLE)
            .delete()
            .in('storage_path', chunk);
          if (dbErr) {
            console.warn(
              '[TagPhotoService] Aviso ao remover registros de tag_photos:',
              dbErr.message || dbErr
            );
          }
        } catch (dbCatchErr) {
          console.warn(
            '[TagPhotoService] Erro ao remover registros de tag_photos:',
            dbCatchErr?.message || dbCatchErr
          );
        }
      }
    }

    try {
      await supabase
        .from(SUPABASE_TAG_PHOTOS_TABLE)
        .delete()
        .eq('device_id', deviceId);
    } catch {
      // Ignore if device_id column is not present
    }
  }

  if (Platform.OS !== 'web' && TAG_PHOTOS_DIR && localFilenames.length > 0) {
    await Promise.all(
      localFilenames.map((filename) =>
        LegacyFileSystem.deleteAsync(`${TAG_PHOTOS_DIR}${filename}`, {
          idempotent: true,
        }).catch(() => {})
      )
    );
  }

  await AsyncStorage.removeItem(SOFT_DELETED_TAG_PATHS_KEY).catch(() => {});
}

export async function listSupabaseTagPhotos() {
  if (!supabase) return [];

  const collected = [];
  try {
    const [localDeletedSet, remoteDeletedSet] = await Promise.all([
      loadSoftDeletedTagPaths(),
      (async () => {
        const set = new Set();
        try {
          const { data, error } = await supabase
            .from(SUPABASE_TAG_PHOTOS_TABLE)
            .select('storage_path')
            .not('deleted_at', 'is', null);
          if (!error && Array.isArray(data)) {
            data.forEach((row) => {
              if (row?.storage_path) {
                set.add(String(row.storage_path).trim().replace(/^\/+/, ''));
              }
            });
          }
        } catch {
          // Graceful fallback if public.tag_photos table isn't created yet
        }
        return set;
      })(),
    ]);

    const isSoftDeleted = (path) =>
      localDeletedSet.has(path) || remoteDeletedSet.has(path);

    const { data: topEntries, error: topError } = await supabase.storage
      .from(SUPABASE_TAG_BUCKET)
      .list('tags', {
        limit: 100,
        offset: 0,
        sortBy: { column: 'created_at', order: 'desc' },
      });

    if (topError || !Array.isArray(topEntries)) {
      return [];
    }

    const folderNames = [];
    for (const entry of topEntries) {
      if (!entry?.name || entry.name === '.emptyFolderPlaceholder') continue;
      if (entry.id === null || !/\.[a-zA-Z0-9]+$/.test(entry.name)) {
        folderNames.push(entry.name);
      } else {
        const storagePath = `tags/${entry.name}`;
        if (isSoftDeleted(storagePath)) continue;
        const uri = getSupabasePublicUrl(storagePath);
        if (uri) {
          collected.push({
            tagPhotoPath: storagePath,
            photoFilename: entry.name,
            uri,
            sizeBytes: Number(entry?.metadata?.size) || 0,
            updatedAt: entry.updated_at || entry.created_at || null,
            listId: 'geral',
          });
        }
      }
    }

    await Promise.all(
      folderNames.map(async (folder) => {
        try {
          const { data: subFiles, error: subErr } = await supabase.storage
            .from(SUPABASE_TAG_BUCKET)
            .list(`tags/${folder}`, {
              limit: 200,
              offset: 0,
              sortBy: { column: 'created_at', order: 'desc' },
            });
          if (subErr || !Array.isArray(subFiles)) return;
          for (const file of subFiles) {
            if (!file?.name || file.name === '.emptyFolderPlaceholder') continue;
            if (file.id === null) continue;
            const storagePath = `tags/${folder}/${file.name}`;
            if (isSoftDeleted(storagePath)) continue;
            const uri = getSupabasePublicUrl(storagePath);
            if (uri) {
              collected.push({
                tagPhotoPath: storagePath,
                photoFilename: file.name,
                uri,
                sizeBytes: Number(file?.metadata?.size) || 0,
                updatedAt: file.updated_at || file.created_at || null,
                listId: folder,
              });
            }
          }
        } catch {
          // ignore per-folder listing errors
        }
      })
    );
  } catch (err) {
    console.warn('Erro ao listar fotos no Supabase Storage:', err);
  }

  return collected;
}

export async function deleteAllTagPhotos(photoRefs = []) {
  const tasks = [];

  if (Array.isArray(photoRefs) && photoRefs.length > 0) {
    tasks.push(deleteMultipleTagPhotoFiles(photoRefs));
  }

  if (supabase) {
    tasks.push(
      (async () => {
        try {
          const bucketPhotos = await listSupabaseTagPhotos();
          const paths = bucketPhotos.map((p) => p.tagPhotoPath).filter(Boolean);
          if (paths.length > 0) {
            // Policy: Soft Delete only — NEVER physically remove from bucket
            await softDeleteMultipleTagPhotos(paths);
          }
        } catch (err) {
          console.warn(
            'Erro ao registrar soft delete das fotos no Supabase:',
            err
          );
        }
      })()
    );
  }

  if (Platform.OS !== 'web' && TAG_PHOTOS_DIR) {
    tasks.push(
      (async () => {
        try {
          await LegacyFileSystem.deleteAsync(TAG_PHOTOS_DIR, {
            idempotent: true,
          });
          await ensureTagPhotosDir();
        } catch (err) {
          console.warn('Erro ao limpar diretório tag_photos:', err);
        }
      })()
    );
  }

  await Promise.all(tasks);
}

export function formatBytesBR(bytes) {
  const safe = Math.max(0, Number(bytes) || 0);
  if (safe < 1024) {
    return `${Math.round(safe)} B`;
  }
  const kb = safe / 1024;
  if (kb < 1024) {
    return `${Math.round(kb)} KB`;
  }
  const mb = kb / 1024;
  return `${mb.toFixed(1).replace('.', ',')} MB`;
}

export async function getTagPhotosStorageStats(lists = []) {
  let count = 0;
  let totalBytes = 0;
  const referencedFilenames = new Set();

  if (Array.isArray(lists)) {
    for (const list of lists) {
      const items = Array.isArray(list?.items) ? list.items : [];
      for (const item of items) {
        const uri = getTagPhotoUri(item);
        if (!uri) continue;
        count += 1;
        if (Number(item?.photoBytes) > 0) {
          totalBytes += Number(item.photoBytes);
        }
        if (item?.photoFilename) {
          const safe = sanitizeFilename(item.photoFilename);
          if (safe) referencedFilenames.add(safe);
        }
      }
    }
  }

  if (Platform.OS !== 'web' && TAG_PHOTOS_DIR) {
    try {
      const ok = await ensureTagPhotosDir();
      if (ok) {
        const dirFiles = await LegacyFileSystem.readDirectoryAsync(
          TAG_PHOTOS_DIR
        );
        const orphanFiles = [];

        for (const file of dirFiles) {
          if (!referencedFilenames.has(file)) {
            orphanFiles.push(file);
            continue;
          }
          const info = await LegacyFileSystem.getInfoAsync(
            `${TAG_PHOTOS_DIR}${file}`
          );
          if (info.exists && !info.isDirectory) {
            const matchedItemHasBytes = (lists || []).some((l) =>
              (l?.items || []).some(
                (it) =>
                  it?.photoFilename === file && Number(it?.photoBytes) > 0
              )
            );
            if (!matchedItemHasBytes) {
              totalBytes += Number(info.size) || 0;
            }
          }
        }

        if (orphanFiles.length > 0) {
          deleteMultipleTagPhotoFiles(orphanFiles).catch(() => {});
        }
      }
    } catch (err) {
      console.warn('Erro ao calcular uso local das fotos:', err);
    }
  }

  return {
    count,
    totalBytes,
    formattedSize: formatBytesBR(totalBytes),
  };
}

export async function exportTagPhotosAsBase64Map(photoRefs) {
  const photosMap = {};
  if (!Array.isArray(photoRefs) || photoRefs.length === 0) {
    return photosMap;
  }

  const seenNames = new Set();
  for (const ref of photoRefs) {
    if (!ref) continue;
    const rawName = typeof ref === 'string' ? ref : ref.photoFilename;
    const safeName = sanitizeFilename(rawName);
    if (!safeName || seenNames.has(safeName)) continue;
    seenNames.add(safeName);

    try {
      if (Platform.OS !== 'web' && TAG_PHOTOS_DIR) {
        const localUri = `${TAG_PHOTOS_DIR}${safeName}`;
        const info = await LegacyFileSystem.getInfoAsync(localUri);
        if (info.exists && !info.isDirectory) {
          const base64 = await LegacyFileSystem.readAsStringAsync(localUri, {
            encoding: 'base64',
          });
          if (base64) {
            photosMap[safeName] = base64;
            continue;
          }
        }
      }

      const resolvedUri = getTagPhotoUri(ref);
      if (resolvedUri && isRemoteOrDataUri(resolvedUri)) {
        if (resolvedUri.startsWith('data:image/')) {
          const b64 = resolvedUri.split(',')[1] || '';
          if (b64) photosMap[safeName] = b64;
        } else {
          const resp = await fetch(resolvedUri);
          if (resp.ok) {
            const buf = await resp.arrayBuffer();
            const b64 = uint8ArrayToBase64(new Uint8Array(buf));
            if (b64) photosMap[safeName] = b64;
          }
        }
      }
    } catch {
      // skip unreadable photo
    }
  }
  return photosMap;
}

export async function restoreTagPhotosFromBase64Map(photosMap) {
  if (
    Platform.OS === 'web' ||
    !TAG_PHOTOS_DIR ||
    !photosMap ||
    typeof photosMap !== 'object'
  ) {
    return 0;
  }

  const ok = await ensureTagPhotosDir();
  if (!ok) return 0;

  let restoredCount = 0;
  for (const [rawName, base64] of Object.entries(photosMap)) {
    const safe = sanitizeFilename(rawName);
    if (!safe || typeof base64 !== 'string' || !base64.trim()) continue;
    try {
      await LegacyFileSystem.writeAsStringAsync(
        `${TAG_PHOTOS_DIR}${safe}`,
        base64,
        {
          encoding: 'base64',
        }
      );
      restoredCount += 1;
    } catch {
      // skip failed photo restore
    }
  }
  return restoredCount;
}

export async function findAndDeleteExpiredTagPhotos(lists, retentionDays) {
  const days = RETENTION_DAY_OPTIONS.includes(Number(retentionDays))
    ? Number(retentionDays)
    : DEFAULT_RETENTION_DAYS;
  const cutoffMs = Date.now() - days * 24 * 60 * 60 * 1000;

  const expiredRefs = [];
  let changed = false;

  const updatedLists = (Array.isArray(lists) ? lists : []).map((list) => {
    const items = Array.isArray(list?.items) ? list.items : [];
    let listChanged = false;
    const nextItems = items.map((item) => {
      const hasPhoto = Boolean(
        item?.photoFilename || item?.tagPhotoUrl || item?.tagPhotoPath
      );
      if (!hasPhoto) return item;
      const tsStr = item.photoCapturedAt || list.createdAt;
      const tsMs = tsStr ? new Date(tsStr).getTime() : NaN;
      if (!Number.isNaN(tsMs) && tsMs < cutoffMs) {
        expiredRefs.push({
          photoFilename: item.photoFilename || null,
          tagPhotoPath: item.tagPhotoPath || null,
          tagPhotoUrl: item.tagPhotoUrl || null,
        });
        listChanged = true;
        changed = true;
        const {
          photoFilename,
          tagPhotoUrl,
          tagPhotoPath,
          photoCapturedAt,
          photoBytes,
          ...rest
        } = item;
        return rest;
      }
      return item;
    });
    return listChanged ? { ...list, items: nextItems } : list;
  });

  if (expiredRefs.length > 0) {
    await deleteMultipleTagPhotoFiles(expiredRefs);
  }

  return {
    changed,
    removedCount: expiredRefs.length,
    updatedLists,
  };
}
