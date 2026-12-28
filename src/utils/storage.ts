import { createInitialAppState, type ShillaAppState } from '../types/shilla';

const STORAGE_KEY = 'shilla_plus_state_v17';

export function loadAppState(): ShillaAppState {
  const fallback = createInitialAppState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<ShillaAppState>;
    return {
      ...fallback,
      ...parsed,
      palette:
        parsed.palette === 'ruby' || parsed.palette === 'sapphire' || parsed.palette === 'amoled'
          ? parsed.palette
          : 'emerald',
      sfxEnabled: typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : true,
      tables: {
        table1: {
          ...fallback.tables.table1,
          ...(parsed.tables?.table1 || {}),
          trix: { ...fallback.tables.table1.trix, ...(parsed.tables?.table1?.trix || {}) },
          complex: { ...fallback.tables.table1.complex, ...(parsed.tables?.table1?.complex || {}) },
          syrian: { ...fallback.tables.table1.syrian, ...(parsed.tables?.table1?.syrian || {}) },
          classic: { ...fallback.tables.table1.classic, ...(parsed.tables?.table1?.classic || {}) },
        },
        table2: {
          ...fallback.tables.table2,
          ...(parsed.tables?.table2 || {}),
          trix: { ...fallback.tables.table2.trix, ...(parsed.tables?.table2?.trix || {}) },
          complex: { ...fallback.tables.table2.complex, ...(parsed.tables?.table2?.complex || {}) },
          syrian: { ...fallback.tables.table2.syrian, ...(parsed.tables?.table2?.syrian || {}) },
          classic: { ...fallback.tables.table2.classic, ...(parsed.tables?.table2?.classic || {}) },
        },
      },
      challenges: Array.isArray(parsed.challenges) && parsed.challenges.length > 0 ? parsed.challenges : fallback.challenges,
      champions: parsed.champions && typeof parsed.champions === 'object' ? parsed.champions : {},
      archive: Array.isArray(parsed.archive) ? parsed.archive : [],
      debts: Array.isArray(parsed.debts) ? parsed.debts : [],
      sync: { ...fallback.sync, ...(parsed.sync || {}) },
      savedProfiles: Array.isArray(parsed.savedProfiles) ? parsed.savedProfiles : [],
      draw: { ...fallback.draw, ...(parsed.draw || {}) },
    };
  } catch {
    return fallback;
  }
}

export function saveAppState(state: ShillaAppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full or unavailable
  }
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
