import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppShell } from './components/AppShell';
import { ArchiveView } from './components/ArchiveView';
import { ChallengesView } from './components/ChallengesView';
import { ClassicTarneebView } from './components/ClassicTarneebView';
import { ComplexView } from './components/ComplexView';
import { DrawView } from './components/DrawView';
import { HomeLounge } from './components/HomeLounge';
import { LiveSyncView } from './components/LiveSyncView';
import {
  AdjustScoreModal,
  ImagePreviewModal,
  KingdomOrderModal,
  NamesModal,
  SafeCalculatorModal,
} from './components/Modals';
import { AccountModal } from './components/AccountModal';
import { FloatingMusicDock } from './components/FloatingMusicDock';
import { Syrian41View } from './components/Syrian41View';
import { TrixView } from './components/TrixView';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  pushSharedSquadState,
  saveCloudAccount,
  subscribeFirebaseAuth,
  subscribeSharedSquad,
  testConnection,
} from './lib/firebase';
import {
  computeStateSyncFingerprint,
  hydrateStateFromSharedSquad,
  normalizeSquadShareCode,
} from './lib/firebaseSanitize';
import type { SharedSquadMeta } from './components/AccountModal';
import type {
  AppView,
  ArchiveRecord,
  GameKey,
  QrPayloadV2,
  RemoteRoomSnapshot,
  ShillaAppState,
  TableSlot,
  TableState,
  UserAccount,
} from './types/shilla';
import {
  deleteAccountStateSnapshot,
  loadAccountsStore,
  loadAccountStateSnapshot,
  saveAccountsStore,
  saveAccountStateSnapshot,
  type AccountsStore,
} from './utils/accounts';
import { computeStandings, getTeamDisplayScores } from './utils/gameRules';
import { computeSessionAwards } from './utils/statsAndRounds';
import { generateResultsCardDataUrl } from './utils/canvasExport';
import { loadAppState, saveAppState } from './utils/storage';
import { getSessionClientId, openRoomWebSocket, pushEncryptedRoom } from './utils/sync';
import { playGlobalTap, playSfx } from './utils/sfx';
import { OfflineIndicator } from './components/PWAControls';
import { DynamicIslandToast } from './components/AppleEffects';

interface ToastState {
  msg: string;
  tone: 'ok' | 'err' | 'info';
}

