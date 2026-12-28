import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import {
  Activity,
  Camera,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Lock,
  Radio,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type {
  QrPayloadV2,
  RemoteRoomSnapshot,
  SavedSquadProfile,
  SyncSettings,
  TableSlot,
  TableState,
} from '../types/shilla';
import { decodeQrPayload, encodeQrPayloadV2 } from '../utils/gameRules';
import { generateQrInviteCardDataUrl } from '../utils/canvasExport';
import {
  decryptSnapshot,
  encryptSnapshot,
  getSessionClientId,
  pullEncryptedRoom,
  pushEncryptedRoom,
} from '../utils/sync';

interface LiveSyncViewProps {
  activeTable: TableSlot;
  table: TableState;
  sync: SyncSettings;
  savedProfiles: SavedSquadProfile[];
  remoteSnaps: RemoteRoomSnapshot[];
  syncStatus: 'connecting' | 'connected' | 'offline';
  onUpdateSync: (next: SyncSettings) => void;
  onMergeRemoteSnaps: (snaps: RemoteRoomSnapshot[]) => void;
  onApplyQrPayload: (payload: QrPayloadV2) => void;
  onSaveProfile: (profile: SavedSquadProfile) => void;
  onLoadProfile: (profile: SavedSquadProfile) => void;
  onDeleteProfile: (id: string) => void;
  onOpenPreview: (dataUrl: string, title: string) => void;
  onToast: (msg: string, tone?: 'ok' | 'err' | 'info') => void;
}

export function LiveSyncView({
  activeTable,
  table,
  sync,
  savedProfiles,
  remoteSnaps,
  syncStatus,
  onUpdateSync,
  onMergeRemoteSnaps,
  onApplyQrPayload,
  onSaveProfile,
  onLoadProfile,
  onDeleteProfile,
  onOpenPreview,
  onToast,
}: LiveSyncViewProps) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [busyPush, setBusyPush] = useState(false);
  const [busyPull, setBusyPull] = useState(false);
  const [busyTest, setBusyTest] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [manualPacket, setManualPacket] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  // Camera QR scanner via jsQR (works across Safari / Android WebView / Chrome)
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const qrPayloadObj: QrPayloadV2 = {
    v: 2,
    code: sync.squadCode || 'SHL-0000',
    pass: sync.squadPass || '',
    slot: activeTable,
    players: table.players,
    teams: table.teams,
    trixMode: table.trix.mode,
    complexMode: table.complex.mode,
    classicTarget: table.classic.target,
    classicRuleMode: table.classic.ruleMode,
    tx: table.trix.scores,
    cx: table.complex.scores,
    sy: table.syrian.scores,
    cl: table.classic.scores,
  };
  const encodedPayload = encodeQrPayloadV2(qrPayloadObj);

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(encodedPayload, {
      width: 300,
      margin: 2,
      color: { dark: '#0a1412', light: '#ffffff' },
    })
      .then((url) => {
        if (alive) setQrDataUrl(url);
      })
      .catch(() => {
        if (alive) setQrDataUrl('');
      });
    return () => {
      alive = false;
    };
  }, [encodedPayload]);

  const stopCamera = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setScanning(false);
  };

  useEffect(() => () => stopCamera(), []);

  const startCameraScan = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      onToast('الكاميرا غير متاحة — يمكنك رفع صورة QR بدلاً من ذلك.', 'err');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setScanning(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
          scanLoop();
        }
      }, 60);
    } catch {
      onToast('تعذر فتح الكاميرا — تأكد من منح الإذن أو ارفع صورة الكود.', 'err');
      stopCamera();
    }
  };

  const scanLoop = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const hit = jsQR(imgData.data, imgData.width, imgData.height);
        if (hit?.data) {
          const decoded = decodeQrPayload(hit.data);
          if (decoded) {
            stopCamera();
            onApplyQrPayload(decoded);
            onToast(`تم استيراد غرفة ${decoded.code} بنجاح!`, 'ok');
            return;
          }
        }
      }
    }
    rafRef.current = requestAnimationFrame(scanLoop);
  };

  const handleScanImageFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const hit = jsQR(imgData.data, imgData.width, imgData.height);
        if (!hit?.data) {
          onToast('لم يتم العثور على رمز QR صالح داخل الصورة.', 'err');
          return;
        }
        const decoded = decodeQrPayload(hit.data);
        if (!decoded) {
          onToast('رمز QR ليس من تطبيق شِلّة بلس.', 'err');
          return;
        }
        onApplyQrPayload(decoded);
        onToast(`تم تطبيق بيانات غرفة ${decoded.code}!`, 'ok');
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const buildSnapshot = (): RemoteRoomSnapshot => ({
    clientId: getSessionClientId(),
    sender: sync.myName || table.players[0],
    slot: activeTable,
    sentAt: Date.now(),
    players: table.players,
    teams: table.teams,
    tx: table.trix.scores,
    cx: table.complex.scores,
    sy: table.syrian.scores,
    cl: table.classic.scores,
    trixMode: table.trix.mode,
    complexMode: table.complex.mode,
    classicTarget: table.classic.target,
    classicRuleMode: table.classic.ruleMode,
    summary: `تركس (${table.trix.scores.join('/')}) · طرنيب (${table.classic.scores.join('-')})`,
  });

  const handlePush = async () => {
    setBusyPush(true);
    const snapshot = buildSnapshot();
    const res = await pushEncryptedRoom(sync.squadCode, sync.squadPass, snapshot);
    setBusyPush(false);
    if (res.ok) {
      onUpdateSync({
        ...sync,
        lastSyncAt: Date.now(),
        lastCursor: res.msgId || sync.lastCursor,
      });
      onToast(`تم إرسال النتائج المشفّرة (${res.byteLength ?? 0} بايت)`, 'ok');
    } else {
      onToast(res.error || 'تعذر الإرسال', 'err');
    }
  };

  const handlePull = async (fullHistory = false) => {
    setBusyPull(true);
    const res = await pullEncryptedRoom({
      squadCode: sync.squadCode,
      squadPass: sync.squadPass,
      sinceCursor: sync.lastCursor,
      fullHistory,
    });
    setBusyPull(false);
    if (res.ok) {
      if (res.snapshots.length > 0) {
        onMergeRemoteSnaps(res.snapshots);
      }
      onUpdateSync({
        ...sync,
        lastCursor: res.nextCursor || sync.lastCursor,
        lastSyncAt: Date.now(),
      });
      if (res.undecryptableCount > 0 && res.snapshots.length === 0) {
        onToast(`تم العثور على ${res.undecryptableCount} رسالة لكن كلمة السر غير مطابقة`, 'err');
      } else {
        onToast(
          res.snapshots.length > 0
            ? `تم جلب ${res.snapshots.length} تحديث مشفّر`
            : 'لا توجد تحديثات جديدة حالياً',
          'info'
        );
      }
    } else {
      onToast(res.error || 'تعذر التحديث', 'err');
    }
  };

  const handleRunDiagnostic = async () => {
    setBusyTest(true);
    setTestResult(null);
    try {
      const code = sync.squadCode.trim() || 'SHL-TEST';
      const pass = sync.squadPass.trim();
      if (!pass) {
        setTestResult({ ok: false, msg: 'أدخل كلمة سر الغرفة أولاً لتشغيل اختبار التشفير.' });
        return;
      }
      const snap = buildSnapshot();
      const cipher = await encryptSnapshot(snap, code, pass);
      const roundtrip = await decryptSnapshot(cipher, code, pass);
      if (!roundtrip || roundtrip.sentAt !== snap.sentAt) {
        setTestResult({ ok: false, msg: 'فشل اختبار فك التشفير المحلي.' });
        return;
      }
      const pushRes = await pushEncryptedRoom(code, pass, snap);
      if (!pushRes.ok) {
        setTestResult({
          ok: false,
          msg: `التشفير المحلي سليم (${cipher.length} بايت)، لكن تعذر الوصول للخادم: ${pushRes.error}`,
        });
        return;
      }
      onUpdateSync({
        ...sync,
        lastCursor: pushRes.msgId || sync.lastCursor,
        lastSyncAt: Date.now(),
      });
      setTestResult({
        ok: true,
        msg: `المزامنة سليمة 100% — تم التشفير (AES-GCM، ${pushRes.byteLength ?? cipher.length} بايت) والإرسال للخادم بنجاح (ID: ${pushRes.msgId || 'ok'}).`,
      });
    } catch {
      setTestResult({ ok: false, msg: 'حدث خطأ أثناء الفحص.' });
    } finally {
      setBusyTest(false);
    }
  };

  const handleExportQrCard = async () => {
    const url = await generateQrInviteCardDataUrl({
      payload: encodedPayload,
      squadName: sync.squadName || 'شلة السهرة',
      squadCode: sync.squadCode,
      tableLabel: activeTable === 'table1' ? 'الطاولة 1' : 'الطاولة 2',
    });
    if (url) onOpenPreview(url, `بطاقة دعوة ${sync.squadCode}`);
  };

  const copyText = (text: string, msg: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    onToast(msg, 'ok');
  };

  return (
    <div className="space-y-5 animate-enter">
      {/* Room Credentials */}
      <div className="lounge-card rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="icon-3d w-11 h-11 rounded-2xl bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-base">غرفة الشلة المشفّرة (AES-GCM)</h2>
              <p className="text-xs text-[var(--ink-muted)] flex items-center gap-1.5">
                {syncStatus === 'connected' && <span className="inline-block w-2 h-2 rounded-full bg-emerald-500" />}
                <span>
                  {syncStatus === 'connected'
                    ? 'متصل لحظياً عبر القناة المشفّرة'
                    : syncStatus === 'connecting'
                      ? 'جاري الاتصال...'
                      : 'جاهز للمزامنة اليدوية والأوفلاين'}
                </span>
                {sync.lastSyncAt && (
                  <span className="num">
                    · آخر تحديث {new Date(sync.lastSyncAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onSaveProfile({
                id: `prof_${Date.now()}`,
                name: sync.squadName || sync.squadCode,
                code: sync.squadCode,
                pass: sync.squadPass,
                playerName: sync.myName,
                players: table.players,
                teams: table.teams,
                updatedAt: Date.now(),
              })
            }
            className="h-9 px-3 rounded-xl bg-[var(--bg-subtle)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>حفظ البروفايل</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] text-[var(--ink-muted)] block">اسم الشلة</label>
            <input
              value={sync.squadName}
              onChange={(e) => onUpdateSync({ ...sync, squadName: e.target.value })}
              className="w-full h-10 px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] text-[var(--ink-muted)] block">كود الغرفة</label>
            <div className="flex gap-1.5">
              <input
                value={sync.squadCode}
                onChange={(e) =>
                  onUpdateSync({
                    ...sync,
                    squadCode: e.target.value.toUpperCase(),
                    lastCursor: '',
                  })
                }
                className="w-full h-10 px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm num"
              />
              <button
                type="button"
                onClick={() => {
                  copyText(sync.squadCode, 'تم نسخ كود الغرفة');
                  setCopiedCode(true);
                  setTimeout(() => setCopiedCode(false), 1500);
                }}
                className="w-10 h-10 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="نسخ كود الغرفة"
              >
                {copiedCode ? <Check className="w-4 h-4 text-[var(--accent-emerald)]" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] text-[var(--ink-muted)] flex items-center gap-1">
              <Lock className="w-3 h-3" />
              <span>كلمة سر التشفير</span>
            </label>
            <input
              type="password"
              value={sync.squadPass}
              onChange={(e) =>
                onUpdateSync({
                  ...sync,
                  squadPass: e.target.value,
                  lastCursor: '',
                })
              }
              placeholder="مطلوبة للمزامنة المشفّرة"
              className="w-full h-10 px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] text-[var(--ink-muted)] block">اسمك في الغرفة</label>
            <input
              value={sync.myName}
              onChange={(e) => onUpdateSync({ ...sync, myName: e.target.value })}
              className="w-full h-10 px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm"
            />
          </div>
        </div>

        <label className="lounge-subtle rounded-xl p-3 flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-xs font-bold">إرسال تلقائي عند تغيّر النتيجة</div>
            <div className="text-[11px] text-[var(--ink-muted)]">
              يرسل تحديثاً مشفّراً بهدوء بعد كل جولة (مع منع التكرار وبدون إزعاج).
            </div>
          </div>
          <input
            type="checkbox"
            checked={sync.autoPush}
            onChange={(e) => onUpdateSync({ ...sync, autoPush: e.target.checked })}
            className="w-5 h-5 accent-emerald-500"
          />
        </label>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            disabled={busyPush}
            onClick={handlePush}
            className="h-10 px-4 rounded-xl btn-gold-3d text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{busyPush ? 'جاري الإرسال...' : 'إرسال نتائج الطاولة'}</span>
          </button>
          <button
            type="button"
            disabled={busyPull}
            onClick={() => handlePull(false)}
            className="h-10 px-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busyPull ? 'animate-spin' : ''}`} />
            <span>تحديث تدريجي</span>
          </button>
          <button
            type="button"
            disabled={busyPull}
            onClick={() => handlePull(true)}
            className="h-10 px-3.5 rounded-xl bg-[var(--bg-subtle)] text-xs text-[var(--ink-secondary)] cursor-pointer disabled:opacity-50"
          >
            جلب آخر 24 ساعة
          </button>
          <button
            type="button"
            disabled={busyTest}
            onClick={handleRunDiagnostic}
            className="h-10 px-3.5 rounded-xl bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Activity className={`w-3.5 h-3.5 ${busyTest ? 'animate-pulse' : ''}`} />
            <span>{busyTest ? 'جاري الفحص...' : 'اختبار المزامنة'}</span>
          </button>
        </div>

        {testResult && (
          <div
            className={`rounded-xl p-3 text-xs font-semibold border ${
              testResult.ok
                ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)]/30 text-[var(--accent-emerald)]'
                : 'bg-[var(--accent-rose-soft)] border-[var(--accent-rose)]/30 text-[var(--accent-rose)]'
            }`}
          >
            {testResult.msg}
          </div>
        )}
      </div>

      {/* QR Card v2 + Cross-browser jsQR Scanner */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="lounge-card rounded-3xl p-5 flex flex-col items-center text-center gap-4">
          <div>
            <h3 className="font-display font-bold text-base">بطاقة QR الكاملة (الإصدار 2)</h3>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              تتضمن أسماء الفرق، نظام اللعب، الهدف، ونتائج الألعاب الأربع بالكامل.
            </p>
          </div>

          <div className="p-3 bg-white rounded-2xl shadow-xl">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt={`رمز QR لغرفة ${sync.squadCode}`} className="w-52 h-52 block" />
            ) : (
              <div className="w-52 h-52 flex items-center justify-center text-xs text-slate-500">
                جاري التوليد...
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={handleExportQrCard}
              className="h-10 px-4 rounded-xl btn-gold-3d text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>حفظ كبطاقة صورة</span>
            </button>
            <button
              type="button"
              onClick={() => copyText(encodedPayload, 'تم نسخ حزمة QR لنقلها أوفلاين')}
              className="h-10 px-4 rounded-xl bg-[var(--bg-subtle)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>نسخ الحزمة</span>
            </button>
          </div>
        </div>

        <div className="lounge-card rounded-3xl p-5 space-y-4">
          <div>
            <h3 className="font-display font-bold text-base">مسح أو استيراد QR (متوافق مع كل الأجهزة)</h3>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              يعمل على Safari و Android WebView باستخدام فك تشفير داخلي (jsQR).
            </p>
          </div>

          {scanning ? (
            <div className="relative rounded-2xl overflow-hidden bg-black aspect-video">
              <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
              <canvas ref={canvasRef} className="hidden" />
              <button
                type="button"
                onClick={stopCamera}
                className="absolute top-3 left-3 h-9 px-3 rounded-xl bg-black/70 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>إيقاف</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={startCameraScan}
                className="h-24 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex flex-col items-center justify-center gap-2 hover:border-[var(--border-strong)] active:scale-[0.98] transition cursor-pointer"
              >
                <Camera className="w-6 h-6 text-[var(--accent-gold)]" />
                <span className="text-xs font-bold">فتح الكاميرا</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-24 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex flex-col items-center justify-center gap-2 hover:border-[var(--border-strong)] active:scale-[0.98] transition cursor-pointer"
              >
                <ImageIcon className="w-6 h-6 text-[var(--accent-emerald)]" />
                <span className="text-xs font-bold">اختيار صورة QR</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleScanImageFile(file);
                  e.target.value = '';
                }}
              />
            </div>
          )}

          <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
            <label className="text-[11px] text-[var(--ink-muted)] block">أو الصق حزمة مزامنة يدوياً</label>
            <div className="flex gap-2">
              <input
                value={manualPacket}
                onChange={(e) => setManualPacket(e.target.value)}
                placeholder="SHILLA2:{...}"
                className="flex-1 h-10 px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs num"
              />
              <button
                type="button"
                onClick={() => {
                  const decoded = decodeQrPayload(manualPacket);
                  if (!decoded) {
                    onToast('الحزمة غير صالحة', 'err');
                    return;
                  }
                  onApplyQrPayload(decoded);
                  setManualPacket('');
                  onToast('تم استيراد الحزمة بنجاح!', 'ok');
                }}
                className="h-10 px-4 rounded-xl bg-[var(--accent-emerald)] text-white text-xs font-bold cursor-pointer"
              >
                تطبيق
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Saved Squad Profiles */}
      {savedProfiles.length > 0 && (
        <div className="lounge-card rounded-2xl p-4 space-y-3">
          <h3 className="font-display font-bold text-sm">الشلل والغرف المحفوظة</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {savedProfiles.map((prof) => (
              <div key={prof.id} className="lounge-subtle rounded-xl p-3 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onLoadProfile(prof)}
                  className="text-right min-w-0 flex-1 cursor-pointer"
                >
                  <div className="font-bold text-xs truncate">{prof.name}</div>
                  <div className="text-[10px] text-[var(--ink-muted)] num">{prof.code} · {prof.players.join('، ')}</div>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteProfile(prof.id)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--accent-rose)] cursor-pointer"
                  aria-label="حذف البروفايل"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Remote Live Feed (populated by BOTH WebSocket AND pull) */}
      {remoteSnaps.length > 0 && (
        <div className="lounge-card rounded-2xl p-4 space-y-2.5">
          <h3 className="font-display font-bold text-sm flex items-center gap-2">
            <Radio className="w-4 h-4 text-[var(--accent-emerald)]" />
            <span>التحديثات المستلمة من الغرفة ({remoteSnaps.length})</span>
          </h3>
          <div className="divide-y divide-[var(--border-hairline)]">
            {remoteSnaps.map((snap, idx) => (
              <div key={snap.msgId || `${snap.sender}_${snap.sentAt}_${idx}`} className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold">
                    {snap.sender} · {snap.slot === 'table1' ? 'طاولة 1' : 'طاولة 2'}
                  </div>
                  <div className="text-[11px] text-[var(--ink-muted)] truncate">{snap.summary}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onApplyQrPayload({
                      v: 2,
                      code: sync.squadCode,
                      pass: sync.squadPass,
                      slot: snap.slot,
                      players: snap.players,
                      teams: snap.teams,
                      trixMode: snap.trixMode,
                      complexMode: snap.complexMode,
                      classicTarget: snap.classicTarget,
                      classicRuleMode: snap.classicRuleMode,
                      tx: snap.tx,
                      cx: snap.cx,
                      sy: snap.sy,
                      cl: snap.cl,
                    });
                    onToast('تم تطبيق لقطة الغرفة على الطاولة', 'ok');
                  }}
                  className="h-8 px-3 rounded-lg bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] text-xs font-bold cursor-pointer"
                >
                  استيراد
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
