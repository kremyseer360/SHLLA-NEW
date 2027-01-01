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
import { TournamentView } from './components/TournamentView';
import { PunishmentWheelView } from './components/PunishmentWheelView';
import { BalootView } from './components/BalootView';
import { FreeCounterView } from './components/FreeCounterView';
import { NightSummaryView } from './components/NightSummaryView';
import {
  createEmptyBalootState,
  createEmptyFreeCounterState,
  DEFAULT_PUNISHMENTS,
  computeFreeStandings,
} from './utils/newGames';
import {
  syncAutoTeamNames,
  syncBalootTeams,
  syncFreeCounterPlayers,
} from './utils/nameSync';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  applyLiveSquadPayload,
  buildLiveSquadPayload,
  deleteArchiveRecordCloud,
  deleteDebtRecordCloud,
  pushEncryptedSquadLiveState,
  saveArchiveRecordCloud,
  saveDebtRecordCloud,
  subscribeEncryptedSquadLiveState,
  subscribeFirebaseAuth,
  testConnection,
} from './lib/firebase';
import {
  hydrateActiveSquadSession,
  loadLocalEncryptedVault,
  loadPersistedSquadSession,
  saveLocalEncryptedVault,
  savePersistedSquadSession,
  type ActiveSquadSession,
} from './lib/squadSession';
import {
  computeLiveFingerprint,
  decryptJsonWithKey,
  encryptJsonWithKey,
  parseSquadInviteInput,
  type SquadInvitePayload,
} from './utils/squadCrypto';
import {
  createEmptyClassicState,
  createEmptyComplexState,
  createEmptySyrianState,
  createEmptyTrixState,
  createInitialAppState,
  type AppView,
  type ArchiveRecord,
  type GameKey,
  type QrPayloadV2,
  type RemoteRoomSnapshot,
  type ShillaAppState,
  type TableSlot,
  type TableState,
  type UserAccount,
} from './types/shilla';
import {
  loadAccountsStore,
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
  const [wheelLoser, setWheelLoser] = useState<string | null>(null);

  const activeAccount: UserAccount | null =
    accountsStore.accounts.find((a) => a.id === accountsStore.activeAccountId) || null;

  // Encrypted Squad Account runtime state
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [squadSession, setSquadSession] = useState<ActiveSquadSession | null>(null);
  const [autoSyncState, setAutoSyncState] = useState<'idle' | 'saving' | 'synced' | 'error'>('idle');
  const [lastAutoSyncAt, setLastAutoSyncAt] = useState<number | null>(null);
  const [lastUpdatedBy, setLastUpdatedBy] = useState('');
  const [cloudArchiveCount, setCloudArchiveCount] = useState(0);
  const [initialInvite, setInitialInvite] = useState<SquadInvitePayload | null>(null);
  const lastCloudFingerprintRef = useRef<string>('');
  const skipNextAutoPushRef = useRef<boolean>(false);
  const squadRevRef = useRef<number>(1);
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
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [view]);

  useEffect(() => {
    testConnection().catch(() => {});
    const unsub = subscribeFirebaseAuth((user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    // Restore unlocked encrypted squad session across page reloads (no raw password stored!)
    const persisted = loadPersistedSquadSession();
    if (persisted) {
      hydrateActiveSquadSession(persisted).then(async (hydrated) => {
        if (!hydrated) return;
        squadRevRef.current = hydrated.rev || 1;
        setSquadSession(hydrated);
        if (hydrated.mode === 'local') {
          const enc = loadLocalEncryptedVault(hydrated.squadId);
          if (enc) {
            const dec = await decryptJsonWithKey<ReturnType<typeof buildLiveSquadPayload>>(hydrated.vaultKey, enc);
            if (dec && dec.tables) {
              setState((prev) => applyLiveSquadPayload(prev, dec));
            }
          }
        }
      });
    }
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

  // Read #shilla_invite=... QR invite fragment once on boot (never leaks secrets in server query logs)
  useEffect(() => {
    try {
      const hash = window.location.hash || '';
      const parsed = parseSquadInviteInput(hash);
      if (parsed) {
        setInitialInvite(parsed);
        setAccountOpen(true);
        const params = new URLSearchParams(window.location.search);
        params.delete('join');
        const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
        window.history.replaceState({}, '', nextUrl);
      }
    } catch {
      // Ignore URL parse errors
    }
  }, []);

  // Persist squad session metadata (without raw password)
  useEffect(() => {
    savePersistedSquadSession(squadSession);
  }, [squadSession]);

  // Single live listener on the compact encrypted /squads/{squadId} document
  useEffect(() => {
    if (!authReady || !firebaseUser || !squadSession || squadSession.mode !== 'cloud') return;
    return subscribeEncryptedSquadLiveState(
      squadSession,
      (payload, meta) => {
        squadRevRef.current = Math.max(squadRevRef.current, meta.rev);
        setLastUpdatedBy(meta.updatedBy);
        setCloudArchiveCount((prev) => Math.max(prev, meta.archiveCount));
        setLastAutoSyncAt(meta.updatedAtMs);
        setAutoSyncState('synced');
        setState((prev) => {
          const next = applyLiveSquadPayload(prev, payload);
          const nextFp = computeLiveFingerprint({
            squadName: payload.squadName || squadSession.squadName,
            activeTable: next.activeTable,
            tables: next.tables,
            challenges: next.challenges,
            champions: next.champions,
            draw: next.draw,
            tournament: next.tournament,
          });
          const prevFp = computeLiveFingerprint({
            squadName: prev.sync.squadName || squadSession.squadName,
            activeTable: prev.activeTable,
            tables: prev.tables,
            challenges: prev.challenges,
            champions: prev.champions,
            draw: prev.draw,
            tournament: prev.tournament,
          });
          if (nextFp === prevFp) return prev;
          lastCloudFingerprintRef.current = nextFp;
          skipNextAutoPushRef.current = true;
          return next;
        });
      },
      () => {
        setAutoSyncState('error');
      },
    );
  }, [authReady, firebaseUser, squadSession]);

  // Automatic debounced encrypted sync (2s, skips no-ops, remote echoes, and viewer-locked devices)
  useEffect(() => {
    if (!squadSession) return;
    const fp = computeLiveFingerprint({
      squadName: squadSession.squadName,
      activeTable: state.activeTable,
      tables: state.tables,
      challenges: state.challenges,
      champions: state.champions,
      draw: state.draw,
      tournament: state.tournament,
    });
    if (squadSession.role === 'viewer') {
      lastCloudFingerprintRef.current = fp;
      return;
    }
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
      // Always keep an encrypted local copy on disk so nothing is ever lost offline
      try {
        const payload = buildLiveSquadPayload(squadSession.squadName, state);
        const enc = await encryptJsonWithKey(squadSession.vaultKey, payload);
        saveLocalEncryptedVault(squadSession.squadId, enc);
      } catch {
        // ignore local encryption error
      }

      if (squadSession.mode !== 'cloud' || !authReady || !firebaseUser) {
        lastCloudFingerprintRef.current = fp;
        return;
      }

      setAutoSyncState('saving');
      try {
        const nextRev = squadRevRef.current + 1;
        const res = await pushEncryptedSquadLiveState(
          squadSession,
          state,
          nextRev,
          Math.max(cloudArchiveCount, state.archive.length),
        );
        squadRevRef.current = res.rev;
        lastCloudFingerprintRef.current = fp;
        setLastAutoSyncAt(res.updatedAtMs);
        setLastUpdatedBy(squadSession.displayName);
        setAutoSyncState('synced');
        setSquadSession((prev) =>
          prev && prev.squadId === squadSession.squadId
            ? { ...prev, rev: res.rev, lastSyncedAt: res.updatedAtMs }
            : prev,
        );
      } catch {
        setAutoSyncState('error');
      }
    }, 2000);
    return () => clearTimeout(timer);
  }, [state, authReady, firebaseUser, squadSession, cloudArchiveCount]);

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

  // Persist state (debounced to keep rapid mobile taps at 60fps, flushed on hide/close)
  const latestStateRef = useRef(state);
  const latestAccountIdRef = useRef(accountsStore.activeAccountId);
  useEffect(() => {
    latestStateRef.current = state;
    latestAccountIdRef.current = accountsStore.activeAccountId;
  }, [state, accountsStore.activeAccountId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveAppState(state);
      if (accountsStore.activeAccountId) {
        saveAccountStateSnapshot(accountsStore.activeAccountId, state);
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [state, accountsStore.activeAccountId]);

  useEffect(() => {
    const flush = () => {
      saveAppState(latestStateRef.current);
      if (latestAccountIdRef.current) {
        saveAccountStateSnapshot(latestAccountIdRef.current, latestStateRef.current);
      }
    };
    const onVis = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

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

  const isViewer = squadSession?.role === 'viewer';

  const guardEditable = useCallback((): boolean => {
    if (isViewer) {
      showToast('وضع المشاهد فقط — التعديل مقفل', 'info');
      return false;
    }
    return true;
  }, [isViewer, showToast]);

  const activeTable: TableState = state.tables[state.activeTable];

  const updateActiveTable = (updater: (tbl: TableState) => TableState) => {
    if (!guardEditable()) return;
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
    if (!guardEditable()) return;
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
    if (!guardEditable()) return;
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
    if (squadSession && squadSession.mode === 'cloud' && firebaseUser) {
      saveArchiveRecordCloud(squadSession, record)
        .then(() => setCloudArchiveCount((c) => c + 1))
        .catch(() => {});
    }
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
        activeAccount={
          squadSession
            ? {
                id: squadSession.squadId,
                name: squadSession.squadName,
                handle: squadSession.displayName,
                avatar: squadSession.avatar,
                syncCode: squadSession.badgeCode,
                syncPass: '',
                createdAt: squadSession.createdAt,
                lastSyncedAt: squadSession.lastSyncedAt,
              }
            : activeAccount
        }
        onOpenAccount={() => setAccountOpen(true)}
        onOpenNames={() => {
          if (!guardEditable()) return;
          setNamesOpen(true);
        }}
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
        isViewer={isViewer}
        onUnlockViewer={() => {
          setSquadSession((prev) => (prev ? { ...prev, role: 'editor' } : prev));
          playSfx('tap', state.sfxEnabled);
          showToast('تم فتح التعديل على هذا الجهاز', 'ok');
        }}
      >
        {view === 'home' && (
          <HomeLounge
            state={state}
            table={activeTable}
            onNavigate={setView}
            onOpenNames={() => {
              if (!guardEditable()) return;
              setNamesOpen(true);
            }}
            onOpenCalc={() => setCalcOpen(true)}
          />
        )}

        {view === 'trix' && (
          <TrixView
            players={activeTable.players}
            teams={activeTable.teams}
            state={activeTable.trix}
            onUpdate={(trix) => updateActiveTable((tbl) => ({ ...tbl, trix }))}
            onOpenOrderModal={() => {
              if (!guardEditable()) return;
              const lockedCount = Object.values(activeTable.trix.lockedContracts).reduce(
                (sum, arr) => sum + arr.length,
                0,
              );
              if (activeTable.trix.history.length > 0 || lockedCount > 0) {
                showToast('ترتيب 7♥️ مقفل بعد تسجيل أول جولة', 'info');
                return;
              }
              setOrderOpen(true);
            }}
            onOpenAdjust={(playerIdx) => {
              if (!guardEditable()) return;
              setAdjustTarget({ game: 'trix', playerIdx });
            }}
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
            onOpenAdjust={(playerIdx) => {
              if (!guardEditable()) return;
              setAdjustTarget({ game: 'complex', playerIdx });
            }}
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
            onOpenAdjust={(playerIdx) => {
              if (!guardEditable()) return;
              setAdjustTarget({ game: 'syrian', playerIdx });
            }}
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

        {view === 'baloot' && (
          <BalootView
            state={state.baloot || createEmptyBalootState()}
            onUpdate={(baloot) => {
              if (!guardEditable()) return;
              setState((prev) => ({ ...prev, baloot }));
            }}
            onArchive={() => {
              if (!guardEditable()) return;
              const b = state.baloot || createEmptyBalootState();
              const winIdx = b.scores[0] >= b.scores[1] ? 0 : 1;
              const winnerName = b.teams[winIdx];
              const record: ArchiveRecord = {
                id: `arc_${Date.now()}`,
                game: 'baloot',
                table: state.activeTable,
                date: Date.now(),
                title: `${winnerName} يتصدر البلوت`,
                modeLabel: `هدف ${b.target || 152}`,
                participants: [...b.teams],
                scores: [...b.scores],
                winnerName,
                rounds: b.history.length,
                summary: `${b.teams[0]}: ${b.scores[0]} · ${b.teams[1]}: ${b.scores[1]}`,
              };
              setState((prev) => {
                const nextChamps = { ...prev.champions };
                const cur = nextChamps[winnerName] || { wins: 0, sheikhs: 0, trixFirst: 0, cleans: 0, sy45: 0 };
                cur.wins += 1;
                nextChamps[winnerName] = { ...cur };
                return { ...prev, archive: [record, ...prev.archive], champions: nextChamps };
              });
              if (squadSession && squadSession.mode === 'cloud' && firebaseUser) {
                saveArchiveRecordCloud(squadSession, record)
                  .then(() => setCloudArchiveCount((c) => c + 1))
                  .catch(() => {});
              }
              showToast('تمت أرشفة مباراة البلوت بنجاح', 'ok');
            }}
            onShare={async () => {
              const b = state.baloot || createEmptyBalootState();
              const ordered = b.scores[0] >= b.scores[1] ? [0, 1] : [1, 0];
              const dataUrl = await generateResultsCardDataUrl({
                title: 'نتائج البلوت',
                subtitle: `${state.sync.squadName || 'شِلّة بلس'} · ${b.history.length} صكة`,
                badgeText: `هدف ${b.target || 152}`,
                rows: ordered.map((idx, r) => ({
                  label: `#${r + 1} ${b.teams[idx]}`,
                  value: `${b.scores[idx]} نقطة`,
                  highlight: r === 0,
                })),
                footer: 'شِلّة بلس · حاسبة البلوت',
              });
              if (dataUrl) setPreview({ dataUrl, title: 'بطاقة نتائج البلوت' });
            }}
            onOpenWheelForLoser={(name) => {
              setWheelLoser(name);
              setView('wheel');
            }}
            sfxEnabled={state.sfxEnabled}
            onToast={showToast}
          />
        )}

        {view === 'free' && (
          <FreeCounterView
            state={state.freeCounter || createEmptyFreeCounterState(activeTable.players)}
            onUpdate={(freeCounter) => {
              if (!guardEditable()) return;
              setState((prev) => ({ ...prev, freeCounter }));
            }}
            onArchive={() => {
              if (!guardEditable()) return;
              const fc = state.freeCounter || createEmptyFreeCounterState(activeTable.players);
              const ranked = computeFreeStandings(fc.players, fc.scores, fc.winRule);
              const winnerName = ranked[0]?.name || fc.players[0];
              const record: ArchiveRecord = {
                id: `arc_${Date.now()}`,
                game: 'free',
                table: state.activeTable,
                date: Date.now(),
                title: `${winnerName} يتصدر ${fc.title || 'العدّاد الحر'}`,
                modeLabel: fc.winRule === 'high' ? 'الأعلى يفوز' : 'الأقل يفوز',
                participants: [...fc.players],
                scores: [...fc.scores],
                winnerName,
                rounds: fc.history.length,
                summary: fc.players.map((p, i) => `${p}: ${fc.scores[i] ?? 0}`).join(' · '),
              };
              setState((prev) => {
                const nextChamps = { ...prev.champions };
                const cur = nextChamps[winnerName] || { wins: 0, sheikhs: 0, trixFirst: 0, cleans: 0, sy45: 0 };
                cur.wins += 1;
                nextChamps[winnerName] = { ...cur };
                return { ...prev, archive: [record, ...prev.archive], champions: nextChamps };
              });
              if (squadSession && squadSession.mode === 'cloud' && firebaseUser) {
                saveArchiveRecordCloud(squadSession, record)
                  .then(() => setCloudArchiveCount((c) => c + 1))
                  .catch(() => {});
              }
              showToast('تمت أرشفة الجولة بنجاح', 'ok');
            }}
            onShare={async () => {
              const fc = state.freeCounter || createEmptyFreeCounterState(activeTable.players);
              const ranked = computeFreeStandings(fc.players, fc.scores, fc.winRule);
              const dataUrl = await generateResultsCardDataUrl({
                title: fc.title || 'عدّاد عام حر',
                subtitle: `${state.sync.squadName || 'شِلّة بلس'} · ${fc.history.length} حركة`,
                badgeText: fc.winRule === 'high' ? 'الأعلى يفوز' : 'الأقل يفوز',
                rows: ranked.map((r) => ({
                  label: `#${r.rank} ${r.name}`,
                  value: `${r.score} نقطة`,
                  highlight: r.rank === 1,
                  negative: r.score < 0,
                })),
                footer: 'شِلّة بلس · عدّاد الشلة الحر',
              });
              if (dataUrl) setPreview({ dataUrl, title: `بطاقة نتائج ${fc.title || 'العدّاد'}` });
            }}
            onOpenWheelForLoser={(name) => {
              setWheelLoser(name);
              setView('wheel');
            }}
            sfxEnabled={state.sfxEnabled}
            onToast={showToast}
          />
        )}

        {view === 'wheel' && (
          <PunishmentWheelView
            players={[...activeTable.players]}
            initialLoser={wheelLoser}
            punishments={state.punishments || DEFAULT_PUNISHMENTS}
            onUpdatePunishments={(punishments) => {
              if (!guardEditable()) return;
              setState((prev) => ({ ...prev, punishments }));
            }}
            sfxEnabled={state.sfxEnabled}
            onToast={showToast}
          />
        )}

        {view === 'night' && (
          <NightSummaryView
            archive={state.archive}
            squadName={state.sync.squadName || 'شِلّة بلس'}
            onOpenWheelForLoser={(name) => {
              setWheelLoser(name);
              setView('wheel');
            }}
            onOpenPreview={(dataUrl, title) => setPreview({ dataUrl, title })}
            onToast={showToast}
          />
        )}

        {view === 'tournament' && (
          <TournamentView
            tournament={state.tournament}
            defaultPlayers={activeTable.players}
            defaultTeams={activeTable.teams}
            isViewer={isViewer}
            sfxEnabled={state.sfxEnabled}
            onUpdate={(tournament) => {
              if (!guardEditable()) return;
              setState((prev) => ({ ...prev, tournament }));
            }}
            onToast={showToast}
          />
        )}

        {view === 'challenges' && (
          <ChallengesView
            players={activeTable.players}
            challenges={state.challenges}
            champions={state.champions}
            onToggleDone={(id, winner) => {
              if (!guardEditable()) return;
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
              }));
            }}
            onAddChallenge={(item) => {
              if (!guardEditable()) return;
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
            onDeleteChallenge={(id) => {
              if (!guardEditable()) return;
              setState((prev) => ({
                ...prev,
                challenges: prev.challenges.filter((c) => c.id !== id),
              }));
            }}
          />
        )}

        {view === 'draw' && (
          <DrawView
            draw={state.draw}
            onUpdateDraw={(draw) => {
              if (!guardEditable()) return;
              setState((prev) => ({ ...prev, draw }));
            }}
            onApplyToTable={(slot, players) => {
              if (!guardEditable()) return;
              setState((prev) => {
                const prevTable = prev.tables[slot];
                const nextTeams = syncAutoTeamNames(players, prevTable.teams, prevTable.players);
                const fc = prev.freeCounter || createEmptyFreeCounterState(prevTable.players);
                return {
                  ...prev,
                  activeTable: slot,
                  tables: {
                    ...prev.tables,
                    [slot]: {
                      ...prevTable,
                      players,
                      teams: nextTeams,
                    },
                  },
                  freeCounter: {
                    ...fc,
                    players: syncFreeCounterPlayers(fc.players, prevTable.players, players),
                  },
                };
              });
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
              setState((prev) => {
                const prevTable = prev.tables[prev.activeTable];
                const fc = prev.freeCounter || createEmptyFreeCounterState(prevTable.players);
                const b = prev.baloot || createEmptyBalootState();
                return {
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
                      ...prevTable,
                      players: profile.players,
                      teams: profile.teams,
                    },
                  },
                  freeCounter: {
                    ...fc,
                    players: syncFreeCounterPlayers(fc.players, prevTable.players, profile.players),
                  },
                  baloot: {
                    ...b,
                    teams: syncBalootTeams(b.teams, prevTable.teams, profile.teams),
                  },
                };
              });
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
            onDeleteArchive={(id) => {
              if (!guardEditable()) return;
              setState((prev) => ({ ...prev, archive: prev.archive.filter((a) => a.id !== id) }));
              if (squadSession && squadSession.mode === 'cloud' && firebaseUser) {
                deleteArchiveRecordCloud(squadSession, id).catch(() => {});
              }
            }}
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
              if (!guardEditable()) return;
              const newDebt = { ...debt, id: `dbt_${Date.now()}`, createdAt: Date.now(), settled: false };
              setState((prev) => ({
                ...prev,
                debts: [newDebt, ...prev.debts],
              }));
              if (squadSession && squadSession.mode === 'cloud' && firebaseUser) {
                saveDebtRecordCloud(squadSession, newDebt).catch(() => {});
              }
              showToast('تمت إضافة العزيمة إلى السجل', 'ok');
            }}
            onToggleDebt={(id) => {
              if (!guardEditable()) return;
              setState((prev) => {
                const nextDebts = prev.debts.map((d) => (d.id === id ? { ...d, settled: !d.settled } : d));
                const changed = nextDebts.find((d) => d.id === id);
                if (changed && squadSession && squadSession.mode === 'cloud' && firebaseUser) {
                  saveDebtRecordCloud(squadSession, changed).catch(() => {});
                }
                return { ...prev, debts: nextDebts };
              });
            }}
            onDeleteDebt={(id) => {
              if (!guardEditable()) return;
              setState((prev) => ({ ...prev, debts: prev.debts.filter((d) => d.id !== id) }));
              if (squadSession && squadSession.mode === 'cloud' && firebaseUser) {
                deleteDebtRecordCloud(squadSession, id).catch(() => {});
              }
            }}
            onImportBackup={(data) => {
              if (!guardEditable()) return;
              setState((prev) => ({
                ...prev,
                ...data,
                tables: data.tables ? { ...prev.tables, ...data.tables } : prev.tables,
              }));
            }}
            onResetTables={() => {
              if (!guardEditable()) return;
              setState((prev) => ({
                ...prev,
                tables: {
                  table1: {
                    ...prev.tables.table1,
                    trix: createEmptyTrixState(),
                    complex: createEmptyComplexState(),
                    syrian: createEmptySyrianState(),
                    classic: createEmptyClassicState(),
                  },
                  table2: {
                    ...prev.tables.table2,
                    trix: createEmptyTrixState(),
                    complex: createEmptyComplexState(),
                    syrian: createEmptySyrianState(),
                    classic: createEmptyClassicState(),
                  },
                },
                baloot: createEmptyBalootState(),
                freeCounter: createEmptyFreeCounterState(prev.tables[prev.activeTable].players),
              }));
              playSfx('undo', state.sfxEnabled);
              showToast('تم بدء سهرة جديدة وتصفير الطاولات — الأرشيف محفوظ!', 'ok');
            }}
            onClearLocalArchive={() => {
              if (!guardEditable()) return;
              setState((prev) => ({ ...prev, archive: [] }));
              playSfx('undo', state.sfxEnabled);
              showToast('تم مسح الأرشيف المحلي بنجاح', 'info');
            }}
            onFactoryReset={() => {
              if (!guardEditable()) return;
              const fresh = createInitialAppState();
              setState((prev) => ({
                ...fresh,
                theme: prev.theme,
                palette: prev.palette,
                sfxEnabled: prev.sfxEnabled,
              }));
              playSfx('undo', state.sfxEnabled);
              showToast('تمت إعادة ضبط التطبيق للحالة الافتراضية', 'info');
            }}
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
          if (!guardEditable()) return;
          setState((prev) => {
            const slot = prev.activeTable;
            const prevTable = prev.tables[slot];
            const syncedTeams = syncAutoTeamNames(players, teams, prevTable.players);
            const fc = prev.freeCounter || createEmptyFreeCounterState(prevTable.players);
            const b = prev.baloot || createEmptyBalootState();
            return {
              ...prev,
              tables: {
                ...prev.tables,
                [slot]: { ...prevTable, players, teams: syncedTeams },
              },
              freeCounter: {
                ...fc,
                players: syncFreeCounterPlayers(fc.players, prevTable.players, players),
              },
              baloot: {
                ...b,
                teams: syncBalootTeams(b.teams, prevTable.teams, syncedTeams),
              },
            };
          });
          showToast('تم تحديث الأسماء في كل الألعاب', 'ok');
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
          if (!guardEditable()) return;
          setState((prev) => {
            const slot = prev.activeTable;
            const prevTable = prev.tables[slot];
            const fc = prev.freeCounter || createEmptyFreeCounterState(prevTable.players);
            const b = prev.baloot || createEmptyBalootState();
            return {
              ...prev,
              tables: {
                ...prev.tables,
                [slot]: { ...prevTable, players: profile.players, teams: profile.teams },
              },
              freeCounter: {
                ...fc,
                players: syncFreeCounterPlayers(fc.players, prevTable.players, profile.players),
              },
              baloot: {
                ...b,
                teams: syncBalootTeams(b.teams, prevTable.teams, profile.teams),
              },
            };
          });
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
          const lockedCount = Object.values(activeTable.trix.lockedContracts).reduce(
            (sum, arr) => sum + arr.length,
            0,
          );
          if (activeTable.trix.history.length > 0 || lockedCount > 0) {
            showToast('لا يمكن تعديل ترتيب الممالك بعد تسجيل أول جولة', 'err');
            return;
          }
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
        appState={state}
        squadSession={squadSession}
        authReady={authReady}
        autoSyncState={autoSyncState}
        lastAutoSyncAt={lastAutoSyncAt}
        lastUpdatedBy={lastUpdatedBy}
        cloudArchiveCount={cloudArchiveCount}
        initialInvite={initialInvite}
        onClearInitialInvite={() => setInitialInvite(null)}
        onSquadAuthenticated={({ session, nextState, archiveCount, updatedBy }) => {
          squadRevRef.current = session.rev || 1;
          setSquadSession(session);
          if (typeof archiveCount === 'number') setCloudArchiveCount(archiveCount);
          if (updatedBy) setLastUpdatedBy(updatedBy);
          setLastAutoSyncAt(session.lastSyncedAt);
          setAutoSyncState(session.mode === 'cloud' ? 'synced' : 'idle');
          const targetState = nextState || state;
          skipNextAutoPushRef.current = true;
          lastCloudFingerprintRef.current = computeLiveFingerprint({
            squadName: session.squadName,
            activeTable: targetState.activeTable,
            tables: targetState.tables,
            challenges: targetState.challenges,
            champions: targetState.champions,
            draw: targetState.draw,
            tournament: targetState.tournament,
          });
          if (nextState) {
            setState(nextState);
          } else {
            setState((prev) => ({
              ...prev,
              sync: { ...prev.sync, squadName: session.squadName, myName: session.displayName },
            }));
          }
          encryptJsonWithKey(session.vaultKey, buildLiveSquadPayload(session.squadName, targetState))
            .then((env) => saveLocalEncryptedVault(session.squadId, env))
            .catch(() => {});
        }}
        onToggleRole={(nextRole) => {
          setSquadSession((prev) => (prev ? { ...prev, role: nextRole } : prev));
          playSfx('tap', state.sfxEnabled);
          showToast(
            nextRole === 'viewer'
              ? 'تم تفعيل وضع المشاهد فقط — التعديل مقفل'
              : 'تم فتح التعديل على هذا الجهاز',
            'info',
          );
        }}
        onSquadSignOut={() => {
          setSquadSession(null);
          setCloudArchiveCount(0);
          setLastUpdatedBy('');
          setAutoSyncState('idle');
          lastCloudFingerprintRef.current = '';
        }}
        onMergeArchivePage={(records) => {
          setState((prev) => {
            const byId = new Map<string, ArchiveRecord>();
            for (const r of prev.archive) byId.set(r.id, r);
            for (const r of records) byId.set(r.id, r);
            const merged = Array.from(byId.values()).sort((a, b) => (b.date || 0) - (a.date || 0));
            return { ...prev, archive: merged };
          });
        }}
        onUpdateAccountProfile={(nextDisplayName, nextAvatar) => {
          setSquadSession((prev) =>
            prev ? { ...prev, displayName: nextDisplayName.slice(0, 40), avatar: nextAvatar } : prev,
          );
          setState((prev) => ({
            ...prev,
            sync: { ...prev.sync, myName: nextDisplayName.slice(0, 40) },
          }));
        }}
        onImportBackup={(acc, importedState) => {
          setState(importedState);
          saveAccountStateSnapshot(acc.id, importedState);
          setAccountsStore((prev) => {
            const exists = prev.accounts.some((a) => a.id === acc.id || a.syncCode === acc.syncCode);
            const nextAccounts = exists
              ? prev.accounts.map((a) => (a.id === acc.id || a.syncCode === acc.syncCode ? acc : a))
              : [acc, ...prev.accounts];
            return { activeAccountId: acc.id, accounts: nextAccounts };
          });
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
