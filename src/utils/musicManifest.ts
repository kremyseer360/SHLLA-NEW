import type { TrackItem } from '../types/shilla';

export const AUDIO_FILE_RE = /\.(mp3|wav|ogg|m4a|aac|flac|opus|webm)$/i;

export function inferAudioMime(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.m4a') || lower.endsWith('.aac')) return 'audio/mp4';
  if (lower.endsWith('.ogg') || lower.endsWith('.opus')) return 'audio/ogg';
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.flac')) return 'audio/flac';
  if (lower.endsWith('.webm')) return 'audio/webm';
  return 'audio/mpeg';
}

export function formatTrackDisplayName(filename: string, fallbackIndex = 1): string {
  const stripped = filename.replace(/\.[^.]+$/, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  return stripped || `مقطع ${fallbackIndex}`;
}

export function isSafeTrackUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith('/') &&
    !trimmed.startsWith('//') &&
    !trimmed.includes('..') &&
    /^\/(?:[^/?#]+\/)*music\/[^?#]+$/i.test(trimmed)
  ) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeManifestTracks(raw: unknown): TrackItem[] {
  if (!Array.isArray(raw)) return [];
  const out: TrackItem[] = [];
  raw.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const item = entry as Record<string, unknown>;
    const rawUrl = typeof item.url === 'string' ? item.url.trim() : '';
    if (!isSafeTrackUrl(rawUrl)) return;
    const source: TrackItem['source'] =
      item.source === 'remote' || /^https?:\/\//i.test(rawUrl) ? 'remote' : 'bundled';
    const rawName = typeof item.name === 'string' ? item.name.trim() : '';
    const fallbackName = rawUrl.split('/').pop() || '';
    let decodedFallback = fallbackName;
    try {
      decodedFallback = decodeURIComponent(fallbackName);
    } catch {
      decodedFallback = fallbackName;
    }
    const name = rawName || formatTrackDisplayName(decodedFallback, idx + 1);
    const size = typeof item.size === 'number' && Number.isFinite(item.size) && item.size >= 0 ? item.size : 0;
    const mimeType =
      typeof item.mimeType === 'string' && item.mimeType.trim()
        ? item.mimeType.trim()
        : inferAudioMime(decodedFallback);
    const id =
      typeof item.id === 'string' && item.id.trim()
        ? item.id.trim()
        : `${source}_${idx}_${name.slice(0, 20)}`;

    out.push({
      id,
      name,
      size,
      mimeType,
      addedAt: typeof item.addedAt === 'number' && Number.isFinite(item.addedAt) ? item.addedAt : idx,
      source,
      url: rawUrl,
    });
  });
  return out;
}

export async function fetchBundledTracks(): Promise<TrackItem[]> {
  try {
    const rawBase =
      (typeof import.meta !== 'undefined' &&
        (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL) ||
      '/';
    const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
    const res = await fetch(`${base}music/manifest.json`, { cache: 'no-store' });
    if (!res.ok) return [];
    const data: unknown = await res.json();
    return normalizeManifestTracks(data);
  } catch {
    return [];
  }
}

export function mergeTrackLists(bundled: TrackItem[], local: TrackItem[]): TrackItem[] {
  const seen = new Set<string>();
  const merged: TrackItem[] = [];
  for (const item of [...bundled, ...local]) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    merged.push(item);
  }
  return merged;
}
