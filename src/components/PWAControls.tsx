import React, { useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({
  compact = false,
  className = '',
}: {
  compact?: boolean;
  className?: string;
}) {
  const { canInstall, isInstalled, isIOS, install } = usePWAInstall();
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (canInstall) {
      await install();
    } else if (isIOS) {
      setIosGuideOpen(true);
    } else {
      setIosGuideOpen(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`flex items-center justify-center gap-1.5 font-bold transition cursor-pointer ${
          compact
            ? 'h-9 px-3 rounded-xl bg-[var(--accent-gold-soft)] border border-[var(--border-strong)] text-[var(--accent-gold)] text-xs'
            : 'h-10 px-4 rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] text-xs shadow-sm'
        } ${className}`}
      >
        {canInstall ? <Download className="w-3.5 h-3.5" /> : <Smartphone className="w-3.5 h-3.5" />}
        <span>{canInstall ? 'تثبيت التطبيق' : 'تثبيت على الهاتف'}</span>
      </button>

      {iosGuideOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl bg-[var(--bg-surface-solid)] border border-[var(--border-hairline)] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base">تثبيت شِلّة بلس على جهازك</h3>
              <button
                type="button"
                onClick={() => setIosGuideOpen(false)}
                className="w-8 h-8 rounded-xl bg-[var(--bg-subtle)] flex items-center justify-center cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs text-[var(--ink-secondary)] leading-relaxed">
              <div className="lounge-subtle rounded-xl p-3 flex items-start gap-2.5">
                <Share className="w-4 h-4 text-[var(--accent-sky)] shrink-0 mt-0.5" />
                <div>
                  <strong className="text-[var(--ink-primary)] block mb-0.5">على آيفون (Safari):</strong>
                  اضغط زر المشاركة بالأسفل ثم اختر «إضافة إلى الشاشة الرئيسية».
                </div>
              </div>
              <div className="lounge-subtle rounded-xl p-3 flex items-start gap-2.5">
                <PlusSquare className="w-4 h-4 text-[var(--accent-emerald)] shrink-0 mt-0.5" />
                <div>
                  <strong className="text-[var(--ink-primary)] block mb-0.5">على أندرويد (Chrome):</strong>
                  اضغط قائمة المتصفح (⋮) ثم اختر «تثبيت التطبيق» أو «إضافة للشاشة الرئيسية» ليشتغل أوفلاين.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIosGuideOpen(false)}
              className="w-full h-10 rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] text-xs font-bold cursor-pointer"
            >
              تمام
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const { isOnline } = usePWAInstall();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed top-16 left-1/2 -translate-x-1/2 z-40 px-3.5 py-1.5 rounded-full bg-amber-950/95 border border-amber-500/40 text-amber-200 text-[11px] font-bold flex items-center gap-1.5 shadow-lg backdrop-blur-md pointer-events-none"
    >
      <WifiOff className="w-3.5 h-3.5" />
      <span>أنت تعمل بدون إنترنت — كل الحسابات محفوظة محلياً</span>
    </div>
  );
}
