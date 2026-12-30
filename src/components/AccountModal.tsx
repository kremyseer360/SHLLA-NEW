import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import type { QueryDocumentSnapshot } from 'firebase/firestore';
import {
  Camera,
  Check,
  ChevronDown,
  Cloud,
  CloudDownload,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  History,
  Image as ImageIcon,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  QrCode,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { AccountAvatarId, ArchiveRecord, DebtItem, ShillaAppState, UserAccount } from '../types/shilla';
import {
  buildAccountBundle,
  createUserAccount,
  estimateLocalStorageKB,
  normalizeSyncCode,
  parseAccountBundle,
} from '../utils/accounts';
import { downloadTextFile } from '../utils/storage';
import {
  buildSquadInviteUrl,
  parseSquadInviteInput,
  validateSquadInputs,
  type SquadInvitePayload,
} from '../utils/squadCrypto';
import {
  createSquadAccountCloud,
  firebaseAuthProvidersUrl,
  firebaseProjectId,
  isQuotaExceededMessage,
  loadArchivePageCloud,
  pushEncryptedSquadLiveState,
  signInSquadAccountCloud,
  signOutSquadCloud,
  SquadAuthError,
  syncArchiveBatchToCloud,
  syncDebtsBatchToCloud,
} from '../lib/firebase';
import type { ActiveSquadSession } from '../lib/squadSession';
import { AVATAR_OPTIONS, AccountAvatarGlyph } from './LuxuryIcons';

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  appState: ShillaAppState;
  squadSession: ActiveSquadSession | null;
  authReady: boolean;
  autoSyncState: 'idle' | 'saving' | 'synced' | 'error';
  lastAutoSyncAt: number | null;
  lastUpdatedBy: string;
  cloudArchiveCount: number;
  initialInvite?: SquadInvitePayload | null;
  onClearInitialInvite: () => void;
  onSquadAuthenticated: (params: {
    session: ActiveSquadSession;
    nextState?: ShillaAppState;
    archiveRecords?: ArchiveRecord[];
    debtRecords?: DebtItem[];
    archiveCount?: number;
    updatedBy?: string;
    rememberedPassword?: string;
  }) => void;
  onSquadSignOut: () => void;
  onMergeArchivePage: (records: ArchiveRecord[]) => void;
  onUpdateAccountProfile: (displayName: string, avatar: AccountAvatarId) => void;
  onToggleRole: (nextRole: 'editor' | 'viewer') => void;
  onImportBackup: (acc: UserAccount, importedState: ShillaAppState) => void;
  onToast: (msg: string, tone?: 'ok' | 'err' | 'info') => void;
}

function getPasswordStrength(pw: string): { score: 0 | 1 | 2 | 3; label: string; color: string } {
  if (!pw) return { score: 0, label: '', color: 'bg-white/10' };
  let pts = 0;
  if (pw.length >= 6) pts += 1;
  if (pw.length >= 10) pts += 1;
  if (/[A-Za-z]/.test(pw) && /\d/.test(pw)) pts += 1;
  if (/[^A-Za-z0-9]/.test(pw)) pts += 1;
  if (pts <= 1) return { score: 1, label: 'ضعيفة', color: 'bg-rose-400' };
  if (pts === 2) return { score: 2, label: 'متوسطة', color: 'bg-amber-400' };
  return { score: 3, label: 'قوية وممتازة', color: 'bg-emerald-400' };
}

