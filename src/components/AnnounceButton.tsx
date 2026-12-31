import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Megaphone } from 'lucide-react';
import {
  buildScoreAnnouncement,
  buildScoreSignature,
  loadVoiceSettings,
  speakArabic,
  stopAnnouncement,
  VOICE_SETTINGS_CHANGED_EVENT,
  type VoiceSettings,
} from '../utils/voiceAnnouncer';

interface AnnounceButtonProps {
  gameTitle: string;
  names: string[];
  scores: number[];
  winRule?: 'high' | 'low';
  winnerName?: string | null;
  onToast: (msg: string, tone?: 'ok' | 'err' | 'info') => void;
  className?: string;
}

const UPDATE_DEBOUNCE_MS = 650;
const SPEAKING_FALLBACK_MS = 8000;

/**
 * Live Arabic voice announcer toggle button.
 * When turned ON, it speaks the current standings immediately and stays active
 * to automatically announce every subsequent score change (debounced).
 */
export function AnnounceButton({
  gameTitle,
  names,
  scores,
  winRule = 'high',
  winnerName,
  onToast,
  className = '',
}: AnnounceButtonProps) {
  const [live, setLive] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(() => loadVoiceSettings());

  useEffect(() => {
    const sync = () => setVoiceSettings(loadVoiceSettings());
    window.addEventListener(VOICE_SETTINGS_CHANGED_EVENT, sync);
    return () => window.removeEventListener(VOICE_SETTINGS_CHANGED_EVENT, sync);
  }, []);

  const signature = buildScoreSignature(gameTitle, names, scores, { winRule, winnerName });

  const lastAnnouncedSigRef = useRef<string | null>(null);
  const debounceTimerRef = useRef<number | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);
  const liveRef = useRef(false);
  const latestDataRef = useRef({
    gameTitle,
    names,
    scores,
    winRule,
    winnerName,
    signature,
    voiceSettings,
  });

  liveRef.current = live;
  latestDataRef.current = {
    gameTitle,
    names,
    scores,
    winRule,
    winnerName,
    signature,
    voiceSettings,
  };

  const clearTimers = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  }, []);

  const speakSnapshot = useCallback(
    (isUpdate: boolean): { ok: boolean; error?: string; usedArabic?: boolean } => {
      const data = latestDataRef.current;
      const text = buildScoreAnnouncement(data.gameTitle, data.names, data.scores, {
        winRule: data.winRule,
        winnerName: data.winnerName,
        isUpdate,
        style: data.voiceSettings.style,
      });

      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }

      const res = speakArabic(text, {
        settings: data.voiceSettings,
        onEnd: () => {
          setSpeaking(false);
          if (fallbackTimerRef.current !== null) {
            window.clearTimeout(fallbackTimerRef.current);
            fallbackTimerRef.current = null;
          }
        },
        onError: () => {
          setSpeaking(false);
          if (fallbackTimerRef.current !== null) {
            window.clearTimeout(fallbackTimerRef.current);
            fallbackTimerRef.current = null;
          }
        },
      });

      if (res.ok) {
        lastAnnouncedSigRef.current = data.signature;
        setSpeaking(true);
        fallbackTimerRef.current = window.setTimeout(() => {
          setSpeaking(false);
          fallbackTimerRef.current = null;
        }, SPEAKING_FALLBACK_MS);
      }

      return res;
    },
    [],
  );

  // Automatically re-announce whenever scores/standings change while live mode is ON.
  useEffect(() => {
    if (!live) return;
    if (signature === lastAnnouncedSigRef.current) return;

    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      if (!liveRef.current) return;
      if (latestDataRef.current.signature === lastAnnouncedSigRef.current) return;
      speakSnapshot(true);
    }, UPDATE_DEBOUNCE_MS);
  }, [live, signature, speakSnapshot]);

  // Stop speech cleanly if the user leaves the game view.
  useEffect(() => {
    return () => {
      clearTimers();
      if (liveRef.current) {
        stopAnnouncement();
      }
    };
  }, [clearTimers]);

  const handleClick = () => {
    if (live) {
      clearTimers();
      stopAnnouncement();
      lastAnnouncedSigRef.current = null;
      setLive(false);
      setSpeaking(false);
      onToast('تم إيقاف المذيع الصوتي التلقائي', 'info');
      return;
    }

    const res = speakSnapshot(false);
    if (!res.ok) {
      onToast(res.error || 'جهازك لا يدعم القراءة الصوتية', 'info');
      return;
    }

    setLive(true);
    if (!res.usedArabic) {
      onToast('المذيع شغّال — ما لقينا صوت عربي بجهازك، راجع الإعدادات لإضافته', 'info');
    } else {
      onToast('المذيع التلقائي شغّال — رح يحكي مع كل تغيير بالنتيجة', 'ok');
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={live}
      aria-label={live ? 'إيقاف المذيع الصوتي التلقائي' : 'تفعيل المذيع الصوتي التلقائي'}
      title={live ? 'المذيع التلقائي شغّال — اضغط للإيقاف' : 'تفعيل المذيع التلقائي (يحكي كل ما تتغير النتيجة)'}
      className={`relative h-8 px-2.5 rounded-lg border text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition active:scale-95 ${
        live
          ? 'bg-[var(--accent-gold-soft)] border-[var(--accent-gold)] text-[var(--accent-gold)] ring-2 ring-[var(--accent-gold)]/25'
          : 'bg-[var(--bg-subtle)] border-transparent text-[var(--ink-secondary)] hover:text-[var(--accent-gold)]'
      } ${className}`}
    >
      <Megaphone className={`w-3.5 h-3.5 ${speaking ? 'animate-pulse' : ''}`} />
      {live && (
        <span
          aria-hidden="true"
          className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)] animate-pulse"
        />
      )}
    </button>
  );
}
