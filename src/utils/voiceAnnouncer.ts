/**
 * Pure Arabic voice announcer helpers using the Web Speech API (speechSynthesis).
 * Safe on devices without speech synthesis (fails gracefully with { ok: false }).
 */

export type VoiceStyle = 'full' | 'short';

export interface VoiceSettings {
  voiceURI: string; // '' = auto-pick best Arabic voice
  rate: number; // 0.7 – 1.4
  style: VoiceStyle;
}

export interface VoiceOption {
  voiceURI: string;
  name: string;
  lang: string;
  dialectLabel: string;
  isArabic: boolean;
  localService: boolean;
}

export const VOICE_SETTINGS_STORAGE_KEY = 'shilla_voice_settings_v1';
export const VOICE_SETTINGS_CHANGED_EVENT = 'shilla:voice-settings-changed';
export const TEST_ARABIC_PHRASE =
  'أهلاً بكم في شِلّة بلس. المذيع الصوتي العربي جاهز لإعلان النتائج.';

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  voiceURI: '',
  rate: 0.96,
  style: 'full',
};

const DIALECT_MAP: Record<string, string> = {
  SY: 'سوريا',
  LB: 'لبنان',
  JO: 'الأردن',
  PS: 'فلسطين',
  SA: 'السعودية',
  EG: 'مصر',
  AE: 'الإمارات',
  KW: 'الكويت',
  QA: 'قطر',
  BH: 'البحرين',
  OM: 'عُمان',
  IQ: 'العراق',
  YE: 'اليمن',
  MA: 'المغرب',
  DZ: 'الجزائر',
  TN: 'تونس',
  LY: 'ليبيا',
  SD: 'السودان',
};

const ARABIC_PRIORITY = ['SY', 'LB', 'JO', 'PS', 'SA', 'EG', 'AE', 'KW', 'QA', 'IQ'];

export function sanitizeVoiceSettings(raw: Partial<VoiceSettings> | null | undefined): VoiceSettings {
  const rateNum = Number(raw?.rate);
  const clampedRate = Number.isFinite(rateNum) ? Math.min(1.4, Math.max(0.7, Math.round(rateNum * 100) / 100)) : DEFAULT_VOICE_SETTINGS.rate;
  const style: VoiceStyle = raw?.style === 'short' ? 'short' : 'full';
  const voiceURI = typeof raw?.voiceURI === 'string' ? raw.voiceURI.trim() : '';
  return { voiceURI, rate: clampedRate, style };
}

export function loadVoiceSettings(): VoiceSettings {
  if (typeof window === 'undefined' || !window.localStorage) return DEFAULT_VOICE_SETTINGS;
  try {
    const raw = window.localStorage.getItem(VOICE_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_VOICE_SETTINGS;
    return sanitizeVoiceSettings(JSON.parse(raw) as Partial<VoiceSettings>);
  } catch {
    return DEFAULT_VOICE_SETTINGS;
  }
}

export function saveVoiceSettings(next: VoiceSettings): VoiceSettings {
  const clean = sanitizeVoiceSettings(next);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(VOICE_SETTINGS_STORAGE_KEY, JSON.stringify(clean));
      window.dispatchEvent(new Event(VOICE_SETTINGS_CHANGED_EVENT));
    } catch {
      // ignore storage errors
    }
  }
  return clean;
}

export function getArabicDialectLabel(lang: string): string {
  const normalized = (lang || '').trim().replace('_', '-');
  if (!/^ar(-|$)/i.test(normalized)) return normalized || 'غير محدد';
  const parts = normalized.split('-');
  const region = parts[1]?.toUpperCase();
  if (region && DIALECT_MAP[region]) return `العربية · ${DIALECT_MAP[region]}`;
  return 'العربية';
}

export function isArabicLang(lang: string): boolean {
  return /^ar(-|_|$)/i.test((lang || '').trim());
}

function getArabicSortRank(lang: string): number {
  const normalized = (lang || '').trim().replace('_', '-').toUpperCase();
  const region = normalized.split('-')[1] || '';
  const idx = ARABIC_PRIORITY.indexOf(region);
  return idx === -1 ? ARABIC_PRIORITY.length + 1 : idx;
}

export function listAvailableVoices(): {
  arabicVoices: VoiceOption[];
  otherVoices: VoiceOption[];
  hasArabic: boolean;
} {
  if (!isSpeechSupported()) {
    return { arabicVoices: [], otherVoices: [], hasArabic: false };
  }
  let rawVoices: SpeechSynthesisVoice[] = [];
  try {
    rawVoices = window.speechSynthesis.getVoices?.() ?? [];
  } catch {
    rawVoices = [];
  }

  const mapped: VoiceOption[] = rawVoices.map((v) => ({
    voiceURI: v.voiceURI || v.name,
    name: v.name,
    lang: v.lang,
    dialectLabel: getArabicDialectLabel(v.lang),
    isArabic: isArabicLang(v.lang),
    localService: Boolean(v.localService),
  }));

  const arabicVoices = mapped
    .filter((v) => v.isArabic)
    .sort((a, b) => getArabicSortRank(a.lang) - getArabicSortRank(b.lang) || a.name.localeCompare(b.name));

  const otherVoices = mapped
    .filter((v) => !v.isArabic)
    .sort((a, b) => a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name));

  return {
    arabicVoices,
    otherVoices,
    hasArabic: arabicVoices.length > 0,
  };
}