export function AccountModal({
  open,
  onClose,
  appState,
  squadSession,
  authReady,
  autoSyncState,
  lastAutoSyncAt,
  lastUpdatedBy,
  cloudArchiveCount,
  initialInvite = null,
  onClearInitialInvite,
  onSquadAuthenticated,
  onSquadSignOut,
  onMergeArchivePage,
  onUpdateAccountProfile,
  onToggleRole,
  onImportBackup,
  onToast,
}: AccountModalProps) {
  const [tab, setTab] = useState<'create' | 'login'>('create');
  const [squadName, setSquadName] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [displayName, setDisplayName] = useState(appState.sync.myName || '');
  const [avatar, setAvatar] = useState<AccountAvatarId>('crown');
  const [errorMsg, setErrorMsg] = useState('');
  const [providerNotice, setProviderNotice] = useState(false);
  const [busyAuth, setBusyAuth] = useState(false);

  // In-memory password (NEVER written to localStorage/Firestore) so user can generate instant-join QR during this visit
  const [sessionPasswordMemo, setSessionPasswordMemo] = useState('');
  const [includePassInQr, setIncludePassInQr] = useState(false);
  const [qrRole, setQrRole] = useState<'editor' | 'viewer'>('viewer');
  const [pendingRole, setPendingRole] = useState<'editor' | 'viewer'>('editor');
  const [qrUnlockPass, setQrUnlockPass] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [qrVisible, setQrVisible] = useState(true);
  const [copiedWhat, setCopiedWhat] = useState<'link' | 'name' | null>(null);

  // Cloud actions
  const [busyPush, setBusyPush] = useState(false);
  const [busyPull, setBusyPull] = useState(false);
  const [busyArchive, setBusyArchive] = useState(false);
  const [archiveCursor, setArchiveCursor] = useState<QueryDocumentSnapshot | null>(null);
  const [archiveHasMore, setArchiveHasMore] = useState(true);
  const [showMore, setShowMore] = useState(false);
  const [retryCloudPass, setRetryCloudPass] = useState('');

  // QR Scanner (jsQR)
  const [scanning, setScanning] = useState(false);
  const [inviteInput, setInviteInput] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const qrFileRef = useRef<HTMLInputElement | null>(null);
  const backupFileRef = useRef<HTMLInputElement | null>(null);

  // Apply incoming QR / link invite smoothly
  useEffect(() => {
    if (!open || !initialInvite) return;
    setTab('login');
    setSquadName(initialInvite.n);
    if (initialInvite.p) {
      setPassword(initialInvite.p);
      setSessionPasswordMemo(initialInvite.p);
    }
    setPendingRole(initialInvite.r === 'viewer' ? 'viewer' : 'editor');
    setErrorMsg('');
    onToast(
      initialInvite.r === 'viewer'
        ? `تم تجهيز دعوة مشاهدة فقط لشلة «${initialInvite.n}»`
        : `تم تجهيز دعوة شلة «${initialInvite.n}» — اضغط دخول للمزامنة`,
      'info',
    );
  }, [open, initialInvite, onToast]);

  // Reset cursor when switching squads
  useEffect(() => {
    setArchiveCursor(null);
    setArchiveHasMore(true);
  }, [squadSession?.squadId]);

  const stopCamera = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setScanning(false);
  };

  useEffect(() => {
    if (!open) stopCamera();
    return () => stopCamera();
  }, [open]);

  const effectiveQrPassword = includePassInQr ? sessionPasswordMemo || qrUnlockPass.trim() : '';
  const inviteUrl = squadSession
    ? buildSquadInviteUrl(
        window.location.origin,
        import.meta.env.BASE_URL || '/',
        squadSession.squadName,
        effectiveQrPassword.length >= 6 ? effectiveQrPassword : undefined,
        qrRole,
      )
    : '';

  useEffect(() => {
    let cancelled = false;
    if (!open || !squadSession || !inviteUrl) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(inviteUrl, {
      width: 240,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#071b15', light: '#fffaf0' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [open, squadSession, inviteUrl]);

  if (!open) return null;

  const strength = getPasswordStrength(password);
  const storageKB = estimateLocalStorageKB();

  const copyText = (text: string, what: 'link' | 'name', label: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedWhat(what);
    setTimeout(() => setCopiedWhat(null), 1600);
    onToast(label, 'ok');
  };

  const applyScannedInvite = (raw: string) => {
    const parsed = parseSquadInviteInput(raw);
    if (!parsed) {
      onToast('رمز QR أو الرابط غير صالح لتطبيق شِلّة بلس', 'err');
      return false;
    }
    setTab('login');
    setSquadName(parsed.n);
    if (parsed.p) {
      setPassword(parsed.p);
      setSessionPasswordMemo(parsed.p);
      onToast(`تم مسح دعوة «${parsed.n}» مع مفتاح الدخول!`, 'ok');
    } else {
      setPassword('');
      onToast(`تم جلب اسم الشلة «${parsed.n}» — أدخل كلمة السر للدخول`, 'info');
    }
    setErrorMsg('');
    return true;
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
        if (hit?.data && applyScannedInvite(hit.data)) {
          stopCamera();
          return;
        }
      }
    }
    rafRef.current = requestAnimationFrame(scanLoop);
  };

  const startCameraScan = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      onToast('الكاميرا غير متاحة — اختر صورة QR بدلاً من ذلك', 'err');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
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
      onToast('تعذر فتح الكاميرا — امنح الإذن أو ارفع صورة QR', 'err');
      stopCamera();
    }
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
          onToast('ما لقينا رمز QR واضح بالصورة', 'err');
          return;
        }
        applyScannedInvite(hit.data);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setProviderNotice(false);

    const validated = validateSquadInputs(squadName, password);
    if (!validated.ok) {
      setErrorMsg(validated.error);
      return;
    }

    setBusyAuth(true);
    try {
      const memberName = (displayName.trim() || appState.sync.myName || 'عضو الشلة').slice(0, 40);
      if (tab === 'create') {
        const res = await createSquadAccountCloud({
          squadName: validated.cleanName,
          password,
          displayName: memberName,
          avatar,
          state: appState,
        });
        setSessionPasswordMemo(password);
        onSquadAuthenticated({
          session: res.session,
          archiveCount: res.archiveCount,
          updatedBy: res.updatedBy,
          rememberedPassword: password,
        });
        onClearInitialInvite();
        if (res.providerDisabled) {
          setProviderNotice(true);
          onToast('تم إنشاء حساب الشلة مشفّراً على جهازك! فعّل Email/Password لمزامنة الأجهزة.', 'info');
        } else {
          onToast(`أهلاً بشلة «${res.session.squadName}»! الحساب مشفّر ومتزامن لحظياً`, 'ok');
        }
        setPassword('');
      } else {
        const res = await signInSquadAccountCloud({
          squadName: validated.cleanName,
          password,
          displayName: memberName,
          avatar,
        });
        setSessionPasswordMemo(password);
        const nextState: ShillaAppState | undefined = res.livePayload
          ? {
              ...appState,
              activeTable: res.livePayload.activeTable === 'table2' ? 'table2' : 'table1',
              theme: res.livePayload.theme === 'light' ? 'light' : 'dark',
              palette: res.livePayload.palette || appState.palette,
              tables: {
                table1: res.livePayload.tables?.table1 || appState.tables.table1,
                table2: res.livePayload.tables?.table2 || appState.tables.table2,
              },
              challenges: Array.isArray(res.livePayload.challenges)
                ? res.livePayload.challenges
                : appState.challenges,
              champions:
                res.livePayload.champions && typeof res.livePayload.champions === 'object'
                  ? res.livePayload.champions
                  : appState.champions,
              draw: res.livePayload.draw && typeof res.livePayload.draw === 'object' ? res.livePayload.draw : appState.draw,
              archive: res.archiveRecords.length > 0 ? res.archiveRecords : appState.archive,
              debts: res.debtRecords.length > 0 ? res.debtRecords : appState.debts,
              sync: {
                ...appState.sync,
                squadName: res.session.squadName,
                myName: memberName,
              },
            }
          : undefined;
        onSquadAuthenticated({
          session: { ...res.session, role: pendingRole },
          nextState,
          archiveRecords: res.archiveRecords,
          debtRecords: res.debtRecords,
          archiveCount: res.archiveCount,
          updatedBy: res.updatedBy,
          rememberedPassword: password,
        });
        onClearInitialInvite();
        setPassword('');
        setPendingRole('editor');
        onToast(
          pendingRole === 'viewer'
            ? `دخلت لشلة «${res.session.squadName}» بوضع المشاهد فقط`
            : `تم الدخول إلى شلة «${res.session.squadName}» بنجاح!`,
          'ok',
        );
      }
    } catch (err) {
      if (err instanceof SquadAuthError) {
        if (err.code === 'provider_disabled') {
          setProviderNotice(true);
        }
        setErrorMsg(err.message);
      } else if (isQuotaExceededMessage(err)) {
        setErrorMsg('تم تجاوز الحصة المجانية اليومية مؤقتاً — تتجدد غداً.');
      } else {
        setErrorMsg('تعذر إتمام العملية — تحقق من الاتصال وحاول مرة أخرى.');
      }
    } finally {
      setBusyAuth(false);
    }
  };

  const handleActivateCloudForLocal = async () => {
    if (!squadSession) return;
    const pw = retryCloudPass || sessionPasswordMemo;
    if (pw.length < 6) {
      onToast('أدخل كلمة سر الشلة (6 أحرف+) للربط بالسحابة', 'err');
      return;
    }
    setBusyAuth(true);
    try {
      let res;
      try {
        res = await createSquadAccountCloud({
          squadName: squadSession.squadName,
          password: pw,
          displayName: squadSession.displayName,
          avatar: squadSession.avatar,
          state: appState,
        });
      } catch (e) {
        if (e instanceof SquadAuthError && e.code === 'already_exists') {
          res = await signInSquadAccountCloud({
            squadName: squadSession.squadName,
            password: pw,
            displayName: squadSession.displayName,
            avatar: squadSession.avatar,
          });
        } else {
          throw e;
        }
      }
      if (res.providerDisabled) {
        onToast('لسا خيار Email/Password غير مفعّل بلوحة Firebase — فعّله وجرّب مرة ثانية', 'info');
      } else {
        setSessionPasswordMemo(pw);
        setRetryCloudPass('');
        setProviderNotice(false);
        onSquadAuthenticated({
          session: res.session,
          archiveRecords: res.archiveRecords,
          debtRecords: res.debtRecords,
          archiveCount: res.archiveCount,
          updatedBy: res.updatedBy,
        });
        onToast('مبروك! تفعلت المزامنة السحابية المشفرة الآن', 'ok');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر التفعيل الآن', 'err');
    } finally {
      setBusyAuth(false);
    }
  };

  const handleManualPush = async () => {
    if (!squadSession || squadSession.mode !== 'cloud') {
      onToast('الحساب محفوظ محلياً — فعّل السحابة لمزامنة باقي الأجهزة', 'info');
      return;
    }
    setBusyPush(true);
    try {
      const nextRev = squadSession.rev + 1;
      await pushEncryptedSquadLiveState(squadSession, appState, nextRev, Math.max(cloudArchiveCount, appState.archive.length));
      await Promise.all([
        syncArchiveBatchToCloud(squadSession, appState.archive).catch(() => 0),
        syncDebtsBatchToCloud(squadSession, appState.debts).catch(() => 0),
      ]);
      onToast('تم حفظ وتشفير الطاولة وكل الأرشيف بالسحابة!', 'ok');
    } catch (err) {
      onToast(
        isQuotaExceededMessage(err) ? 'امتلأت الحصة اليومية — تتجدد غداً' : 'تعذر الحفظ الآن',
        'err',
      );
    } finally {
      setBusyPush(false);
    }
  };

  const handleManualPull = async () => {
    if (!squadSession || squadSession.mode !== 'cloud') return;
    setBusyPull(true);
    try {
      const page = await loadArchivePageCloud(squadSession, 50);
      setArchiveCursor(page.lastDoc);
      setArchiveHasMore(page.hasMore);
      if (page.records.length > 0) {
        onMergeArchivePage(page.records);
      }
      onToast(`تم تحديث ${page.records.length} مباراة مشفرة من السحابة`, 'ok');
    } catch (err) {
      onToast(
        isQuotaExceededMessage(err) ? 'امتلأت الحصة اليومية — تتجدد غداً' : 'تعذر التحديث الآن',
        'err',
      );
    } finally {
      setBusyPull(false);
    }
  };

  const handleLoadMoreArchive = async () => {
    if (!squadSession || squadSession.mode !== 'cloud') return;
    setBusyArchive(true);
    try {
      const page = await loadArchivePageCloud(squadSession, 30, archiveCursor);
      setArchiveCursor(page.lastDoc);
      setArchiveHasMore(page.hasMore);
      if (page.records.length > 0) {
        onMergeArchivePage(page.records);
        onToast(`تم تحميل ${page.records.length} مباراة إضافية`, 'ok');
      } else {
        onToast('وصلت لكل المباريات المحفوظة بالسحابة', 'info');
      }
    } catch (err) {
      onToast(
        isQuotaExceededMessage(err) ? 'امتلأت الحصة اليومية — تتجدد غداً' : 'تعذر تحميل الأرشيف',
        'err',
      );
    } finally {
      setBusyArchive(false);
    }
  };

  const handleNativeShare = async () => {
    if (!squadSession || !inviteUrl) return;
    const text = effectiveQrPassword
      ? `انضم مباشرة إلى حساب شلة «${squadSession.squadName}» على شِلّة بلس (مشفّر):`
      : `انضم إلى حساب شلة «${squadSession.squadName}» على شِلّة بلس (يطلب كلمة السر عند الدخول):`;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: `شلة ${squadSession.squadName}`, text, url: inviteUrl });
        return;
      } catch {
        // Fallback to copy
      }
    }
    copyText(`${text}\n${inviteUrl}`, 'link', 'تم نسخ رابط دعوة الشلة');
  };

  const handleDownloadQrImage = () => {
    if (!qrDataUrl || !squadSession) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `shilla-${squadSession.badgeCode}.png`;
    a.click();
    onToast('تم حفظ صورة QR على جهازك', 'ok');
  };

  const handleExportBackup = () => {
    const acc = createUserAccount({
      name: squadSession?.squadName || displayName || 'شلة السهرة',
      avatar: squadSession?.avatar || avatar,
      syncCode: squadSession?.badgeCode,
    });
    const bundle = buildAccountBundle(acc, appState);
    downloadTextFile(`shilla-backup-${acc.syncCode}.json`, JSON.stringify(bundle, null, 2), 'application/json');
    onToast('تم حفظ ملف النسخة الاحتياطية', 'ok');
  };

  const handleImportBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseAccountBundle(JSON.parse(String(reader.result)));
        if (!parsed) throw new Error('invalid');
        const acc: UserAccount = {
          id: parsed.account.id || `acc_${Date.now()}`,
          name: parsed.account.name,
          handle: parsed.account.handle,
          avatar: parsed.account.avatar,
          syncCode: normalizeSyncCode(parsed.account.syncCode),
          syncPass: '',
          createdAt: parsed.account.createdAt || Date.now(),
          lastSyncedAt: Date.now(),
        };
        onImportBackup(acc, parsed.state);
        onToast(`تم استيراد بيانات «${acc.name}» بنجاح`, 'ok');
      } catch {
        onToast('ملف النسخة الاحتياطية غير صالح', 'err');
      }
    };
    reader.readAsText(file);
  };

  const syncStatusLabel =
    squadSession?.mode === 'local'
      ? 'محفوظ ومشفّر على جهازك (جاهز للسحابة)'
      : autoSyncState === 'saving'
        ? 'جاري المزامنة المشفّرة...'
        : autoSyncState === 'error'
          ? 'تعذر الاتصال — محفوظ محلياً'
          : lastAutoSyncAt
            ? `متزامن لحظياً · ${new Date(lastAutoSyncAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}`
            : 'متزامن ومشفّر 256-bit';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/72 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="حساب الشلة المشفّر"
    >
      <div className="w-full sm:max-w-md rounded-t-[2rem] sm:rounded-[2rem] glass-bar border border-[#e8b84b]/28 p-5 space-y-4 max-h-[92vh] overflow-y-auto animate-enter shadow-[0_24px_70px_rgba(0,0,0,0.55)]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative">
              <AccountAvatarGlyph avatar={squadSession?.avatar || avatar} size="sm" />
              {squadSession && (
                <span
                  className={`absolute -bottom-0.5 -left-0.5 w-3.5 h-3.5 rounded-full border-2 border-[#0b1915] flex items-center justify-center ${
                    squadSession.mode === 'cloud' ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                >
                  <Lock className="w-2 h-2 text-[#061812]" />
                </span>
              )}
            </div>
            <div className="min-w-0 text-right">
              <h2 className="font-display font-bold text-base truncate">
                {squadSession ? 'إدارة حساب الشلة' : 'حساب الشلة الخاص'}
              </h2>
              <p className="text-[11px] text-[var(--ink-muted)] truncate flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-[var(--accent-emerald)] shrink-0" />
                <span>{squadSession ? syncStatusLabel : 'مشفّر بالكامل · حفظ غير محدود · مزامنة فورية'}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex items-center justify-center cursor-pointer active:scale-90 transition"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ================= SIGNED IN ================= */}
        {squadSession ? (
          <div className="space-y-3.5">
            {/* Velvet Status Card */}
            <div className="relative overflow-hidden rounded-3xl border border-[#e8b84b]/35 bg-gradient-to-l from-[#0f2f25]/95 via-[#0a1815]/95 to-[#310d1b]/95 p-4 space-y-3.5 text-white">
              <div className="pointer-events-none absolute -top-10 -left-10 w-32 h-32 rounded-full bg-[#e8b84b]/12 blur-2xl" />
              <div className="flex items-start justify-between gap-2.5">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-display font-extrabold text-lg leading-tight truncate">
                      {squadSession.squadName}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#e8b84b]/18 border border-[#e8b84b]/35 text-[#f7d97b] num">
                      {squadSession.badgeCode}
                    </span>
                  </div>
                  <div className="text-[11px] text-emerald-200/90 flex items-center gap-1.5">
                    <Cloud className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{syncStatusLabel}</span>
                  </div>
                  <div className="text-[10px] text-slate-300/80 flex items-center gap-2 flex-wrap">
                    <span>عضو: {squadSession.displayName}</span>
                    {lastUpdatedBy && <span>· آخر تعديل: {lastUpdatedBy}</span>}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await signOutSquadCloud().catch(() => {});
                    setSessionPasswordMemo('');
                    setQrUnlockPass('');
                    setIncludePassInQr(false);
                    onSquadSignOut();
                    onToast('تم قفل وتسجيل الخروج من حساب الشلة', 'info');
                  }}
                  className="h-8.5 px-2.5 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 text-[11px] font-bold text-rose-200 flex items-center gap-1 cursor-pointer shrink-0 active:scale-95 transition"
                >
                  <LogOut className="w-3 h-3" />
                  <span>قفل</span>
                </button>
              </div>

              {/* Member display name inline quick edit */}
              <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                <input
                  value={squadSession.displayName}
                  onChange={(e) => onUpdateAccountProfile(e.target.value, squadSession.avatar)}
                  placeholder="اسمك على هذا الجهاز"
                  className="min-w-0 flex-1 h-8 px-2.5 rounded-xl bg-black/25 border border-white/12 text-xs text-white placeholder:text-slate-400"
                />
                <span className="text-[11px] font-bold text-amber-200/90 shrink-0 whitespace-nowrap">
                  <span dir="ltr" className="num inline-block">{Math.max(cloudArchiveCount, appState.archive.length)}</span>{' '}
                  مباراة
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busyPush}
                  onClick={handleManualPush}
                  className="h-9.5 rounded-xl bg-white/10 hover:bg-white/16 border border-[#e8b84b]/30 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 active:scale-95 transition"
                >
                  <CloudUpload className="w-3.5 h-3.5 text-amber-300" />
                  <span>{busyPush ? 'جاري الحفظ...' : 'حفظ ومزامنة'}</span>
                </button>
                <button
                  type="button"
                  disabled={busyPull || squadSession.mode !== 'cloud'}
                  onClick={handleManualPull}
                  className="h-9.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-100 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 active:scale-95 transition"
                >
                  <CloudDownload className="w-3.5 h-3.5" />
                  <span>{busyPull ? 'جاري التحديث...' : 'تحديث الآن'}</span>
                </button>
              </div>
            </div>

            {/* One-time Firebase Console activation card (only if provider disabled) */}
            {(squadSession.providerDisabled || providerNotice) && (
              <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-3.5 space-y-2.5 text-xs">
                <div className="font-bold text-amber-200 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>خطوة واحدة لتشغيل المزامنة بين كل الجوالات</span>
                </div>
                <p className="text-[11px] text-[var(--ink-secondary)] leading-relaxed">
                  حسابك شغّال ومشفّر محلياً الآن وما بيروح شي! لمزامنة فورية بين أجهزة الشلة، فعّل خيار{' '}
                  <strong className="text-[var(--ink-primary)]" dir="ltr">Email/Password</strong> مرة وحدة فقط من Firebase:
                </p>
                <a
                  href={firebaseAuthProvidersUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="h-9 w-full rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/45 text-amber-200 font-bold text-[11px] flex items-center justify-center gap-1.5 transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>فتح صفحة التفعيل في Firebase</span>
                </a>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={retryCloudPass}
                    onChange={(e) => setRetryCloudPass(e.target.value)}
                    placeholder="كلمة سر الشلة للربط..."
                    className="min-w-0 flex-1 h-9 px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs"
                  />
                  <button
                    type="button"
                    disabled={busyAuth}
                    onClick={handleActivateCloudForLocal}
                    className="h-9 px-3.5 rounded-xl btn-gold-3d text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${busyAuth ? 'animate-spin' : ''}`} />
                    <span>تفعيل</span>
                  </button>
                </div>
              </div>
            )}

            {/* Animated QR Share Vault Card */}
            <div className="lounge-subtle rounded-3xl p-4 space-y-3 border border-[#e8b84b]/25">
              <button
                type="button"
                onClick={() => setQrVisible((v) => !v)}
                className="w-full flex items-center justify-between gap-2 cursor-pointer"
              >
                <div className="flex items-center gap-2 text-xs font-bold">
                  <QrCode className="w-4 h-4 text-[var(--accent-gold)]" />
                  <span>مشاركة الشلة بـ QR مشفّر</span>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[var(--ink-muted)] transition-transform ${qrVisible ? 'rotate-180' : ''}`}
                />
              </button>

              {qrVisible && (
                <div className="space-y-3 animate-enter">
                  {/* Role Mode Switcher: Editor vs Read-Only Viewer */}
                  <div className="space-y-2">
                    <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-2.5 flex items-center justify-between gap-2.5 text-right">
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-bold flex items-center gap-1.5">
                          <Eye className="w-3.5 h-3.5 text-[var(--accent-emerald)] shrink-0" />
                          <span>وضع هذا الجهاز: {squadSession.role === 'viewer' ? 'مشاهد فقط (مقفل)' : 'مسجّل نتائج'}</span>
                        </div>
                        <div className="text-[10px] text-[var(--ink-muted)] mt-0.5 leading-snug">
                          {squadSession.role === 'viewer'
                            ? 'يمنع تعديل النتائج بالغلط — يتحدّث مباشرة فقط'
                            : 'مسموح تسجيل وتعديل النتائج وإدارة البطولة'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onToggleRole(squadSession.role === 'viewer' ? 'editor' : 'viewer')
                        }
                        className={`h-8 px-3 rounded-lg text-[11px] font-bold border cursor-pointer shrink-0 transition ${
                          squadSession.role === 'viewer'
                            ? 'bg-emerald-500/18 border-emerald-400/40 text-emerald-300'
                            : 'bg-amber-500/18 border-amber-400/40 text-amber-200'
                        }`}
                      >
                        {squadSession.role === 'viewer' ? 'فتح التعديل' : 'قفل كمشاهد'}
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                      <button
                        type="button"
                        onClick={() => setQrRole('viewer')}
                        className={`h-8 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                          qrRole === 'viewer'
                            ? 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] border border-[var(--accent-emerald)]/35'
                            : 'text-[var(--ink-muted)]'
                        }`}
                      >
                        QR مشاهد فقط
                      </button>
                      <button
                        type="button"
                        onClick={() => setQrRole('editor')}
                        className={`h-8 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                          qrRole === 'editor'
                            ? 'bg-[var(--accent-gold-soft)] text-[var(--accent-gold)] border border-[var(--accent-gold)]/35'
                            : 'text-[var(--ink-muted)]'
                        }`}
                      >
                        QR مسجّل نتائج
                      </button>
                    </div>
                  </div>

                  {/* Toggle Instant Access vs Name Only */}
                  <label className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-2.5 flex items-center justify-between gap-2.5 cursor-pointer text-right">
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-bold flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5 text-[var(--accent-gold)] shrink-0" />
                        <span>انضمام فوري (بدون كلمة سر)</span>
                      </div>
                      <div className="text-[10px] text-[var(--ink-muted)] mt-0.5 leading-snug">
                        {includePassInQr
                          ? 'مضمّن داخل رابط سري لا يُرسل للسيرفر — شاركه مع الشلة فقط'
                          : 'الآمن: يعرض اسم الشلة فقط ويطلب كلمة السر'}
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={includePassInQr}
                      onChange={(e) => setIncludePassInQr(e.target.checked)}
                      className="w-4.5 h-4.5 accent-amber-500 shrink-0"
                    />
                  </label>

                  {includePassInQr && !sessionPasswordMemo && (
                    <input
                      type="password"
                      value={qrUnlockPass}
                      onChange={(e) => setQrUnlockPass(e.target.value)}
                      placeholder="أدخل كلمة السر لمرة واحدة لتوليد QR الفوري..."
                      className="w-full h-9 px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--accent-gold)]/40 text-xs"
                    />
                  )}

                  <div className="flex flex-col items-center gap-2.5 py-2">
                    <div className="relative p-3 rounded-3xl bg-[#fffaf0] shadow-[0_14px_38px_-12px_rgba(232,184,75,0.45)] border-2 border-[#e8b84b]/60 animate-chip-pop">
                      {qrDataUrl ? (
                        <img
                          src={qrDataUrl}
                          alt={`QR ${squadSession.squadName}`}
                          className="w-44 h-44 block rounded-xl"
                        />
                      ) : (
                        <div className="w-44 h-44 flex items-center justify-center text-xs text-slate-500">
                          جاري التجهيز...
                        </div>
                      )}
                      <span className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-[#09231b] border border-[#e8b84b]/60 text-[10px] font-bold text-[#f7d97b] whitespace-nowrap shadow">
                        {qrRole === 'viewer' ? 'مشاهد فقط' : 'مسجّل نتائج'} · {effectiveQrPassword ? 'فوري' : 'بكلمة سر'}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => copyText(inviteUrl, 'link', 'تم نسخ رابط دعوة الشلة')}
                      className="h-9.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer active:scale-95 transition"
                    >
                      {copiedWhat === 'link' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Link2 className="w-3.5 h-3.5 text-[var(--accent-emerald)]" />
                      )}
                      <span>الرابط</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadQrImage}
                      className="h-9.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer active:scale-95 transition"
                    >
                      <Download className="w-3.5 h-3.5 text-[var(--accent-gold)]" />
                      <span>حفظ QR</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleNativeShare}
                      className="h-9.5 rounded-xl btn-gold-3d text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer active:scale-95 transition"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>مشاركة</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Unlimited Paginated Cloud Archive Trigger */}
            {squadSession.mode === 'cloud' && (
              <div className="lounge-subtle rounded-2xl p-3 flex items-center justify-between gap-2.5 text-right">
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-[var(--accent-emerald)] shrink-0" />
                    <span>سجل غير محدود بالسحابة</span>
                  </div>
                  <div className="text-[10px] text-[var(--ink-muted)] mt-0.5 leading-snug">
                    محمّل على جهازك: <span dir="ltr" className="num inline-block font-bold">{appState.archive.length}</span> · يُجلب على دفعات لتوفير الاستهلاك
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyArchive || !archiveHasMore}
                  onClick={handleLoadMoreArchive}
                  className="h-8.5 px-3 rounded-xl bg-[var(--accent-emerald-soft)] border border-[var(--accent-emerald)]/35 text-[var(--accent-emerald)] text-[11px] font-bold cursor-pointer disabled:opacity-45 shrink-0"
                >
                  {busyArchive ? '...' : archiveHasMore ? 'تحميل المزيد' : 'مكتمل'}
                </button>
              </div>
            )}
          </div>
        ) : (
          /* ================= SIGNED OUT — CREATE / LOGIN ================= */
          <div className="space-y-3.5">
            {/* Animated Segmented Control */}
            <div className="relative grid grid-cols-2 p-1 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => {
                  setTab('create');
                  setErrorMsg('');
                }}
                className={`h-10 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  tab === 'create'
                    ? 'bg-gradient-to-l from-[#10382c] to-[#411022] border border-[#e8b84b]/45 text-[#f7d97b] shadow-md'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>إنشاء حساب شلة</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setErrorMsg('');
                }}
                className={`h-10 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  tab === 'login'
                    ? 'bg-gradient-to-l from-[#10382c] to-[#411022] border border-[#e8b84b]/45 text-[#f7d97b] shadow-md'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>دخول شلة موجودة</span>
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmitAuth} className="space-y-3 animate-enter">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-[var(--ink-secondary)] block">اسم الشلة</label>
                <input
                  value={squadName}
                  onChange={(e) => setSquadName(e.target.value)}
                  placeholder="مثال: شلة الخميس أو قهوة الشباب"
                  maxLength={40}
                  className="w-full h-11 px-3.5 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] focus:border-[#e8b84b]/60 outline-none text-sm font-semibold"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-[var(--ink-secondary)] flex items-center gap-1">
                    <Lock className="w-3 h-3 text-[var(--accent-gold)]" />
                    <span>كلمة سر الشلة</span>
                  </label>
                  {tab === 'create' && strength.score > 0 && (
                    <span className="text-[10px] font-bold text-[var(--ink-muted)]">{strength.label}</span>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={tab === 'create' ? '6 أحرف أو أرقام على الأقل...' : 'أدخل كلمة سر الشلة...'}
                    maxLength={128}
                    className="w-full h-11 pl-10 pr-3.5 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] focus:border-[#e8b84b]/60 outline-none text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((s) => !s)}
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                    aria-label={showPass ? 'إخفاء كلمة السر' : 'إظهار كلمة السر'}
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {tab === 'create' && strength.score > 0 && (
                  <div className="grid grid-cols-3 gap-1 pt-0.5">
                    {[1, 2, 3].map((lvl) => (
                      <span
                        key={lvl}
                        className={`h-1 rounded-full transition-colors ${
                          strength.score >= lvl ? strength.color : 'bg-white/10'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-[var(--ink-secondary)] block">
                  اسمك الظاهر على هذا الجهاز
                </label>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="مثال: كريم (اختياري)"
                  maxLength={32}
                  className="w-full h-10 px-3.5 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] focus:border-[#e8b84b]/50 outline-none text-sm"
                />
              </div>

              {/* Avatar picker */}
              <div className="grid grid-cols-6 gap-1.5">
                {AVATAR_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAvatar(opt.id)}
                    aria-label={opt.label}
                    className={`flex items-center justify-center p-1.5 rounded-xl border transition cursor-pointer active:scale-90 ${
                      avatar === opt.id
                        ? 'border-[#e8b84b] bg-[var(--accent-gold-soft)] scale-105'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <AccountAvatarGlyph avatar={opt.id} size="xs" />
                  </button>
                ))}
              </div>

              {errorMsg && (
                <div className="rounded-xl p-2.5 text-[11px] font-semibold bg-[var(--accent-rose-soft)] border border-[var(--accent-rose)]/35 text-[var(--accent-rose)] space-y-2">
                  <div>{errorMsg}</div>
                  {providerNotice && (
                    <a
                      href={firebaseAuthProvidersUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 underline font-bold text-amber-300"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>فتح صفحة تفعيل Email/Password في Firebase</span>
                    </a>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={busyAuth || !authReady}
                className="w-full h-12 rounded-2xl btn-gold-3d text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 active:scale-[0.98] transition"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {busyAuth
                    ? 'جاري التشفير والتجهيز...'
                    : tab === 'create'
                      ? 'إنشاء حساب الشلة المشفّر'
                      : 'دخول ومزامنة الشلة'}
                </span>
              </button>
            </form>

            {/* Quick QR Join Section */}
            <div className="lounge-subtle rounded-2xl p-3 space-y-2.5 border border-[var(--border-hairline)]">
              <div className="text-[11px] font-bold flex items-center gap-1.5 text-[var(--ink-secondary)]">
                <QrCode className="w-3.5 h-3.5 text-[var(--accent-gold)]" />
                <span>عندك QR أو رابط دعوة من صاحبك؟</span>
              </div>

              {scanning ? (
                <div className="relative rounded-2xl overflow-hidden bg-black aspect-video">
                  <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
                  <canvas ref={canvasRef} className="hidden" />
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="absolute top-2.5 left-2.5 h-8 px-2.5 rounded-xl bg-black/75 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>إيقاف</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={startCameraScan}
                    className="h-10 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition"
                  >
                    <Camera className="w-4 h-4 text-[var(--accent-gold)]" />
                    <span>مسح بالكاميرا</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => qrFileRef.current?.click()}
                    className="h-10 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition"
                  >
                    <ImageIcon className="w-4 h-4 text-[var(--accent-emerald)]" />
                    <span>صورة QR</span>
                  </button>
                  <input
                    ref={qrFileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleScanImageFile(f);
                      e.target.value = '';
                    }}
                  />
                </div>
              )}

              <div className="flex gap-1.5">
                <input
                  value={inviteInput}
                  onChange={(e) => setInviteInput(e.target.value)}
                  placeholder="أو الصق رابط الدعوة..."
                  dir="ltr"
                  className="min-w-0 flex-1 h-9 px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (applyScannedInvite(inviteInput)) setInviteInput('');
                  }}
                  className="h-9 px-3.5 rounded-xl bg-[var(--accent-emerald-soft)] border border-[var(--accent-emerald)]/35 text-[var(--accent-emerald)] text-[11px] font-bold cursor-pointer shrink-0"
                >
                  تطبيق
                </button>
              </div>
            </div>

            {/* Security guarantee line */}
            <div className="flex items-start gap-2 text-[10px] text-[var(--ink-muted)] px-1 leading-relaxed">
              <Lock className="w-3.5 h-3.5 text-[var(--accent-emerald)] shrink-0 mt-0.5" />
              <span>
                كل النتائج والأرشيف تُشفّر على جهازك بتقنية <strong>AES-GCM 256-bit</strong> قبل الرفع — كلمة سرك ما بتنحفظ ولا بتنرسل للسيرفر، وعدد المباريات غير محدود.
              </span>
            </div>
          </div>
        )}

        {/* Collapsible Local Backup Tools */}
        <div className="border-t border-[var(--border-hairline)] pt-2.5">
          <button
            type="button"
            onClick={() => setShowMore((s) => !s)}
            className="w-full flex items-center justify-between text-[11px] font-bold text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer py-1"
          >
            <span>نسخة احتياطية محلية (JSON) · {storageKB} KB</span>
            <ChevronDown className={`w-4 h-4 transition-transform ${showMore ? 'rotate-180' : ''}`} />
          </button>

          {showMore && (
            <div className="pt-2.5 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="h-9 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[var(--accent-gold)]" />
                  <span>تصدير نسخة</span>
                </button>
                <button
                  type="button"
                  onClick={() => backupFileRef.current?.click()}
                  className="h-9 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-[var(--accent-emerald)]" />
                  <span>استيراد نسخة</span>
                </button>
                <input
                  ref={backupFileRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleImportBackup(f);
                    e.target.value = '';
                  }}
                />
              </div>
              <p className="text-[10px] text-[var(--ink-muted)] leading-relaxed">
                مشروع Firebase المنفصل (<span dir="ltr" className="num">{firebaseProjectId}</span>) — الأغاني تبقى على جهازك لحماية الحصة المجانية وسرعة المزامنة.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
