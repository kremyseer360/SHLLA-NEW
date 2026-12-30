import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ListMusic,
  Music2,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { TrackItem } from '../types/shilla';
import {
  addAudioFiles,
  clearAudioLibrary,
  deleteAudioTrack,
  formatBytes,
  getAudioBlobUrl,
  listAudioTracks,
} from '../utils/audioDb';
import { fetchBundledTracks, mergeTrackLists } from '../utils/musicManifest';

interface FloatingMusicDockProps {
  libraryOpen: boolean;
  onLibraryOpenChange: (open: boolean) => void;
  onPlayingChange: (playing: boolean) => void;
  onToast: (msg: string, tone?: 'ok' | 'err' | 'info') => void;
}

/**
 * Single persistent audio engine rendered as:
 * 1) A sleek floating circular music button with pulsing EQ ring when collapsed.
 * 2) A sliding Apple-style frosted-glass bottom mini player bar when toggled open.
 * 3) The full IndexedDB offline library modal.
 */
const DOCK_POS_KEY = 'shilla_music_dock_pos_v1';

interface DockPos {
  side: 'left' | 'right';
  yPct: number; // 0.14 .. 0.86 of viewport height
  tucked: boolean;
}

function loadDockPos(): DockPos {
  try {
    const raw = localStorage.getItem(DOCK_POS_KEY);
    if (!raw) return { side: 'left', yPct: 0.8, tucked: false };
    const parsed = JSON.parse(raw) as Partial<DockPos>;
    return {
      side: parsed.side === 'right' ? 'right' : 'left',
      yPct:
        typeof parsed.yPct === 'number' && Number.isFinite(parsed.yPct)
          ? Math.min(0.86, Math.max(0.14, parsed.yPct))
          : 0.8,
      tucked: Boolean(parsed.tucked),
    };
  } catch {
    return { side: 'left', yPct: 0.8, tucked: false };
  }
}

