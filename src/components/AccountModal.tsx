import React, { useEffect, useState, useRef } from 'react';
import QRCode from 'qrcode';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  Check,
  ChevronDown,
  Cloud,
  CloudDownload,
  CloudUpload,
  Copy,
  Download,
  Link2,
  LogOut,
  Share2,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { AccountAvatarId, ShillaAppState, UserAccount } from '../types/shilla';
import {
  buildAccountBundle,
  createUserAccount,
  estimateLocalStorageKB,
  normalizeSyncCode,
  parseAccountBundle,
} from '../utils/accounts';
import { downloadTextFile } from '../utils/storage';
import {
  createSharedSquadRoom,
  firebaseProjectId,
  isQuotaExceededMessage,
  joinSharedSquadRoom,
  leaveSharedSquadRoom,
  loadCloudAccount,
  saveCloudAccount,
  signInWithGoogleCloud,
  signOutGoogleCloud,
} from '../lib/firebase';
import { normalizeSquadShareCode } from '../lib/firebaseSanitize';
import { AVATAR_OPTIONS, AccountAvatarGlyph } from './LuxuryIcons';

export interface SharedSquadMeta {
  code: string;
  squadName: string;
  memberCount: number;
  updatedBy: string;
  updatedAtMs: number;
}

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  accounts: UserAccount[];
  activeAccount: UserAccount | null;
  appState: ShillaAppState;
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  autoSyncState: 'idle' | 'saving' | 'synced' | 'error';
  lastAutoSyncAt: number | null;
  sharedSquad: SharedSquadMeta | null;
  initialJoinCode?: string;
  onSharedSquadChange: (meta: SharedSquadMeta | null, importedState?: ShillaAppState) => void;
  onClearInitialJoinCode: () => void;
  onCreateOrActivate: (account: UserAccount, importedState?: ShillaAppState) => void;
  onSwitchAccount: (accountId: string) => void;
  onUpdateAccount: (account: UserAccount) => void;
  onSignOut: () => void;
  onDeleteAccount: (accountId: string) => void;
  onToast: (msg: string, tone?: 'ok' | 'err' | 'info') => void;
}

