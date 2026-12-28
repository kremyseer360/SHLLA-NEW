import type { TrackItem } from '../types/shilla';

const DB_NAME = 'shilla_plus_audio_v2';
const STORE_NAME = 'tracks';
const DB_VERSION = 1;

interface StoredTrack extends TrackItem {
  blob: Blob;
}

const ALLOWED_EXTENSIONS = /\.(mp3|wav|ogg|m4a|aac|flac|opus|webm)$/i;

function openAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('المتصفح لا يدعم التخزين الصوتي المحلي'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('تعذر فتح مكتبة الصوت'));
  });
}

export function isSupportedAudioFile(file: File): boolean {
  return file.type.startsWith('audio/') || ALLOWED_EXTENSIONS.test(file.name);
}

export async function listAudioTracks(): Promise<TrackItem[]> {
  const db = await openAudioDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      const rows = (req.result as StoredTrack[]).map(({ id, name, size, mimeType, addedAt, source }) => ({
        id,
        name,
        size,
        mimeType,
        addedAt,
        source,
      }));
      rows.sort((a, b) => a.addedAt - b.addedAt);
      resolve(rows);
    };
    req.onerror = () => reject(req.error || new Error('تعذر قراءة المقاطع'));
  });
}

export async function addAudioFiles(files: FileList | File[]): Promise<TrackItem[]> {
  const db = await openAudioDb();
  const valid = Array.from(files).filter(isSupportedAudioFile);
  if (!valid.length) return [];

  const added: TrackItem[] = [];
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    valid.forEach((file, idx) => {
      const id = `trk_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`;
      const cleanName = file.name.replace(/\.[^.]+$/, '').trim() || `مقطع ${idx + 1}`;
      const record: StoredTrack = {
        id,
        name: cleanName,
        size: file.size,
        mimeType: file.type || 'audio/mpeg',
        addedAt: Date.now() + idx,
        source: 'local',
        blob: file,
      };
      store.put(record);
      added.push({
        id: record.id,
        name: record.name,
        size: record.size,
        mimeType: record.mimeType,
        addedAt: record.addedAt,
        source: record.source,
      });
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('تعذر حفظ الملف الصوتي'));
  });
  return added;
}

export async function getAudioBlobUrl(id: string): Promise<string | null> {
  const db = await openAudioDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => {
      const row = req.result as StoredTrack | undefined;
      if (!row?.blob) {
        resolve(null);
        return;
      }
      resolve(URL.createObjectURL(row.blob));
    };
    req.onerror = () => reject(req.error || new Error('تعذر تحميل المقطع'));
  });
}

export async function deleteAudioTrack(id: string): Promise<void> {
  const db = await openAudioDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAudioLibrary(): Promise<void> {
  const db = await openAudioDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
