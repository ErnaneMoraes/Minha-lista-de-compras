import { Platform, Image } from 'react-native';
import * as LegacyFileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import {
  supabase,
  SUPABASE_TAG_BUCKET,
} from './supabaseClient';

export const RETENTION_DAY_OPTIONS = [30, 60, 90, 120];
export const DEFAULT_RETENTION_DAYS = 60;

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
        (compressed.base64 ? `data:image/jpeg;base64,${compressed.base64}` : null);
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
        const safe = sanitizeFilename(trimmed);
        if (safe) localFilenames.add(safe);
      }
    } else if (typeof ref === 'object') {
      if (typeof ref.tagPhotoPath === 'string' && ref.tagPhotoPath.trim()) {
        remotePaths.add(ref.tagPhotoPath.trim().replace(/^\/+/, ''));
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

  if (supabase && remotePaths.length > 0) {
    tasks.push(
      supabase.storage
        .from(SUPABASE_TAG_BUCKET)
        .remove(remotePaths)
        .catch((err) => {
          console.warn('Erro ao remover fotos do Supabase Storage:', err);
        })
    );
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

export async function listSupabaseTagPhotos() {
  if (!supabase) return [];

  const collected = [];
  try {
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
            await supabase.storage.from(SUPABASE_TAG_BUCKET).remove(paths);
          }
        } catch (err) {
          console.warn('Erro ao limpar bucket etiquetas no Supabase:', err);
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
          // Sum local disk size for legacy native items without photoBytes recorded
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
      // 1. Try local disk first on native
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

      // 2. Fetch remote Supabase Storage or data URL
      const resolvedUri =
        typeof ref === 'object' ? getTagPhotoUri(ref) : getTagPhotoUri(ref);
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