export default function App() {
  const [state, setState] = useState<ShillaAppState>(() => loadAppState());
  const [accountsStore, setAccountsStore] = useState<AccountsStore>(() => loadAccountsStore());
  const [view, setView] = useState<AppView>('home');

  // Modals
  const [accountOpen, setAccountOpen] = useState(false);
  const [namesOpen, setNamesOpen] = useState(false);
  const [orderOpen, setOrderOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [musicOpen, setMusicOpen] = useState(false);
  const [adjustTarget, setAdjustTarget] = useState<{ game: GameKey; playerIdx: number } | null>(null);
  const [preview, setPreview] = useState<{ dataUrl: string; title: string } | null>(null);

  const activeAccount: UserAccount | null =
    accountsStore.accounts.find((a) => a.id === accountsStore.activeAccountId) || null;

  // Runtime helpers
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [autoSyncState, setAutoSyncState] = useState<'idle' | 'saving' | 'synced' | 'error'>('idle');
  const [lastAutoSyncAt, setLastAutoSyncAt] = useState<number | null>(null);
  const [sharedSquad, setSharedSquad] = useState<SharedSquadMeta | null>(() => {
    try {
      const raw = localStorage.getItem('shilla_plus_shared_squad_v1');
      return raw ? (JSON.parse(raw) as SharedSquadMeta) : null;
    } catch {
      return null;
    }
  });
  const [initialJoinCode, setInitialJoinCode] = useState('');
  const lastCloudFingerprintRef = useRef<string>('');
  const skipNextAutoPushRef = useRef<boolean>(false);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [syncStatus, setSyncStatus] = useState<'connecting' | 'connected' | 'offline'>('offline');
  const [remoteSnaps, setRemoteSnaps] = useState<RemoteRoomSnapshot[]>([]);
  const [timerSeconds, setTimerSeconds] = useState<number | null>(null);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const myClientIdRef = useRef<string>(getSessionClientId());
  const autoPushSkipFirstRef = useRef(true);

  useEffect(() => {
    testConnection().catch(() => {});
    const unsub = subscribeFirebaseAuth((user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Global Apple-style glassy tap sound on every interactive button across the app
  const sfxEnabledRef = useRef(state.sfxEnabled);
  useEffect(() => {
    sfxEnabledRef.current = state.sfxEnabled;
  }, [state.sfxEnabled]);

  useEffect(() => {
    const onGlobalClick = (ev: MouseEvent) => {
      if (!sfxEnabledRef.current) return;
      const target = ev.target as HTMLElement | null;
      const interactive = target?.closest('button, [role="button"], [role="radio"], a[href]') as HTMLElement | null;
      if (!interactive) return;
      if ((interactive as HTMLButtonElement).disabled || interactive.getAttribute('aria-disabled') === 'true') return;
      if (interactive.dataset.sfx === 'off') return;
      playGlobalTap(true);
    };
    document.addEventListener('click', onGlobalClick, false);
    return () => document.removeEventListener('click', onGlobalClick, false);
  }, []);

  // Read ?join=SHL-XXXX share link once on boot
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const join = params.get('join');
      if (join) {
        const cleaned = normalizeSquadShareCode(join);
        if (cleaned) {
          setInitialJoinCode(cleaned);
          setAccountOpen(true);
        }
        params.delete('join');
        const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
      }
    } catch {
      // Ignore URL parse errors
    }
  }, []);

  // Persist shared squad metadata locally
  useEffect(() => {
    try {
      if (sharedSquad) {
        localStorage.setItem('shilla_plus_shared_squad_v1', JSON.stringify(sharedSquad));
      } else {
        localStorage.removeItem('shilla_plus_shared_squad_v1');
      }
    } catch {
      // Ignore storage errors
    }
  }, [sharedSquad]);

  // Live listener when connected to a shared Firebase squad room
  useEffect(() => {
    if (!authReady || !firebaseUser || !sharedSquad?.code) return;
    return subscribeSharedSquad(
      sharedSquad.code,
      (raw, meta) => {
        setSharedSquad((prev) =>
          prev && prev.code === sharedSquad.code
            ? {
                ...prev,
                squadName: meta.squadName,
                memberCount: meta.memberCount,
                updatedBy: meta.updatedBy,
                updatedAtMs: meta.updatedAtMs,
              }
            : prev,
        );
        setState((prev) => {
          const next = hydrateStateFromSharedSquad(prev, raw);
          const fp = computeStateSyncFingerprint(next);
          if (fp === computeStateSyncFingerprint(prev)) return prev;
          lastCloudFingerprintRef.current = fp;
          skipNextAutoPushRef.current = true;
          return next;
        });
        setLastAutoSyncAt(meta.updatedAtMs);
        setAutoSyncState('synced');
      },
      () => {
        setAutoSyncState('error');
      },
    );
  }, [authReady, firebaseUser, sharedSquad?.code]);

  // Automatic debounced Firebase sync (2.5s, skips no-ops & remote echoes)
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const fp = computeStateSyncFingerprint(state);
    if (!lastCloudFingerprintRef.current) {
      lastCloudFingerprintRef.current = fp;
      return;
    }
    if (skipNextAutoPushRef.current) {
      skipNextAutoPushRef.current = false;
      lastCloudFingerprintRef.current = fp;
      return;
    }
    if (fp === lastCloudFingerprintRef.current) return;

    const timer = setTimeout(async () => {
      setAutoSyncState('saving');
      try {
        const displayName = activeAccount?.name || firebaseUser.displayName || 'لاعب شِلّة';
        const acc = activeAccount || {
          id: `fb_${firebaseUser.uid}`,
          name: displayName,
          handle: firebaseUser.email ? firebaseUser.email.split('@')[0] : '',
          avatar: 'crown' as const,
          syncCode: 'ACC-SHL1',
          syncPass: '',
          createdAt: Date.now(),
          lastSyncedAt: null,
        };
        if (sharedSquad?.code) {
          await pushSharedSquadState(firebaseUser, sharedSquad.code, displayName, state);
        } else {
          await saveCloudAccount(firebaseUser, acc, state);
        }
        lastCloudFingerprintRef.current = fp;
        setLastAutoSyncAt(Date.now());
        setAutoSyncState('synced');
      } catch {
        setAutoSyncState('error');
      }
    }, 2500);
    return () => clearTimeout(timer);
  }, [state, authReady, firebaseUser, sharedSquad?.code, activeAccount]);

  const mergeRemoteSnaps = useCallback((incoming: RemoteRoomSnapshot[]) => {
    setRemoteSnaps((prev) => {
      const merged = [...incoming, ...prev];
      const seen = new Set<string>();
      return merged
        .filter((s) => {
          const key = s.msgId || `${s.sender}_${s.sentAt}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        })
        .sort((a, b) => b.sentAt - a.sentAt)
        .slice(0, 30);
    });
  }, []);

  const showToast = useCallback((msg: string, tone: 'ok' | 'err' | 'info' = 'info') => {
    setToast({ msg, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  }, []);

  // Persist state (and active account snapshot locally)
  useEffect(() => {
    saveAppState(state);
    if (accountsStore.activeAccountId) {
      saveAccountStateSnapshot(accountsStore.activeAccountId, state);
    }
  }, [state, accountsStore.activeAccountId]);

  // Persist local accounts registry
  useEffect(() => {
    saveAccountsStore(accountsStore);
  }, [accountsStore]);

  // Apply theme class & velvet palette to document root
  useEffect(() => {
    const html = document.documentElement;
    if (state.theme === 'dark') {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
    html.dataset.palette = state.palette || 'emerald';
    const meta = document.getElementById('theme-color-meta');
    if (meta) {
      const darkColor =
        state.palette === 'ruby'
          ? '#14060c'
          : state.palette === 'sapphire'
            ? '#050c18'
            : state.palette === 'amoled'
              ? '#000000'
              : '#06100e';
      meta.setAttribute('content', state.theme === 'dark' ? darkColor : '#f5f4f0');
    }
  }, [state.theme, state.palette]);

  // Optional 30s turn timer with last-5-second ticks and buzzer
  useEffect(() => {
    if (timerSeconds === null) return;
    if (timerSeconds <= 0) {
      playSfx('buzzer', state.sfxEnabled);
      showToast('انتهى وقت الدور (30 ثانية)!', 'err');
      setTimerSeconds(null);
      return;
    }
    if (timerSeconds <= 5) {
      playSfx('tick', state.sfxEnabled);
    }
    const id = setTimeout(() => setTimerSeconds((s) => (s !== null ? s - 1 : null)), 1000);
    return () => clearTimeout(id);
  }, [timerSeconds, showToast, state.sfxEnabled]);

  // Connect live encrypted WebSocket ONLY when user provides a room password
  useEffect(() => {
    if (!state.sync.squadCode.trim() || !state.sync.squadPass.trim()) {
      setSyncStatus('offline');
      return;
    }
    const cleanup = openRoomWebSocket({
      squadCode: state.sync.squadCode,
      squadPass: state.sync.squadPass,
      sinceCursor: state.sync.lastCursor || 'latest',
      onStatusChange: setSyncStatus,
      onDecryptError: () => {
        showToast('وصلت رسالة مشفّرة لكن كلمة سر الغرفة غير مطابقة', 'err');
      },
      onSnapshot: (snap) => {
        if (snap.msgId) {
          setState((prev) => ({
            ...prev,
            sync: { ...prev.sync, lastCursor: snap.msgId || prev.sync.lastCursor, lastSyncAt: Date.now() },
          }));
        }
        // Ignore self-echo from the same browser session
        if (snap.clientId && snap.clientId === myClientIdRef.current) {
          return;
        }
        mergeRemoteSnaps([snap]);
        showToast(`تحديث جديد في الغرفة من ${snap.sender}`, 'info');
      },
    });
    return cleanup;
  }, [state.sync.squadCode, state.sync.squadPass, mergeRemoteSnaps, showToast]);

  // Debounced autoPush when enabled and active table scores change
  const activeTableScoresSig = JSON.stringify({
    slot: state.activeTable,
    tx: state.tables[state.activeTable].trix.scores,
    cx: state.tables[state.activeTable].complex.scores,
    sy: state.tables[state.activeTable].syrian.scores,
    cl: state.tables[state.activeTable].classic.scores,
  });

  useEffect(() => {
    if (autoPushSkipFirstRef.current) {
      autoPushSkipFirstRef.current = false;
      return;
    }
    if (!state.sync.autoPush || !state.sync.squadCode.trim() || !state.sync.squadPass.trim()) {
      return;
    }
    const timer = setTimeout(() => {
      const tbl = state.tables[state.activeTable];
      pushEncryptedRoom(state.sync.squadCode, state.sync.squadPass, {
        clientId: myClientIdRef.current,
        sender: state.sync.myName || tbl.players[0],
        slot: state.activeTable,
        sentAt: Date.now(),
        players: tbl.players,
        teams: tbl.teams,
        tx: tbl.trix.scores,
        cx: tbl.complex.scores,
        sy: tbl.syrian.scores,
        cl: tbl.classic.scores,
        trixMode: tbl.trix.mode,
        complexMode: tbl.complex.mode,
        classicTarget: tbl.classic.target,
        classicRuleMode: tbl.classic.ruleMode,
        summary: `تركس (${tbl.trix.scores.join('/')}) · طرنيب (${tbl.classic.scores.join('-')})`,
      }).then((res) => {
        if (res.ok && res.msgId) {
          setState((prev) => ({
            ...prev,
            sync: { ...prev.sync, lastCursor: res.msgId || prev.sync.lastCursor, lastSyncAt: Date.now() },
          }));
        }
      });
    }, 1800);
    return () => clearTimeout(timer);
  }, [activeTableScoresSig, state.sync.autoPush]);

  const toggleWakeLock = async () => {
    try {
      if (wakeLockActive && wakeLockRef.current) {
        await wakeLockRef.current.release();
        wakeLockRef.current = null;
        setWakeLockActive(false);
        showToast('تم إيقاف منع إغلاق الشاشة', 'info');
        return;
      }
      const nav = navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
      };
      if (!nav.wakeLock) {
        showToast('ميزة إبقاء الشاشة مضاءة غير مدعومة بهذا المتصفح', 'info');
        return;
      }
      wakeLockRef.current = await nav.wakeLock.request('screen');
      setWakeLockActive(true);
      showToast('الشاشة ستبقى مضاءة أثناء الجلسة', 'ok');
    } catch {
      showToast('تعذر تفعيل منع إغلاق الشاشة', 'err');
    }
  };

  const activeTable: TableState = state.tables[state.activeTable];

  const updateActiveTable = (updater: (tbl: TableState) => TableState) => {
    setState((prev) => ({
      ...prev,
      tables: {
        ...prev.tables,
        [prev.activeTable]: updater(prev.tables[prev.activeTable]),
      },
    }));
  };

  const recordChallengeEvent = (
    id: 'ch_sheikh' | 'ch_clean' | 'ch_trix1' | 'ch_sy45',
    playerName: string
  ) => {
    setState((prev) => {
      const nextChamps = { ...prev.champions };
      const cur = nextChamps[playerName] || { wins: 0, sheikhs: 0, trixFirst: 0, cleans: 0, sy45: 0 };
      if (id === 'ch_sheikh') cur.sheikhs += 1;
      if (id === 'ch_clean') cur.cleans += 1;
      if (id === 'ch_trix1') cur.trixFirst += 1;
      if (id === 'ch_sy45') cur.sy45 += 1;
      nextChamps[playerName] = { ...cur };

      const nextChallenges = prev.challenges.map((c) =>
        c.id === id && !c.done ? { ...c, done: true, winner: playerName, completedAt: Date.now() } : c
      );
      return { ...prev, champions: nextChamps, challenges: nextChallenges };
    });
  };

  const archiveGame = (game: GameKey) => {
    const tbl = activeTable;
    let participants: string[] = [...tbl.players];
    let scores: number[] = [];
    let modeLabel = 'فردي';
    let rounds = 0;
    let winnerName = '';

    if (game === 'trix') {
      rounds = tbl.trix.history.length;
      if (tbl.trix.mode === 'teams') {
        modeLabel = 'فرق (شراكة)';
        participants = [...tbl.teams];
        scores = [...getTeamDisplayScores(tbl.trix.scores)];
        winnerName = tbl.teams[computeStandings(scores)[0].index];
      } else {
        scores = [...tbl.trix.scores];
        modeLabel = 'فردي';
        winnerName = tbl.players[computeStandings(scores)[0].index];
      }
    } else if (game === 'complex') {
      rounds = tbl.complex.history.length;
      if (tbl.complex.mode === 'teams') {
        modeLabel = 'فرق (شراكة)';
        participants = [...tbl.teams];
        scores = [...getTeamDisplayScores(tbl.complex.scores)];
        winnerName = tbl.teams[computeStandings(scores)[0].index];
      } else {
        scores = [...tbl.complex.scores];
        modeLabel = 'فردي';
        winnerName = tbl.players[computeStandings(scores)[0].index];
      }
    } else if (game === 'syrian') {
      scores = [...tbl.syrian.scores];
      modeLabel = 'شراكة 41';
      rounds = tbl.syrian.history.length;
      winnerName =
        tbl.syrian.winnerTeam !== null
          ? tbl.teams[tbl.syrian.winnerTeam]
          : tbl.players[computeStandings(scores)[0].index];
    } else {
      participants = [...tbl.teams];
      scores = [...tbl.classic.scores];
      modeLabel = `هدف ${tbl.classic.target}`;
      rounds = tbl.classic.history.length;
      winnerName = tbl.teams[computeStandings(scores)[0].index];
    }

    const record: ArchiveRecord = {
      id: `arc_${Date.now()}`,
      game,
      table: state.activeTable,
      date: Date.now(),
      title: `${winnerName} يتصدر ${game === 'trix' ? 'التركس' : game === 'complex' ? 'الكمبلكس' : game === 'syrian' ? 'السوري 41' : 'الطرنيب'}`,
      modeLabel,
      participants,
      scores,
      winnerName,
      rounds,
      summary: participants.map((p, i) => `${p}: ${scores[i]}`).join(' · '),
    };

    setState((prev) => {
      const nextChamps = { ...prev.champions };
      const cur = nextChamps[winnerName] || { wins: 0, sheikhs: 0, trixFirst: 0, cleans: 0, sy45: 0 };
      cur.wins += 1;
      nextChamps[winnerName] = { ...cur };
      return {
        ...prev,
        archive: [record, ...prev.archive],
        champions: nextChamps,
      };
    });
    showToast('تمت أرشفة المباراة بنجاح', 'ok');
  };

  const shareGameCard = async (game: GameKey) => {
    const tbl = activeTable;
    const isMergedTeams =
      game === 'classic' ||
      (game === 'trix' && tbl.trix.mode === 'teams') ||
      (game === 'complex' && tbl.complex.mode === 'teams');
    const names = isMergedTeams
      ? game === 'classic'
        ? tbl.teams
        : [
            `${tbl.teams[0]} (${tbl.players[0]} · ${tbl.players[1]})`,
            `${tbl.teams[1]} (${tbl.players[2]} · ${tbl.players[3]})`,
          ]
      : tbl.players;
    const scores =
      game === 'trix'
        ? tbl.trix.mode === 'teams'
          ? [...getTeamDisplayScores(tbl.trix.scores)]
          : tbl.trix.scores
        : game === 'complex'
          ? tbl.complex.mode === 'teams'
            ? [...getTeamDisplayScores(tbl.complex.scores)]
            : tbl.complex.scores
          : game === 'syrian'
            ? tbl.syrian.scores
            : tbl.classic.scores;
    const standings = computeStandings(scores);
    const gameLabel =
      game === 'trix'
        ? tbl.trix.mode === 'teams'
          ? 'تركس شراكة'
          : 'تركس عادي'
        : game === 'complex'
          ? tbl.complex.mode === 'teams'
            ? 'كمبلكس شراكة'
            : 'تركس كمبلكس'
          : game === 'syrian'
            ? 'طرنيب سوري 41'
            : 'طرنيب عادي';

    const rawHistory =
      game === 'trix' ? tbl.trix.history : game === 'complex' ? tbl.complex.history : [];
    const rawScores =
      game === 'trix' ? tbl.trix.scores : game === 'complex' ? tbl.complex.scores : [];
    const sessionAwards =
      rawHistory.length >= 2 ? computeSessionAwards(rawHistory, tbl.players, rawScores) : [];
    const awardsText =
      sessionAwards.length > 0
        ? ` · ${sessionAwards
            .slice(0, 2)
            .map((a) => `${a.title}: ${a.playerName}`)
            .join(' | ')}`
        : '';

    const dataUrl = await generateResultsCardDataUrl({
      title: `نتائج ${gameLabel}`,
      subtitle: `${state.sync.squadName || 'شلة السهرة'} · ${state.activeTable === 'table1' ? 'الطاولة 1' : 'الطاولة 2'}${awardsText}`,
      badgeText: new Date().toLocaleDateString('ar-EG'),
      rows: standings.map((s) => ({
        label: `#${s.rank} ${names[s.index]}`,
        value: s.score > 0 ? `+${s.score}` : String(s.score),
        highlight: s.rank === 1,
        negative: s.score < 0,
      })),
    });
    if (dataUrl) setPreview({ dataUrl, title: `نتائج ${gameLabel}` });
  };

  const applyQrPayload = (payload: QrPayloadV2) => {
    setState((prev) => ({
      ...prev,
      activeTable: payload.slot,
      sync: {
        ...prev.sync,
        squadCode: payload.code,
        squadPass: payload.pass || prev.sync.squadPass,
      },
      tables: {
        ...prev.tables,
        [payload.slot]: {
          ...prev.tables[payload.slot],
          players: payload.players,
          teams: payload.teams,
          trix: {
            ...prev.tables[payload.slot].trix,
            started: payload.tx.some((n) => n !== 0) || prev.tables[payload.slot].trix.started,
            mode: payload.trixMode,
            scores: payload.tx,
          },
          complex: {
            ...prev.tables[payload.slot].complex,
            started: payload.cx.some((n) => n !== 0) || prev.tables[payload.slot].complex.started,
            mode: payload.complexMode,
            scores: payload.cx,
          },
          syrian: {
            ...prev.tables[payload.slot].syrian,
            started: payload.sy.some((n) => n !== 0) || prev.tables[payload.slot].syrian.started,
            scores: payload.sy,
          },
          classic: {
            ...prev.tables[payload.slot].classic,
            started: payload.cl.some((n) => n !== 0) || prev.tables[payload.slot].classic.started,
            target: payload.classicTarget,
            ruleMode: payload.classicRuleMode,
            scores: payload.cl,
          },
        },
      },
    }));
  };

  const getAdjustCurrentScore = (): number => {
    if (!adjustTarget) return 0;
    const { game, playerIdx } = adjustTarget;
    if (game === 'trix') return activeTable.trix.scores[playerIdx];
    if (game === 'complex') return activeTable.complex.scores[playerIdx];
    if (game === 'syrian') return activeTable.syrian.scores[playerIdx];
    return activeTable.classic.scores[playerIdx] || 0;
  };

  const applyScoreAdjustment = (delta: number, reason: string) => {
    if (!adjustTarget) return;
    const { game, playerIdx } = adjustTarget;
    updateActiveTable((tbl) => {
      if (game === 'trix') {
        const snapshot = {
          scores: [...tbl.trix.scores],
          currentKingdomIdx: tbl.trix.currentKingdomIdx,
          lockedContracts: JSON.parse(JSON.stringify(tbl.trix.lockedContracts)),
          finished: tbl.trix.finished,
        };
        const nextScores = [...tbl.trix.scores] as [number, number, number, number];
        nextScores[playerIdx] += delta;
        const deltas = [0, 0, 0, 0];
        deltas[playerIdx] = delta;
        return {
          ...tbl,
          trix: {
            ...tbl.trix,
            scores: nextScores,
            history: [
              ...tbl.trix.history,
              {
                id: `adj_${Date.now()}`,
                timestamp: Date.now(),
                label: `تزويل ${tbl.players[playerIdx]} (${reason})`,
                deltas,
                snapshot,
                isAdjust: true,
              },
            ],
          },
        };
      }
      if (game === 'complex') {
        const snapshot = {
          scores: [...tbl.complex.scores],
          currentKingdomIdx: tbl.complex.currentKingdomIdx,
          lockedContracts: JSON.parse(JSON.stringify(tbl.complex.lockedContracts)),
          finished: tbl.complex.finished,
        };
        const nextScores = [...tbl.complex.scores] as [number, number, number, number];
        nextScores[playerIdx] += delta;
        const deltas = [0, 0, 0, 0];
        deltas[playerIdx] = delta;
        return {
          ...tbl,
          complex: {
            ...tbl.complex,
            scores: nextScores,
            history: [
              ...tbl.complex.history,
              {
                id: `adj_${Date.now()}`,
                timestamp: Date.now(),
                label: `تزويل ${tbl.players[playerIdx]} (${reason})`,
                deltas,
                snapshot,
                isAdjust: true,
              },
            ],
          },
        };
      }
      if (game === 'syrian') {
        const snapshot = { scores: [...tbl.syrian.scores], winnerTeam: tbl.syrian.winnerTeam };
        const nextScores = [...tbl.syrian.scores] as [number, number, number, number];
        nextScores[playerIdx] += delta;
        const deltas = [0, 0, 0, 0];
        deltas[playerIdx] = delta;
        return {
          ...tbl,
          syrian: {
            ...tbl.syrian,
            scores: nextScores,
            history: [
              ...tbl.syrian.history,
              {
                id: `adj_${Date.now()}`,
                timestamp: Date.now(),
                label: `تزويل ${tbl.players[playerIdx]} (${reason})`,
                deltas,
                snapshot,
                isAdjust: true,
              },
            ],
          },
        };
      }
      return tbl;
    });
    showToast(`تم تعديل نقاط ${activeTable.players[playerIdx]} (${delta > 0 ? `+${delta}` : delta})`, 'ok');
  };

  return (
    <>
      <AppShell
        view={view}
        onNavigate={setView}
        activeTable={state.activeTable}
        onTableChange={(slot: TableSlot) => setState((prev) => ({ ...prev, activeTable: slot }))}
        theme={state.theme}
        onToggleTheme={() =>
          setState((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }))
        }
        syncStatus={syncStatus}
        squadName={state.sync.squadName}
        activeAccount={activeAccount}
        onOpenAccount={() => setAccountOpen(true)}
        onOpenNames={() => setNamesOpen(true)}
        onOpenCalc={() => setCalcOpen(true)}
        onOpenMusic={() => setMusicOpen(true)}
        isMusicPlaying={isMusicPlaying}
        timerSeconds={timerSeconds}
        onToggleTimer={() => setTimerSeconds((prev) => (prev === null ? 30 : null))}
        wakeLockActive={wakeLockActive}
        onToggleWakeLock={toggleWakeLock}
        sfxEnabled={state.sfxEnabled}
        onToggleSfx={() =>
          setState((prev) => {
            const next = !prev.sfxEnabled;
            showToast(next ? 'تم تفعيل المؤثرات الصوتية' : 'تم كتم المؤثرات الصوتية', 'info');
            return { ...prev, sfxEnabled: next };
          })
        }
      >
        {view === 'home' && (
          <HomeLounge
            state={state}
            table={activeTable}
            onNavigate={setView}
            onOpenNames={() => setNamesOpen(true)}
            onOpenCalc={() => setCalcOpen(true)}
          />
        )}

        {view === 'trix' && (
          <TrixView
            players={activeTable.players}
            teams={activeTable.teams}
            state={activeTable.trix}
            onUpdate={(trix) => updateActiveTable((tbl) => ({ ...tbl, trix }))}
            onOpenOrderModal={() => setOrderOpen(true)}
            onOpenAdjust={(playerIdx) => setAdjustTarget({ game: 'trix', playerIdx })}
            onArchive={() => archiveGame('trix')}
            onShare={() => shareGameCard('trix')}
            onChallengeEvent={recordChallengeEvent}
            sfxEnabled={state.sfxEnabled}
            onToast={showToast}
          />
        )}

        {view === 'complex' && (
          <ComplexView
            players={activeTable.players}
            teams={activeTable.teams}
            state={activeTable.complex}
            onUpdate={(complex) => updateActiveTable((tbl) => ({ ...tbl, complex }))}
            onOpenAdjust={(playerIdx) => setAdjustTarget({ game: 'complex', playerIdx })}
            onArchive={() => archiveGame('complex')}
            onShare={() => shareGameCard('complex')}
            onChallengeEvent={recordChallengeEvent}
            sfxEnabled={state.sfxEnabled}
            onToast={showToast}
          />
        )}

        {view === 'syrian' && (
          <Syrian41View
            players={activeTable.players}
            teams={activeTable.teams}
            state={activeTable.syrian}
            onUpdate={(syrian) => updateActiveTable((tbl) => ({ ...tbl, syrian }))}
            onOpenAdjust={(playerIdx) => setAdjustTarget({ game: 'syrian', playerIdx })}
            onArchive={() => archiveGame('syrian')}
            onShare={() => shareGameCard('syrian')}
            onChallengeEvent={recordChallengeEvent}
            sfxEnabled={state.sfxEnabled}
            onToast={showToast}
          />
        )}

        {view === 'classic' && (
          <ClassicTarneebView
            players={activeTable.players}
            teams={activeTable.teams}
            state={activeTable.classic}
            onUpdate={(classic) => updateActiveTable((tbl) => ({ ...tbl, classic }))}
            onArchive={() => archiveGame('classic')}
            onShare={() => shareGameCard('classic')}
            sfxEnabled={state.sfxEnabled}
            onToast={showToast}
          />
        )}

        {view === 'challenges' && (
          <ChallengesView
            players={activeTable.players}
            challenges={state.challenges}
            champions={state.champions}
            onToggleDone={(id, winner) =>
              setState((prev) => ({
                ...prev,
                challenges: prev.challenges.map((c) =>
                  c.id === id
                    ? {
                        ...c,
                        done: !c.done,
                        winner: !c.done ? winner : undefined,
                        completedAt: !c.done ? Date.now() : undefined,
                      }
                    : c
                ),
              }))
            }
            onAddChallenge={(item) => {
              setState((prev) => ({
                ...prev,
                challenges: [
                  ...prev.challenges,
                  {
                    id: `ch_${Date.now()}`,
                    title: item.title,
                    description: item.description,
                    reward: item.reward,
                    kind: 'manual',
                    done: false,
                    custom: true,
                  },
                ],
              }));
              showToast('تمت إضافة التحدي بنجاح', 'ok');
            }}
            onDeleteChallenge={(id) =>
              setState((prev) => ({
                ...prev,
                challenges: prev.challenges.filter((c) => c.id !== id),
              }))
            }
          />
        )}

        {view === 'draw' && (
          <DrawView
            draw={state.draw}
            onUpdateDraw={(draw) => setState((prev) => ({ ...prev, draw }))}
            onApplyToTable={(slot, players) => {
              setState((prev) => ({
                ...prev,
                activeTable: slot,
                tables: {
                  ...prev.tables,
                  [slot]: {
                    ...prev.tables[slot],
                    players,
                    teams: [
                      `فريق أ (${players[0]} و${players[1]})`,
                      `فريق ب (${players[2]} و${players[3]})`,
                    ],
                  },
                },
              }));
              showToast(`تم تطبيق القرعة على ${slot === 'table1' ? 'طاولة 1' : 'طاولة 2'}`, 'ok');
            }}
            onToast={showToast}
          />
        )}

        {view === 'sync' && (
          <LiveSyncView
            activeTable={state.activeTable}
            table={activeTable}
            sync={state.sync}
            savedProfiles={state.savedProfiles}
            remoteSnaps={remoteSnaps}
            syncStatus={syncStatus}
            onUpdateSync={(sync) => setState((prev) => ({ ...prev, sync }))}
            onMergeRemoteSnaps={mergeRemoteSnaps}
            onApplyQrPayload={applyQrPayload}
            onSaveProfile={(profile) => {
              setState((prev) => ({
                ...prev,
                savedProfiles: [profile, ...prev.savedProfiles.filter((p) => p.code !== profile.code)].slice(0, 12),
              }));
              showToast('تم حفظ بروفايل الشلة', 'ok');
            }}
            onLoadProfile={(profile) => {
              setState((prev) => ({
                ...prev,
                sync: {
                  ...prev.sync,
                  squadName: profile.name,
                  squadCode: profile.code,
                  squadPass: profile.pass,
                  myName: profile.playerName,
                },
                tables: {
                  ...prev.tables,
                  [prev.activeTable]: {
                    ...prev.tables[prev.activeTable],
                    players: profile.players,
                    teams: profile.teams,
                  },
                },
              }));
              showToast(`تم تحميل بروفايل ${profile.name}`, 'ok');
            }}
            onDeleteProfile={(id) =>
              setState((prev) => ({
                ...prev,
                savedProfiles: prev.savedProfiles.filter((p) => p.id !== id),
              }))
            }
            onOpenPreview={(dataUrl, title) => setPreview({ dataUrl, title })}
            onToast={showToast}
          />
        )}

        {view === 'archive' && (
          <ArchiveView
            state={state}
            onPaletteChange={(palette) => {
              setState((prev) => ({ ...prev, palette }));
              playSfx('tap', state.sfxEnabled);
              showToast('تم تغيير ألوان التطبيق بنجاح', 'ok');
            }}
            onToggleSfx={() =>
              setState((prev) => {
                const next = !prev.sfxEnabled;
                showToast(next ? 'تم تفعيل المؤثرات الصوتية' : 'تم كتم المؤثرات الصوتية', 'info');
                return { ...prev, sfxEnabled: next };
              })
            }
            onDeleteArchive={(id) =>
              setState((prev) => ({ ...prev, archive: prev.archive.filter((a) => a.id !== id) }))
            }
            onShareArchiveRecord={async (rec) => {
              const standings = computeStandings(rec.scores);
              const dataUrl = await generateResultsCardDataUrl({
                title: rec.title,
                subtitle: `${rec.modeLabel} · ${new Date(rec.date).toLocaleDateString('ar-EG')}`,
                badgeText: rec.table === 'table1' ? 'طاولة 1' : 'طاولة 2',
                rows: standings.map((s) => ({
                  label: `#${s.rank} ${rec.participants[s.index] || ''}`,
                  value: s.score > 0 ? `+${s.score}` : String(s.score),
                  highlight: s.rank === 1,
                  negative: s.score < 0,
                })),
              });
              if (dataUrl) setPreview({ dataUrl, title: rec.title });
            }}
            onAddDebt={(debt) => {
              setState((prev) => ({
                ...prev,
                debts: [
                  { ...debt, id: `dbt_${Date.now()}`, createdAt: Date.now(), settled: false },
                  ...prev.debts,
                ],
              }));
              showToast('تمت إضافة العزيمة إلى السجل', 'ok');
            }}
            onToggleDebt={(id) =>
              setState((prev) => ({
                ...prev,
                debts: prev.debts.map((d) => (d.id === id ? { ...d, settled: !d.settled } : d)),
              }))
            }
            onDeleteDebt={(id) =>
              setState((prev) => ({ ...prev, debts: prev.debts.filter((d) => d.id !== id) }))
            }
            onImportBackup={(data) =>
              setState((prev) => ({
                ...prev,
                ...data,
                tables: data.tables ? { ...prev.tables, ...data.tables } : prev.tables,
              }))
            }
            onToast={showToast}
          />
        )}
      </AppShell>

      {/* Modals */}
      <NamesModal
        open={namesOpen}
        players={activeTable.players}
        teams={activeTable.teams}
        savedProfiles={state.savedProfiles}
        onSave={(players, teams) => {
          updateActiveTable((tbl) => ({ ...tbl, players, teams }));
          showToast('تم تحديث الأسماء', 'ok');
        }}
        onSavePreset={(name, players, teams) => {
          const newProfile = {
            id: `preset_${Date.now()}`,
            name,
            code: state.sync.squadCode,
            pass: state.sync.squadPass,
            playerName: players[0],
            players,
            teams,
            updatedAt: Date.now(),
          };
          setState((prev) => ({
            ...prev,
            savedProfiles: [newProfile, ...prev.savedProfiles.filter((x) => x.name !== name)].slice(0, 12),
          }));
          showToast(`تم حفظ قائمة «${name}»`, 'ok');
        }}
        onLoadPreset={(profile) => {
          updateActiveTable((tbl) => ({ ...tbl, players: profile.players, teams: profile.teams }));
          showToast(`تم تحميل قائمة «${profile.name}»`, 'info');
        }}
        onDeletePreset={(id) => {
          setState((prev) => ({
            ...prev,
            savedProfiles: prev.savedProfiles.filter((p) => p.id !== id),
          }));
          showToast('تم حذف القائمة المحفوظة', 'info');
        }}
        onClose={() => setNamesOpen(false)}
      />

      <KingdomOrderModal
        open={orderOpen}
        players={activeTable.players}
        order={activeTable.trix.kingdomOrder}
        onSave={(kingdomOrder) => {
          updateActiveTable((tbl) => ({
            ...tbl,
            trix: { ...tbl.trix, kingdomOrder },
          }));
          showToast('تم تحديث ترتيب الممالك', 'ok');
        }}
        onClose={() => setOrderOpen(false)}
      />

      <AdjustScoreModal
        open={adjustTarget !== null}
        playerName={adjustTarget ? activeTable.players[adjustTarget.playerIdx] : ''}
        currentScore={getAdjustCurrentScore()}
        onApply={applyScoreAdjustment}
        onClose={() => setAdjustTarget(null)}
      />

      <SafeCalculatorModal open={calcOpen} onClose={() => setCalcOpen(false)} />

      <ImagePreviewModal
        dataUrl={preview?.dataUrl || null}
        title={preview?.title || ''}
        onClose={() => setPreview(null)}
        onToast={showToast}
      />

      <AccountModal
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        accounts={accountsStore.accounts}
        activeAccount={activeAccount}
        appState={state}
        firebaseUser={firebaseUser}
        authReady={authReady}
        autoSyncState={autoSyncState}
        lastAutoSyncAt={lastAutoSyncAt}
        sharedSquad={sharedSquad}
        initialJoinCode={initialJoinCode}
        onClearInitialJoinCode={() => setInitialJoinCode('')}
        onSharedSquadChange={(meta, importedState) => {
          setSharedSquad(meta);
          if (importedState) {
            skipNextAutoPushRef.current = true;
            lastCloudFingerprintRef.current = computeStateSyncFingerprint(importedState);
            setState(importedState);
          }
        }}
        onCreateOrActivate={(acc, importedState) => {
          const nextState = importedState || state;
          if (importedState) {
            setState(importedState);
          } else {
            setState((prev) => ({
              ...prev,
              sync: { ...prev.sync, myName: acc.name },
            }));
          }
          saveAccountStateSnapshot(acc.id, nextState);
          setAccountsStore((prev) => {
            const exists = prev.accounts.some((a) => a.id === acc.id || a.syncCode === acc.syncCode);
            const nextAccounts = exists
              ? prev.accounts.map((a) => (a.id === acc.id || a.syncCode === acc.syncCode ? acc : a))
              : [acc, ...prev.accounts];
            return { activeAccountId: acc.id, accounts: nextAccounts };
          });
        }}
        onSwitchAccount={(accountId) => {
          if (activeAccount) saveAccountStateSnapshot(activeAccount.id, state);
          const snap = loadAccountStateSnapshot(accountId);
          if (snap) setState(snap);
          setAccountsStore((prev) => ({ ...prev, activeAccountId: accountId }));
          const target = accountsStore.accounts.find((a) => a.id === accountId);
          if (target) showToast(`تم التبديل إلى حساب ${target.name}`, 'info');
        }}
        onUpdateAccount={(updated) => {
          setAccountsStore((prev) => ({
            ...prev,
            accounts: prev.accounts.map((a) => (a.id === updated.id ? updated : a)),
          }));
        }}
        onSignOut={() => {
          if (activeAccount) saveAccountStateSnapshot(activeAccount.id, state);
          setAccountsStore((prev) => ({ ...prev, activeAccountId: null }));
          showToast('تم تسجيل الخروج — بياناتك ما زالت محفوظة على الجهاز', 'info');
        }}
        onDeleteAccount={(accountId) => {
          deleteAccountStateSnapshot(accountId);
          setAccountsStore((prev) => ({
            activeAccountId: prev.activeAccountId === accountId ? null : prev.activeAccountId,
            accounts: prev.accounts.filter((a) => a.id !== accountId),
          }));
          showToast('تم حذف الحساب من هذا الجهاز', 'info');
        }}
        onToast={showToast}
      />

      <FloatingMusicDock
        libraryOpen={musicOpen}
        onLibraryOpenChange={setMusicOpen}
        onPlayingChange={setIsMusicPlaying}
        onToast={showToast}
      />

      <OfflineIndicator />

      {/* Apple-style Dynamic Island Toast Notification */}
      {toast && <DynamicIslandToast msg={toast.msg} tone={toast.tone} />}
    </>
  );
}
