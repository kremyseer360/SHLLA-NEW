import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Megaphone, Play, RefreshCw, Square } from 'lucide-react';
import {
  isSpeechSupported,
  listAvailableVoices,
  loadVoiceSettings,
  saveVoiceSettings,
  speakArabic,
  stopAnnouncement,
  TEST_ARABIC_PHRASE,
  type VoiceOption,
  type VoiceSettings,
} from '../utils/voiceAnnouncer';

interface VoiceSettingsCardProps {
  onToast: (msg: string, tone?: 'ok' | 'err' | 'info') => void;
}

export function VoiceSettingsCard({ onToast }: VoiceSettingsCardProps) {
  const supported = isSpeechSupported();
  const [settings, setSettings] = useState<VoiceSettings>(() => loadVoiceSettings());
  const [arabicVoices, setArabicVoices] = useState<VoiceOption[]>([]);
  const [otherVoices, setOtherVoices] = useState<VoiceOption[]>([]);
  const [testing, setTesting] = useState(false);

  const refreshVoices = useCallback(() => {
    const list = listAvailableVoices();
    setArabicVoices(list.arabicVoices);
    setOtherVoices(list.otherVoices);
  }, []);

  useEffect(() => {
    refreshVoices();
    if (!supported) return;
    const synth = window.speechSynthesis;
    const handleVoicesChanged = () => refreshVoices();
    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', handleVoicesChanged);
      return () => synth.removeEventListener('voiceschanged', handleVoicesChanged);
    }
    const prev = synth.onvoiceschanged;
    synth.onvoiceschanged = handleVoicesChanged;
    return () => {
      synth.onvoiceschanged = prev ?? null;
    };
  }, [refreshVoices, supported]);

  useEffect(() => {
    return () => {
      stopAnnouncement();
    };
  }, []);

  const updateSettings = (patch: Partial<VoiceSettings>) => {
    const next = saveVoiceSettings({ ...settings, ...patch });
    setSettings(next);
  };

  const handleTestVoice = () => {
    if (testing) {
      stopAnnouncement();
      setTesting(false);
      return;
    }
    const res = speakArabic(TEST_ARABIC_PHRASE, {
      settings,
      onEnd: () => setTesting(false),
      onError: () => setTesting(false),
    });
    if (!res.ok) {
      onToast(res.error || 'تعذر تشغيل تجربة الصوت', 'info');
      return;
    }
    setTesting(true);
    if (!res.usedArabic && arabicVoices.length === 0) {
      onToast('ما لقينا صوت عربي مثبّت على جهازك — شوف الخطوات بالأسفل لإضافته', 'info');
    } else {
      onToast('عم نجرّب الصوت العربي…', 'ok');
    }
  };

  const hasArabic = arabicVoices.length > 0;

  return (
    <div className="lounge-card rounded-2xl p-5 space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[var(--accent-gold-soft)] text-[var(--accent-gold)] flex items-center justify-center shrink-0">
            <Megaphone className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display font-bold text-sm">إعدادات المذيع الصوتي (بالعربي)</h3>
            <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
              اختر الصوت العربي، سرعة النطق، وأسلوب القراءة لكل الألعاب.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={refreshVoices}
          disabled={!supported}
          className="h-8 px-2.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[11px] font-bold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-45 flex items-center gap-1.5 cursor-pointer shrink-0"
          title="تحديث قائمة الأصوات من جهازك"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>تحديث</span>
        </button>
      </div>

      {/* Availability Status */}
      {!supported ? (
        <div className="rounded-xl p-3 bg-[var(--accent-rose-soft)] border border-[var(--accent-rose)]/30 flex items-start gap-2.5 text-xs text-[var(--accent-rose)]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>متصفحك الحالي لا يدعم القراءة الصوتية. جرّب فتح التطبيق على Chrome أو Safari.</span>
        </div>
      ) : hasArabic ? (
        <div className="rounded-xl p-3 bg-[var(--accent-emerald-soft)]/60 border border-[var(--accent-emerald)]/30 flex items-center gap-2 text-xs font-semibold text-[var(--accent-emerald)]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            {arabicVoices.length === 1
              ? 'متوفر صوت عربي واحد على جهازك'
              : arabicVoices.length === 2
                ? 'متوفر صوتان عربيان على جهازك'
                : (
                  <>
                    متوفر <span className="num">{arabicVoices.length}</span> أصوات عربية على جهازك
                  </>
                )}
          </span>
        </div>
      ) : (
        <div className="rounded-xl p-3.5 bg-[var(--accent-gold-soft)]/50 border border-[var(--accent-gold)]/35 space-y-1.5 text-xs text-[var(--ink-secondary)]">
          <div className="flex items-center gap-1.5 font-bold text-[var(--accent-gold)]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>ما لقينا صوت عربي مثبّت على جهازك حالياً</span>
          </div>
          <p className="text-[11px] leading-relaxed text-[var(--ink-secondary)]">
            لهيك ممكن الصوت يطلع إنجليزي أو ما يقرأ عربي. لتفعيله بالعربي بدقيقة:
          </p>
          <ul className="text-[11px] space-y-1 pr-4 list-disc text-[var(--ink-muted)]">
            <li><strong className="text-[var(--ink-primary)]">أندرويد:</strong> الإعدادات ← إمكانية الوصول / تحويل النص إلى كلام ← Google ← تثبيت البيانات الصوتية ← العربية.</li>
            <li><strong className="text-[var(--ink-primary)]">آيفون:</strong> الإعدادات ← تسهيلات الاستخدام ← المحتوى المنطوق ← الأصوات ← العربية.</li>
            <li><strong className="text-[var(--ink-primary)]">ويندوز:</strong> Settings ← Time &amp; language ← Speech ← Add voices ← Arabic.</li>
          </ul>
        </div>
      )}

      {supported && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* Voice Picker */}
          <div className="space-y-1.5">
            <label htmlFor="shilla-voice-select" className="text-[11px] font-bold text-[var(--ink-secondary)] block">
              الصوت المستخدم
            </label>
            <select
              id="shilla-voice-select"
              value={settings.voiceURI}
              onChange={(e) => updateSettings({ voiceURI: e.target.value })}
              className="w-full h-10 px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
            >
              <option value="">تلقائي (أفضل صوت عربي متاح)</option>
              {arabicVoices.length > 0 && (
                <optgroup label="الأصوات العربية">
                  {arabicVoices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.dialectLabel} — {v.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {otherVoices.length > 0 && (
                <optgroup label="أصوات أخرى على الجهاز">
                  {otherVoices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.lang} — {v.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          {/* Style Switcher */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold text-[var(--ink-secondary)]">أسلوب القراءة</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => updateSettings({ style: 'full' })}
                className={`h-10 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${
                  settings.style === 'full'
                    ? 'bg-[var(--accent-gold-soft)] border-[var(--accent-gold)] text-[var(--accent-gold)]'
                    : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-secondary)]'
                }`}
              >
                كامل ومفصّل
              </button>
              <button
                type="button"
                onClick={() => updateSettings({ style: 'short' })}
                className={`h-10 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${
                  settings.style === 'short'
                    ? 'bg-[var(--accent-gold-soft)] border-[var(--accent-gold)] text-[var(--accent-gold)]'
                    : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-secondary)]'
                }`}
              >
                مختصر وسريع
              </button>
            </div>
          </div>

          {/* Speed Slider */}
          <div className="space-y-1.5 md:col-span-2">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <label htmlFor="shilla-voice-rate" className="text-[var(--ink-secondary)]">سرعة القراءة</label>
              <span className="num text-[var(--accent-gold)]">{settings.rate.toFixed(2)}×</span>
            </div>
            <input
              id="shilla-voice-rate"
              type="range"
              min={0.7}
              max={1.4}
              step={0.05}
              value={settings.rate}
              onChange={(e) => updateSettings({ rate: Number(e.target.value) })}
              className="w-full accent-[#e8b339] cursor-pointer"
            />
            <div className="flex items-center justify-between text-[10px] text-[var(--ink-muted)]">
              <span>أبطأ وأوضح</span>
              <span>عادي</span>
              <span>سريع</span>
            </div>
          </div>
        </div>
      )}

      {supported && (
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={handleTestVoice}
            className={`h-10 px-4 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition active:scale-[0.98] ${
              testing
                ? 'bg-[var(--accent-rose-soft)] border border-[var(--accent-rose)]/40 text-[var(--accent-rose)]'
                : 'bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] shadow-sm'
            }`}
          >
            {testing ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{testing ? 'إيقاف التجربة' : 'تجربة الصوت بالعربي'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