export function AccountModal({
  open,
  onClose,
  accounts,
  activeAccount,
  appState,
  firebaseUser,
  authReady,
  autoSyncState,
  lastAutoSyncAt,
  sharedSquad,
  initialJoinCode = '',
  onSharedSquadChange,
  onClearInitialJoinCode,
  onCreateOrActivate,
  onSwitchAccount,
  onUpdateAccount,
  onSignOut,
  onDeleteAccount,
  onToast,
}: AccountModalProps) {
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState<AccountAvatarId>('crown');
  const [joinCode, setJoinCode] = useState('');
  const [qrUrl, setQrUrl] = useState('');
  const [showMore, setShowMore] = useState(false);

  const [busyGoogle, setBusyGoogle] = useState(false);
  const [busyPush, setBusyPush] = useState(false);
  const [busyPull, setBusyPull] = useState(false);
  const [busyShare, setBusyShare] = useState(false);
  const [busyJoin, setBusyJoin] = useState(false);
  const [copiedWhat, setCopiedWhat] = useState<'code' | 'link' | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open && initialJoinCode) {
      setJoinCode(normalizeSquadShareCode(initialJoinCode));
    }
  }, [open, initialJoinCode]);

  useEffect(() => {
    let cancelled = false;
    if (!open || !sharedSquad?.code) {
      setQrUrl('');
      return;
    }
    const shareUrl = `${window.location.origin}/?join=${encodeURIComponent(sharedSquad.code)}`;
    QRCode.toDataURL(shareUrl, {
      width: 220,
      margin: 1,
      color: { dark: '#081b15', light: '#fff9ec' },
    })
      .then((url) => {
        if (!cancelled) setQrUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, sharedSquad?.code]);

  if (!open) return null;

  const storageKB = estimateLocalStorageKB();
  const displayName = activeAccount?.name || firebaseUser?.displayName || 'لاعب شِلّة';

  const copyText = (text: string, what: 'code' | 'link', label: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedWhat(what);
    setTimeout(() => setCopiedWhat(null), 1600);
    onToast(label, 'ok');
  };

  const handleGoogleSignIn = async () => {
    setBusyGoogle(true);
    try {
      const user = await signInWithGoogleCloud();
      const loaded = await loadCloudAccount(user, appState);
      if (initialJoinCode) {
        const joined = await joinSharedSquadRoom(user, initialJoinCode, loaded.state || appState);
        if (joined) {
          const fbAcc: UserAccount = {
            ...(loaded.profile
              ? {
                  id: `fb_${user.uid}`,
                  name: loaded.profile.displayName,
                  handle: loaded.profile.handle || (user.email ? user.email.split('@')[0] : 'google'),
                  avatar: loaded.profile.avatar,
                  syncCode: loaded.profile.syncCode,
                  syncPass: '',
                  createdAt: Date.now(),
                  lastSyncedAt: loaded.profile.updatedAtMs,
                }
              : {
                  ...createUserAccount({
                    name: activeAccount?.name || user.displayName || 'لاعب شِلّة',
                    handle: user.email ? user.email.split('@')[0] : '',
                    avatar: activeAccount?.avatar || avatar,
                    syncPass: '',
                  }),
                  id: `fb_${user.uid}`,
                }),
          };
          onCreateOrActivate(fbAcc, joined.state);
          onSharedSquadChange(
            {
              code: joined.code,
              squadName: joined.squadName,
              memberCount: joined.memberCount,
              updatedBy: joined.updatedBy,
              updatedAtMs: joined.updatedAtMs,
            },
            joined.state,
          );
          onClearInitialJoinCode();
          setJoinCode('');
          onToast(`أهلاً بك! انضمّيت تلقائياً لشلة «${joined.squadName}»`, 'ok');
          return;
        }
      }
      if (loaded.profile) {
        const merged: UserAccount = {
          id: `fb_${user.uid}`,
          name: loaded.profile.displayName,
          handle: loaded.profile.handle || (user.email ? user.email.split('@')[0] : 'google'),
          avatar: loaded.profile.avatar,
          syncCode: loaded.profile.syncCode,
          syncPass: '',
          createdAt: Date.now(),
          lastSyncedAt: loaded.profile.updatedAtMs,
        };
        onCreateOrActivate(merged, loaded.state || undefined);
        onToast(`أهلاً ${merged.name}! المزامنة التلقائية شغّالة الآن`, 'ok');
      } else {
        const newAcc = createUserAccount({
          name: activeAccount?.name || user.displayName || 'لاعب شِلّة',
          handle: user.email ? user.email.split('@')[0] : '',
          avatar: activeAccount?.avatar || avatar,
          syncPass: '',
        });
        const fbAcc: UserAccount = { ...newAcc, id: `fb_${user.uid}` };
        const res = await saveCloudAccount(user, fbAcc, appState);
        onCreateOrActivate({ ...fbAcc, lastSyncedAt: res.syncedAt });
        onToast('تم إنشاء حسابك وربطه بالسحابة — أي تغيير بيتزامن تلقائياً!', 'ok');
      }
    } catch (err) {
      if (isQuotaExceededMessage(err)) {
        onToast('تم تجاوز الحصة المجانية اليومية لـ Firebase — تتجدد غداً', 'err');
      } else {
        onToast('تعذر تسجيل الدخول بحساب Google', 'err');
      }
    } finally {
      setBusyGoogle(false);
    }
  };

  const handleQuickLocalCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (clean.length < 2) {
      onToast('اكتب اسمك (حرفين على الأقل)', 'err');
      return;
    }
    const acc = createUserAccount({ name: clean, handle: '', avatar, syncPass: '' });
    onCreateOrActivate(acc);
    setName('');
    onToast(`أهلاً ${acc.name}! صار عندك حساب محفوظ على جهازك`, 'ok');
  };

  const handleManualPush = async () => {
    if (!firebaseUser) return;
    setBusyPush(true);
    try {
      const targetAcc: UserAccount =
        activeAccount ||
        createUserAccount({
          name: firebaseUser.displayName || 'لاعب شِلّة',
          handle: firebaseUser.email ? firebaseUser.email.split('@')[0] : '',
          avatar: 'crown',
          syncPass: '',
        });
      const res = await saveCloudAccount(firebaseUser, targetAcc, appState);
      if (activeAccount) {
        onUpdateAccount({ ...activeAccount, lastSyncedAt: res.syncedAt });
      } else {
        onCreateOrActivate({ ...targetAcc, id: `fb_${firebaseUser.uid}`, lastSyncedAt: res.syncedAt });
      }
      onToast('تم حفظ آخر نسخة بالسحابة بنجاح', 'ok');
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
    if (!firebaseUser) return;
    setBusyPull(true);
    try {
      const loaded = await loadCloudAccount(firebaseUser, appState);
      if (!loaded.profile) {
        onToast('لا توجد نسخة سحابية بعد', 'info');
        return;
      }
      const merged: UserAccount = {
        id: activeAccount?.id || `fb_${firebaseUser.uid}`,
        name: loaded.profile.displayName,
        handle: loaded.profile.handle,
        avatar: loaded.profile.avatar,
        syncCode: loaded.profile.syncCode,
        syncPass: '',
        createdAt: activeAccount?.createdAt || Date.now(),
        lastSyncedAt: loaded.profile.updatedAtMs,
      };
      onCreateOrActivate(merged, loaded.state || undefined);
      onToast('تم تحديث بياناتك من السحابة', 'ok');
    } catch (err) {
      onToast(
        isQuotaExceededMessage(err) ? 'امتلأت الحصة اليومية — تتجدد غداً' : 'تعذر التحديث الآن',
        'err',
      );
    } finally {
      setBusyPull(false);
    }
  };

  const handleCreateShare = async () => {
    if (!firebaseUser) {
      onToast('سجّل دخول بحساب Google أولاً لتفعيل المشاركة المباشرة', 'info');
      return;
    }
    setBusyShare(true);
    try {
      const res = await createSharedSquadRoom(
        firebaseUser,
        displayName,
        appState,
        sharedSquad?.code || activeAccount?.syncCode,
      );
      onSharedSquadChange({
        code: res.code,
        squadName: appState.sync.squadName || 'شلة السهرة',
        memberCount: res.memberCount,
        updatedBy: displayName,
        updatedAtMs: Date.now(),
      });
      onToast(`تم تجهيز كود المشاركة ${res.code}! شاركه مع الشلة`, 'ok');
    } catch (err) {
      onToast(
        isQuotaExceededMessage(err) ? 'امتلأت الحصة اليومية — تتجدد غداً' : 'تعذر إنشاء كود المشاركة',
        'err',
      );
    } finally {
      setBusyShare(false);
    }
  };

  const handleJoinSquad = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = normalizeSquadShareCode(joinCode);
    if (!cleaned) {
      onToast('أدخل كود الشلة أولاً', 'err');
      return;
    }
    if (!firebaseUser) {
      onToast('اضغط «متابعة بحساب Google» أولاً ثم انضم بالكود', 'info');
      return;
    }
    setBusyJoin(true);
    try {
      const joined = await joinSharedSquadRoom(firebaseUser, cleaned, appState);
      if (!joined) {
        onToast('ما لقينا شلة بهذا الكود — تأكد من الأحرف والأرقام', 'err');
        return;
      }
      onSharedSquadChange(
        {
          code: joined.code,
          squadName: joined.squadName,
          memberCount: joined.memberCount,
          updatedBy: joined.updatedBy,
          updatedAtMs: joined.updatedAtMs,
        },
        joined.state,
      );
      setJoinCode('');
      onClearInitialJoinCode();
      onToast(`انضمّيت لشلة «${joined.squadName}»! كل الأجهزة بتتزامن مباشرة الآن`, 'ok');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر الانضمام الآن';
      onToast(isQuotaExceededMessage(err) ? 'امتلأت الحصة اليومية — تتجدد غداً' : msg, 'err');
    } finally {
      setBusyJoin(false);
    }
  };

  const handleDisconnectShare = async () => {
    if (firebaseUser && sharedSquad?.code) {
      await leaveSharedSquadRoom(firebaseUser, sharedSquad.code).catch(() => {});
    }
    onSharedSquadChange(null);
    onToast('تم فصل هذا الجهاز عن الشلة المشتركة', 'info');
  };

  const handleNativeShare = async () => {
    if (!sharedSquad) return;
    const shareUrl = `${window.location.origin}/?join=${encodeURIComponent(sharedSquad.code)}`;
    const text = `انضم لجلسة «${sharedSquad.squadName}» على شِلّة بلس بالكود: ${sharedSquad.code}`;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'شِلّة بلس', text, url: shareUrl });
        return;
      } catch {
        // Fallback to copy
      }
    }
    copyText(`${text}\n${shareUrl}`, 'link', 'تم نسخ رابط ودعوة الشلة');
  };

  const handleExportFile = () => {
    const acc = activeAccount || createUserAccount({ name: displayName, handle: '', avatar, syncPass: '' });
    const bundle = buildAccountBundle(acc, appState);
    downloadTextFile(`shilla-account-${acc.syncCode}.json`, JSON.stringify(bundle, null, 2), 'application/json');
    onToast('تم حفظ ملف النسخة الاحتياطية', 'ok');
  };

  const handleImportFile = (file: File) => {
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
        onCreateOrActivate(acc, parsed.state);
        onToast(`تم استيراد حساب «${acc.name}» بنجاح`, 'ok');
      } catch {
        onToast('ملف الحساب غير صالح', 'err');
      }
    };
    reader.readAsText(file);
  };

  const syncStatusLabel =
    autoSyncState === 'saving'
      ? 'جاري المزامنة...'
      : autoSyncState === 'error'
        ? 'تعذرت المزامنة — محفوظ محلياً'
        : lastAutoSyncAt
          ? `متزامن تلقائياً · ${new Date(lastAutoSyncAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}`
          : 'المزامنة التلقائية مفعّلة';

  const shareLink = sharedSquad ? `${window.location.origin}/?join=${encodeURIComponent(sharedSquad.code)}` : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/68 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="حساب شِلّة بلس"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl glass-bar border border-[#e8b84b]/25 p-5 space-y-4 max-h-[90vh] overflow-y-auto animate-enter">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <AccountAvatarGlyph avatar={activeAccount?.avatar || avatar} size="sm" />
            <div className="min-w-0">
              <h2 className="font-display font-bold text-base truncate">
                {firebaseUser ? displayName : activeAccount ? activeAccount.name : 'حسابك في شِلّة بلس'}
              </h2>
              <p className="text-[11px] text-[var(--ink-muted)] truncate">
                {firebaseUser ? syncStatusLabel : 'دخول بضغطة واحدة ومزامنة تلقائية بين أجهزتك'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex items-center justify-center cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* SIGNED IN VIEW */}
        {firebaseUser ? (
          <div className="space-y-3.5">
            {/* Compact Profile & Auto-Sync Card */}
            <div className="rounded-2xl border border-[#e8b84b]/30 bg-gradient-to-l from-[#102922]/90 via-[#0b1714]/90 to-[#2b0f18]/90 p-3.5 space-y-3 text-white">
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <AccountAvatarGlyph avatar={activeAccount?.avatar || 'crown'} size="md" />
                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm truncate">{displayName}</div>
                    <div className="text-[11px] text-amber-200/85 truncate" dir="ltr">
                      {firebaseUser.email || ''}
                    </div>
                    <div className="text-[10px] text-emerald-300/90 mt-0.5 flex items-center gap-1">
                      <Cloud className="w-3 h-3 shrink-0" />
                      <span className="truncate">{syncStatusLabel}</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await signOutGoogleCloud().catch(() => {});
                    onSharedSquadChange(null);
                    onToast('تم تسجيل الخروج من Google', 'info');
                  }}
                  className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/18 border border-white/15 text-[11px] font-bold text-rose-200 flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <LogOut className="w-3 h-3" />
                  <span>خروج</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busyPush}
                  onClick={handleManualPush}
                  className="h-9 rounded-xl bg-white/10 hover:bg-white/16 border border-[#e8b84b]/30 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <CloudUpload className="w-3.5 h-3.5 text-amber-300" />
                  <span>{busyPush ? 'جاري الحفظ...' : 'حفظ الآن'}</span>
                </button>
                <button
                  type="button"
                  disabled={busyPull}
                  onClick={handleManualPull}
                  className="h-9 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-100 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <CloudDownload className="w-3.5 h-3.5" />
                  <span>{busyPull ? 'جاري التحديث...' : 'تحديث'}</span>
                </button>
              </div>
            </div>

            {/* Effortless Squad Sharing Card */}
            <div className="lounge-subtle rounded-2xl p-3.5 space-y-3 border border-[var(--border-hairline)]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <Users className="w-4 h-4 text-[var(--accent-gold)]" />
                  <span>مشاركة الحساب بين أجهزة الشلة</span>
                </div>
                {sharedSquad && (
                  <span className="text-[10px] font-bold text-[var(--accent-emerald)] num">
                    {sharedSquad.memberCount}/10 أجهزة
                  </span>
                )}
              </div>

              {sharedSquad ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    {qrUrl && (
                      <img
                        src={qrUrl}
                        alt={`QR ${sharedSquad.code}`}
                        className="w-20 h-20 rounded-xl border border-[#e8b84b]/40 bg-[#fff9ec] p-1 shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-[10px] text-[var(--ink-muted)]">كود المشاركة المباشرة</div>
                      <div className="font-display font-extrabold text-xl tracking-wider text-[var(--accent-gold)] num" dir="ltr">
                        {sharedSquad.code}
                      </div>
                      <div className="text-[10px] text-[var(--ink-secondary)] truncate">
                        آخر تعديل: {sharedSquad.updatedBy}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => copyText(sharedSquad.code, 'code', 'تم نسخ كود الشلة')}
                      className="h-9 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      {copiedWhat === 'code' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-[var(--accent-gold)]" />}
                      <span>الكود</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => copyText(shareLink, 'link', 'تم نسخ رابط الانضمام')}
                      className="h-9 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      {copiedWhat === 'link' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Link2 className="w-3.5 h-3.5 text-[var(--accent-emerald)]" />}
                      <span>الرابط</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleNativeShare}
                      className="h-9 rounded-xl btn-gold-3d text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>مشاركة</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleDisconnectShare}
                    className="text-[11px] font-semibold text-[var(--accent-rose)] cursor-pointer"
                  >
                    فصل هذا الجهاز عن الشلة
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={busyShare}
                  onClick={handleCreateShare}
                  className="w-full h-10 rounded-xl btn-gold-3d text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Share2 className="w-4 h-4" />
                  <span>{busyShare ? 'جاري تجهيز الكود...' : 'إنشاء كود وQR لمشاركة حسابي مع الشلة'}</span>
                </button>
              )}

              {/* Join existing squad by code */}
              <form onSubmit={handleJoinSquad} className="pt-2.5 border-t border-[var(--border-hairline)] flex gap-2">
                <input
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="عندك كود شلة؟ مثل SHL-7421AB"
                  dir="ltr"
                  className="min-w-0 flex-1 h-9 px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs num text-right"
                />
                <button
                  type="submit"
                  disabled={busyJoin}
                  className="h-9 px-4 rounded-xl bg-[var(--accent-emerald-soft)] border border-[var(--accent-emerald)]/40 text-[var(--accent-emerald)] text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {busyJoin ? '...' : 'انضم'}
                </button>
              </form>
            </div>
          </div>
        ) : (
          /* SIGNED OUT — ULTRA SIMPLE 1-TAP ENTRY */
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#e8b84b]/35 bg-gradient-to-l from-[#102922]/95 via-[#0b1714]/95 to-[#2b0f18]/95 p-4 space-y-3 text-white text-center">
              <div className="space-y-1">
                <div className="font-display font-bold text-base">حسابك + مزامنة تلقائية بضغطة وحدة</div>
                <p className="text-[11px] text-slate-300/85 leading-relaxed">
                  ادخل بحساب Google وبياناتك بتتزامن مباشرة بين كل موبايلاتك وبتشاركها مع الشلة بكود واحد.
                </p>
              </div>
              {!authReady ? (
                <div className="text-xs text-slate-300/75 py-2">جاري التجهيز...</div>
              ) : (
                <button
                  type="button"
                  disabled={busyGoogle}
                  onClick={handleGoogleSignIn}
                  className="w-full h-12 rounded-xl btn-gold-3d text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{busyGoogle ? 'جاري الدخول...' : 'متابعة بحساب Google'}</span>
                </button>
              )}
              {initialJoinCode && (
                <div className="text-[11px] text-amber-200 bg-white/8 rounded-xl p-2">
                  بعد الدخول ستنضم تلقائياً للشلة بالكود <span dir="ltr" className="num font-bold">{initialJoinCode}</span>
                </div>
              )}
            </div>

            {/* Minimal 2-field offline local account */}
            <form onSubmit={handleQuickLocalCreate} className="lounge-subtle rounded-2xl p-3.5 space-y-3">
              <div className="text-xs font-bold text-[var(--ink-secondary)]">أو ابدأ فوراً بدون إنترنت (محلي فقط)</div>
              <div className="grid grid-cols-6 gap-1.5">
                {AVATAR_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAvatar(opt.id)}
                    aria-label={opt.label}
                    className={`flex items-center justify-center p-1.5 rounded-xl border transition cursor-pointer ${
                      avatar === opt.id
                        ? 'border-[#e8b84b] bg-[var(--accent-gold-soft)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                    }`}
                  >
                    <AccountAvatarGlyph avatar={opt.id} size="xs" />
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="اكتب اسمك فقط..."
                  className="min-w-0 flex-1 h-10 px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-sm"
                />
                <button
                  type="submit"
                  className="h-10 px-4 rounded-xl bg-[var(--accent-emerald-soft)] border border-[var(--accent-emerald)]/40 text-[var(--accent-emerald)] text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>ابدأ</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Collapsible Secondary Tools (Backup File / Switch Local Account) */}
        <div className="border-t border-[var(--border-hairline)] pt-2.5">
          <button
            type="button"
            onClick={() => setShowMore((s) => !s)}
            className="w-full flex items-center justify-between text-[11px] font-bold text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer py-1"
          >
            <span>نسخة احتياطية وخيارات إضافية · {storageKB} KB</span>
            <ChevronDown className={`w-4 h-4 transition-transform ${showMore ? 'rotate-180' : ''}`} />
          </button>

          {showMore && (
            <div className="pt-2.5 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleExportFile}
                  className="h-9 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[var(--accent-gold)]" />
                  <span>تصدير ملف</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="h-9 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-[var(--accent-emerald)]" />
                  <span>استيراد ملف</span>
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleImportFile(f);
                    e.target.value = '';
                  }}
                />
              </div>

              {accounts.length > 0 && (
                <div className="space-y-1.5">
                  {accounts.map((acc) => {
                    const isCur = activeAccount?.id === acc.id;
                    return (
                      <div
                        key={acc.id}
                        className={`rounded-xl p-2 border flex items-center justify-between gap-2 ${
                          isCur
                            ? 'bg-[var(--accent-gold-soft)] border-[var(--border-strong)]'
                            : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSwitchAccount(acc.id)}
                          className="flex items-center gap-2 min-w-0 flex-1 text-right cursor-pointer"
                        >
                          <AccountAvatarGlyph avatar={acc.avatar} size="xs" />
                          <span className="text-xs font-bold truncate">{acc.name}</span>
                        </button>
                        {!isCur && (
                          <button
                            type="button"
                            onClick={() => onDeleteAccount(acc.id)}
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--accent-rose)] cursor-pointer"
                            aria-label={`حذف ${acc.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {activeAccount && !firebaseUser && (
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="text-[11px] font-semibold text-[var(--accent-rose)] cursor-pointer"
                    >
                      تسجيل خروج من الحساب المحلي
                    </button>
                  )}
                </div>
              )}

              <p className="text-[10px] text-[var(--ink-muted)] leading-relaxed">
                مشروع Firebase منفصل (<span dir="ltr" className="num">{firebaseProjectId}</span>) — الأغاني لا تُرفع للسحابة وتبقى محلية لحفظ الحصة المجانية.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