export function formatSpokenNumber(n: number): string {
  const rounded = Math.round(n);
  if (rounded < 0) return `سالب ${Math.abs(rounded)}`;
  return String(rounded);
}

export interface ScoreAnnouncementOptions {
  winRule?: 'high' | 'low';
  winnerName?: string | null;
  isUpdate?: boolean;
  style?: VoiceStyle;
}

export function buildScoreSignature(
  gameTitle: string,
  names: string[],
  scores: number[],
  options?: { winRule?: 'high' | 'low'; winnerName?: string | null },
): string {
  const winRule = options?.winRule ?? 'high';
  const entries = names.map((raw, i) => `${(raw || '').trim()}:${Math.round(Number(scores[i] ?? 0))}`);
  return `${gameTitle.trim()}|${winRule}|${(options?.winnerName || '').trim()}|${entries.join(',')}`;
}

export function buildScoreAnnouncement(
  gameTitle: string,
  names: string[],
  scores: number[],
  options?: ScoreAnnouncementOptions,
): string {
  const winRule = options?.winRule ?? 'high';
  const isUpdate = options?.isUpdate ?? false;
  const style: VoiceStyle = options?.style ?? 'full';
  const rows = names
    .map((raw, i) => ({
      name: (raw || `لاعب ${i + 1}`).trim(),
      score: Number(scores[i] ?? 0),
    }))
    .sort((a, b) => (winRule === 'high' ? b.score - a.score : a.score - b.score));

  if (rows.length === 0) return `لا توجد نتائج مسجلة في ${gameTitle} بعد.`;

  if (options?.winnerName) {
    const rest = rows
      .filter((r) => r.name !== options.winnerName)
      .slice(0, 3)
      .map((r) => `${r.name} ${formatSpokenNumber(r.score)}`);
    const top = rows.find((r) => r.name === options.winnerName) || rows[0];
    if (style === 'short') {
      return `فوز ${options.winnerName} بـ ${formatSpokenNumber(top.score)}.`;
    }
    const tail = rest.length > 0 ? `. وباقي الترتيب: ${rest.join('، ')}` : '';
    return `مبروك الفوز لـ ${options.winnerName} في ${gameTitle} بنتيجة ${formatSpokenNumber(top.score)} نقطة${tail}.`;
  }

  const allZero = rows.every((r) => r.score === 0);
  if (allZero) return `جميع النتائج متعادلة بصفر في ${gameTitle}.`;

  if (style === 'short') {
    return rows
      .slice(0, 5)
      .map((r) => `${r.name} ${formatSpokenNumber(r.score)}`)
      .join('، ') + '.';
  }

  const leader = rows[0];
  const rest = rows
    .slice(1, 5)
    .map((r) => `${r.name} ${formatSpokenNumber(r.score)}`)
    .join('، ثم ');

  const leadPrefix = isUpdate ? `النتيجة الآن في ${gameTitle}` : `الترتيب في ${gameTitle}`;

  if (!rest) {
    return `${leadPrefix}: ${leader.name} ${formatSpokenNumber(leader.score)} نقطة.`;
  }

  return `${leadPrefix}: المتصدر ${leader.name} بـ ${formatSpokenNumber(leader.score)} نقطة، يليه ${rest}.`;
}

export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

export function stopAnnouncement(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export function speakArabic(
  text: string,
  callbacks?: {
    onEnd?: () => void;
    onError?: () => void;
    settings?: Partial<VoiceSettings>;
  },
): { ok: boolean; error?: string; usedArabic?: boolean } {
  if (!isSpeechSupported()) {
    return { ok: false, error: 'جهازك لا يدعم القراءة الصوتية' };
  }
  const clean = text.trim();
  if (!clean) return { ok: false, error: 'لا يوجد نص للقراءة' };

  try {
    const saved = loadVoiceSettings();
    const settings = callbacks?.settings
      ? sanitizeVoiceSettings({ ...saved, ...callbacks.settings })
      : saved;

    window.speechSynthesis.cancel();
    const utter = new window.SpeechSynthesisUtterance(clean);
    utter.lang = 'ar-SA';
    utter.rate = settings.rate;
    utter.pitch = 1;

    const voices = window.speechSynthesis.getVoices?.() ?? [];
    let selectedVoice: SpeechSynthesisVoice | undefined;

    if (settings.voiceURI) {
      selectedVoice = voices.find((v) => (v.voiceURI || v.name) === settings.voiceURI);
    }

    if (!selectedVoice) {
      const arabicOnly = voices
        .filter((v) => isArabicLang(v.lang))
        .sort((a, b) => getArabicSortRank(a.lang) - getArabicSortRank(b.lang));
      selectedVoice = arabicOnly[0];
    }

    let usedArabic = false;
    if (selectedVoice) {
      utter.voice = selectedVoice;
      utter.lang = isArabicLang(selectedVoice.lang) ? selectedVoice.lang : 'ar-SA';
      usedArabic = isArabicLang(selectedVoice.lang);
    }

    if (callbacks?.onEnd) utter.onend = () => callbacks.onEnd?.();
    if (callbacks?.onError) utter.onerror = () => callbacks.onError?.();

    window.speechSynthesis.speak(utter);
    return { ok: true, usedArabic };
  } catch {
    return { ok: false, error: 'تعذر تشغيل المذيع الصوتي' };
  }
}