export function FloatingMusicDock({
  libraryOpen,
  onLibraryOpenChange,
  onPlayingChange,
  onToast,
}: FloatingMusicDockProps) {
  const [barOpen, setBarOpen] = useState(false);
  const [dockPos, setDockPos] = useState<DockPos>(loadDockPos);
  const [dragCoords, setDragCoords] = useState<{ x: number; y: number } | null>(null);
  const [tracks, setTracks] = useState<TrackItem[]>([]);
  const [currentIdx, setCurrentIdx] = useState<number>(-1);
  const [playing, setPlaying] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<'off' | 'all' | 'one'>('all');
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    moved: boolean;
  }>({ active: false, pointerId: -1, startX: 0, startY: 0, moved: false });

  useEffect(() => {
    try {
      localStorage.setItem(DOCK_POS_KEY, JSON.stringify(dockPos));
    } catch {
      // ignore storage errors
    }
  }, [dockPos]);

  const reloadTracks = async () => {
    const [bundled, local] = await Promise.all([
      fetchBundledTracks(),
      listAudioTracks().catch(() => [] as TrackItem[]),
    ]);
    setTracks(mergeTrackLists(bundled, local));
  };

  useEffect(() => {
    reloadTracks().catch(() => {});
    return () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    };
  }, []);

  useEffect(() => {
    onPlayingChange(playing);
  }, [playing, onPlayingChange]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = muted ? 0 : volume;
    }
  }, [volume, muted]);

  const playIndex = async (idx: number) => {
    const trk = tracks[idx];
    if (!trk || !audioRef.current) return;
    try {
      if (trk.source === 'bundled' || trk.source === 'remote') {
        if (!trk.url) {
          onToast('تعذر تشغيل هذا المقطع', 'err');
          return;
        }
        if (blobUrlRef.current) {
          URL.revokeObjectURL(blobUrlRef.current);
          blobUrlRef.current = null;
        }
        audioRef.current.src = trk.url;
      } else {
        const url = await getAudioBlobUrl(trk.id);
        if (!url) {
          onToast('تعذر تشغيل هذا المقطع', 'err');
          return;
        }
        if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = url;
        audioRef.current.src = url;
      }
      await audioRef.current.play();
      setCurrentIdx(idx);
      setPlaying(true);
    } catch {
      onToast('اضغط تشغيل مرة أخرى لبدء الصوت', 'info');
    }
  };

  const handleTogglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!tracks.length) {
      onLibraryOpenChange(true);
      onToast('أضف ملفاتك الصوتية من المكتبة لتشغيلها أوفلاين', 'info');
      return;
    }
    if (currentIdx === -1) {
      playIndex(0);
      return;
    }
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      audio.play().then(() => setPlaying(true)).catch(() => {});
    }
  };

  const handleNext = () => {
    if (!tracks.length) return;
    if (shuffle && tracks.length > 1) {
      let next = Math.floor(Math.random() * tracks.length);
      if (next === currentIdx) next = (next + 1) % tracks.length;
      playIndex(next);
      return;
    }
    const next = currentIdx + 1;
    if (next < tracks.length) playIndex(next);
    else if (repeat === 'all') playIndex(0);
    else setPlaying(false);
  };

  const handlePrev = () => {
    if (!tracks.length) return;
    const prev = currentIdx - 1;
    playIndex(prev >= 0 ? prev : tracks.length - 1);
  };

  const handleUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    try {
      const added = await addAudioFiles(files);
      if (!added.length) {
        onToast('اختر ملفات صوتية صالحة (MP3/WAV/M4A/OGG).', 'err');
        return;
      }
      await reloadTracks();
      setBarOpen(true);
      onToast(`تمت إضافة ${added.length} مقطع إلى مكتبة الأوفلاين`, 'ok');
    } catch {
      onToast('تعذر حفظ الملف الصوتي في المتصفح', 'err');
    }
  };

  const fmtTime = (sec: number) => {
    if (!Number.isFinite(sec) || sec <= 0) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const currentTrack = currentIdx >= 0 ? tracks[currentIdx] : null;
  const pct = duration > 0 ? Math.min(100, (progress / duration) * 100) : 0;

  return (
    <>
      <audio
        ref={audioRef}
        onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onEnded={() => {
          if (repeat === 'one' && audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.play().catch(() => {});
          } else {
            handleNext();
          }
        }}
      />

      {/* Hidden shared file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        multiple
        className="hidden"
        onChange={(e) => {
          handleUpload(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Floating Draggable Liquid-Glass Music Orb (snaps to left/right edge & tucks cleanly) */}
      {!barOpen && (
        dockPos.tucked ? (
          <button
            type="button"
            onClick={() => setDockPos((prev) => ({ ...prev, tucked: false }))}
            aria-label="إظهار زر الموسيقى"
            title="اضغط لإظهار زر الموسيقى"
            style={{ top: `${Math.round(dockPos.yPct * 100)}%`, transform: 'translateY(-50%)' }}
            className={`fixed ${dockPos.side === 'left' ? 'left-0 rounded-r-2xl border-l-0' : 'right-0 rounded-l-2xl border-r-0'} z-40 w-7 h-12 music-fab-glass flex items-center justify-center cursor-pointer border border-[#e8b84b]/45 opacity-85 hover:opacity-100 transition-opacity touch-none`}
          >
            {playing ? (
              <span className="w-2 h-2 rounded-full bg-[#f5d37d] animate-pulse" />
            ) : (
              <Music2 className="w-3.5 h-3.5" />
            )}
          </button>
        ) : (
          <button
            type="button"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              dragRef.current = {
                active: true,
                pointerId: e.pointerId,
                startX: e.clientX,
                startY: e.clientY,
                moved: false,
              };
            }}
            onPointerMove={(e) => {
              if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
              const dx = e.clientX - dragRef.current.startX;
              const dy = e.clientY - dragRef.current.startY;
              if (!dragRef.current.moved && Math.hypot(dx, dy) < 7) return;
              dragRef.current.moved = true;
              const vw = window.innerWidth || 390;
              const vh = window.innerHeight || 844;
              const x = Math.min(vw - 28, Math.max(28, e.clientX));
              const y = Math.min(vh - 96, Math.max(72, e.clientY));
              setDragCoords({ x, y });
            }}
            onPointerUp={(e) => {
              if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
              const moved = dragRef.current.moved;
              dragRef.current.active = false;
              dragRef.current.moved = false;
              try {
                e.currentTarget.releasePointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              if (moved) {
                const vw = window.innerWidth || 390;
                const vh = window.innerHeight || 844;
                const side: 'left' | 'right' = e.clientX < vw / 2 ? 'left' : 'right';
                const yPct = Math.min(0.84, Math.max(0.14, e.clientY / vh));
                setDragCoords(null);
                setDockPos({ side, yPct, tucked: false });
              } else {
                setDragCoords(null);
                setBarOpen(true);
              }
            }}
            onPointerCancel={() => {
              dragRef.current.active = false;
              dragRef.current.moved = false;
              setDragCoords(null);
            }}
            aria-label="إظهار شريط الموسيقى (اسحب لتغيير المكان)"
            title="اضغط لفتح الموسيقى · اسحب لتغيير المكان"
            style={
              dragCoords
                ? { left: `${dragCoords.x - 26}px`, top: `${dragCoords.y - 26}px`, bottom: 'auto', right: 'auto' }
                : {
                    top: `${Math.round(dockPos.yPct * 100)}%`,
                    transform: 'translateY(-50%)',
                    ...(dockPos.side === 'left' ? { left: '12px' } : { right: '12px' }),
                  }
            }
            className="fixed z-40 w-[52px] h-[52px] rounded-full music-fab-glass flex items-center justify-center cursor-grab active:cursor-grabbing group touch-none select-none"
          >
            {playing && (
              <span className="music-ring absolute inset-0 rounded-full border border-[#e8b84b]/75 pointer-events-none" />
            )}
            {playing ? (
              <div className="flex items-end gap-[3px] h-4 pointer-events-none">
                <span className="w-[3px] h-3.5 rounded-full bg-white eq-bar" />
                <span className="w-[3px] h-4 rounded-full bg-white eq-bar" style={{ animationDelay: '0.18s' }} />
                <span className="w-[3px] h-2.5 rounded-full bg-white eq-bar" style={{ animationDelay: '0.36s' }} />
              </div>
            ) : (
              <Music2 className="w-5 h-5 transition-transform group-hover:scale-110 pointer-events-none" />
            )}
          </button>
        )
      )}

      {/* Sliding Apple Liquid Glass Bottom Mini Music Player Bar */}
      {barOpen && (
        <div
          role="region"
          aria-label="شريط الموسيقى السفلي"
          className="fixed bottom-[70px] left-2.5 right-2.5 lg:bottom-5 lg:left-6 lg:right-auto lg:w-[470px] z-40 animate-bar-up"
        >
          <div className="music-liquid-glass rounded-3xl overflow-hidden">
            {/* Rich playing-card gold → burgundy → emerald progress hairline */}
            <div className="relative h-0.5 w-full bg-black/10 dark:bg-white/12">
              <div
                className="h-full bg-gradient-to-l from-[#e8b84b] via-[#9e2242] to-[#1ca376] transition-all duration-150"
                style={{ width: `${pct}%` }}
              />
            </div>

            <div className="px-3 sm:px-3.5 py-2 sm:py-2.5 flex items-center justify-between gap-1.5 sm:gap-2">
              {/* Track info + spinning disc badge */}
              <button
                type="button"
                onClick={() => onLibraryOpenChange(true)}
                className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1 text-right cursor-pointer"
              >
                <div
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full music-fab-glass flex items-center justify-center shrink-0 ${
                    playing ? 'vinyl-spin' : ''
                  }`}
                >
                  {playing ? (
                    <div className="w-3.5 h-3.5 rounded-full bg-white/90 shadow-inner" />
                  ) : (
                    <Music2 className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">
                    {currentTrack ? currentTrack.name : tracks.length > 0 ? tracks[0].name : 'موسيقى الشلة'}
                  </div>
                  <div className="text-[10px] text-[var(--ink-secondary)] truncate">
                    {currentTrack ? (
                      <span className="num">{fmtTime(progress)} / {fmtTime(duration)}</span>
                    ) : tracks.length > 0 ? (
                      <span>{tracks.length} مقاطع · اضغط للمكتبة</span>
                    ) : (
                      <span>أضف مقاطع أوفلاين</span>
                    )}
                  </div>
                </div>
              </button>

              {/* Compact Frosted Playback Controls */}
              <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handlePrev}
                  className="w-8 h-8 rounded-full hover:bg-black/10 dark:hover:bg-white/15 flex items-center justify-center text-[var(--ink-primary)] cursor-pointer transition"
                  aria-label="المقطع السابق"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="w-9 h-9 rounded-full music-fab-glass flex items-center justify-center cursor-pointer"
                  aria-label={playing ? 'إيقاف مؤقت' : 'تشغيل'}
                >
                  {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 translate-x-[0.5px]" />}
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  className="w-8 h-8 rounded-full hover:bg-black/10 dark:hover:bg-white/15 flex items-center justify-center text-[var(--ink-primary)] cursor-pointer transition"
                  aria-label="المقطع التالي"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onLibraryOpenChange(true)}
                  className="w-8 h-8 rounded-full hover:bg-black/10 dark:hover:bg-white/15 flex items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer transition"
                  aria-label="فتح مكتبة الصوت"
                  title="قائمة المقاطع"
                >
                  <ListMusic className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBarOpen(false);
                    setDockPos((prev) => ({ ...prev, tucked: true }));
                    onToast('انكمش زر الموسيقى على طرف الشاشة — اضغط اللسان الصغير لإرجاعه', 'info');
                  }}
                  className="h-8 px-2 rounded-full hover:bg-black/10 dark:hover:bg-white/15 flex items-center justify-center text-[10px] font-bold text-[var(--ink-secondary)] cursor-pointer transition whitespace-nowrap"
                  aria-label="إخفاء الزر للطرف"
                  title="إخفاء الزر على طرف الشاشة"
                >
                  للطرف
                </button>
                <button
                  type="button"
                  onClick={() => setBarOpen(false)}
                  className="w-8 h-8 rounded-full hover:bg-black/10 dark:hover:bg-white/15 flex items-center justify-center text-[var(--ink-muted)] cursor-pointer transition"
                  aria-label="إخفاء الشريط"
                  title="طي الشريط"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full Library Modal */}
      {libraryOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-md">
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl glass-bar p-5 space-y-4 max-h-[88vh] flex flex-col animate-enter">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Music2 className="w-5 h-5 text-[var(--accent-gold)]" />
                <h2 className="font-display font-bold text-base">مكتبة الموسيقى أوفلاين</h2>
              </div>
              <button
                type="button"
                onClick={() => onLibraryOpenChange(false)}
                className="w-9 h-9 rounded-xl bg-[var(--bg-subtle)] flex items-center justify-center cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Now Playing */}
            <div className="lounge-subtle rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-bold text-sm truncate">
                    {currentTrack ? currentTrack.name : 'لا يوجد مقطع قيد التشغيل'}
                  </div>
                  <div className="text-[11px] text-[var(--ink-muted)]">
                    {currentTrack
                      ? currentTrack.source === 'remote'
                        ? 'بث مباشر · بدون استهلاك مساحة التطبيق'
                        : currentTrack.source === 'bundled'
                          ? `${formatBytes(currentTrack.size)} · مدمج في التطبيق`
                          : `${formatBytes(currentTrack.size)} · محفوظ محلياً`
                      : 'أضف أغانيك المفضلة للجلسة أو ارفعها إلى public/music'}
                  </div>
                </div>
                {playing && (
                  <div className="flex items-end gap-0.5 h-5 shrink-0">
                    <span className="w-1 h-4 bg-[var(--accent-gold)] rounded-full eq-bar" />
                    <span className="w-1 h-5 bg-[var(--accent-emerald)] rounded-full eq-bar" style={{ animationDelay: '0.2s' }} />
                    <span className="w-1 h-3 bg-[var(--accent-gold)] rounded-full eq-bar" style={{ animationDelay: '0.35s' }} />
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <input
                  type="range"
                  min={0}
                  max={duration || 1}
                  value={Math.min(progress, duration || 1)}
                  onChange={(e) => {
                    const t = Number(e.target.value);
                    if (audioRef.current) audioRef.current.currentTime = t;
                    setProgress(t);
                  }}
                  className="w-full accent-amber-500"
                  aria-label="موضع التشغيل"
                />
                <div className="flex justify-between text-[10px] num text-[var(--ink-muted)]">
                  <span>{fmtTime(progress)}</span>
                  <span>{fmtTime(duration)}</span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShuffle((s) => !s)}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer ${
                    shuffle ? 'bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]' : 'text-[var(--ink-muted)]'
                  }`}
                  aria-label="تشغيل عشوائي"
                >
                  <Shuffle className="w-4 h-4" />
                </button>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={handlePrev} className="w-10 h-10 rounded-xl bg-[var(--bg-surface)] flex items-center justify-center cursor-pointer" aria-label="السابق">
                    <SkipForward className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    className="w-12 h-12 rounded-2xl btn-gold-3d flex items-center justify-center cursor-pointer"
                    aria-label={playing ? 'إيقاف مؤقت' : 'تشغيل'}
                  >
                    {playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                  </button>
                  <button type="button" onClick={handleNext} className="w-10 h-10 rounded-xl bg-[var(--bg-surface)] flex items-center justify-center cursor-pointer" aria-label="التالي">
                    <SkipBack className="w-4 h-4" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer ${
                    repeat !== 'off' ? 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]' : 'text-[var(--ink-muted)]'
                  }`}
                  aria-label="تكرار"
                >
                  {repeat === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
                </button>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button type="button" onClick={() => setMuted((m) => !m)} className="text-[var(--ink-secondary)] cursor-pointer" aria-label="كتم الصوت">
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => {
                    setMuted(false);
                    setVolume(Number(e.target.value));
                  }}
                  className="flex-1 accent-emerald-500"
                  aria-label="مستوى الصوت"
                />
              </div>
            </div>

            {/* Library actions */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-10 px-4 rounded-xl bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة ملفات صوتية</span>
              </button>
              {tracks.some((t) => t.source === 'local') && (
                <button
                  type="button"
                  onClick={async () => {
                    await clearAudioLibrary();
                    if (currentTrack?.source === 'local') {
                      setCurrentIdx(-1);
                      setPlaying(false);
                      if (audioRef.current) audioRef.current.pause();
                    }
                    await reloadTracks();
                    onToast('تم مسح المقاطع المحلية', 'info');
                  }}
                  className="text-xs text-[var(--accent-rose)] font-semibold cursor-pointer"
                >
                  {tracks.some((t) => t.source !== 'local') ? 'مسح المحلي' : 'حذف الكل'}
                </button>
              )}
            </div>

            {/* Tracklist */}
            <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-hairline)] min-h-[100px]">
              {tracks.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--ink-muted)]">
                  المكتبة فارغة — أضف مقاطع MP3/M4A هنا، أو ارفعها داخل مجلد <span className="num">public/music/</span> لتندمج دائماً بالآيفون والأندرويد.
                </div>
              ) : (
                tracks.map((trk, idx) => (
                  <div key={trk.id} className="py-2.5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        playIndex(idx);
                        setBarOpen(true);
                      }}
                      className={`text-right min-w-0 flex-1 cursor-pointer ${
                        idx === currentIdx ? 'text-[var(--accent-gold)] font-bold' : ''
                      }`}
                    >
                      <div className="text-sm truncate">{trk.name}</div>
                      <div className="text-[10px] text-[var(--ink-muted)] num">
                        {trk.source === 'remote'
                          ? 'بث مباشر · 0 KB'
                          : trk.source === 'bundled'
                            ? `مدمج · ${formatBytes(trk.size)}`
                            : formatBytes(trk.size)}
                      </div>
                    </button>
                    {trk.source === 'local' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteAudioTrack(trk.id);
                          setTracks((prev) => prev.filter((x) => x.id !== trk.id));
                        }}
                        className="w-8 h-8 rounded-lg text-[var(--ink-muted)] hover:text-[var(--accent-rose)] flex items-center justify-center cursor-pointer"
                        aria-label="حذف المقطع"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
