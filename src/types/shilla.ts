export type GameMode = 'individual' | 'teams';
export type TableSlot = 'table1' | 'table2';
export type GameKey = 'trix' | 'complex' | 'syrian' | 'classic';
export type ArchiveGameKey = GameKey | 'baloot' | 'free';
export type ClassicRuleMode = 'official' | 'custom50' | 'both';
export type SelfDoubleRule = 'net' | 'full';
export type TrixContract = 'sheikh' | 'banat' | 'dinari' | 'latoosh' | 'trix';
export type ComplexContract = 'complexAll' | 'trix';
export type ThemeMode = 'dark' | 'light';
export type ThemePalette = 'emerald' | 'ruby' | 'sapphire' | 'amoled';
export type AccountAvatarId = 'spade' | 'heart' | 'diamond' | 'club' | 'crown' | 'gem';

export interface UserAccount {
  id: string;
  name: string;
  handle: string;
  avatar: AccountAvatarId;
  syncCode: string;
  syncPass: string;
  createdAt: number;
  lastSyncedAt: number | null;
}

export type AppView =
  | 'home'
  | 'trix'
  | 'complex'
  | 'syrian'
  | 'classic'
  | 'baloot'
  | 'free'
  | 'tournament'
  | 'wheel'
  | 'night'
  | 'challenges'
  | 'draw'
  | 'sync'
  | 'archive';

export interface HistoryEntry {
  id: string;
  timestamp: number;
  label: string;
  kingdomOwner?: number;
  kingdomIndex?: number;
  contract?: string;
  deltas: number[];
  snapshot: unknown;
  isBreak?: boolean;
  isAdjust?: boolean;
  note?: string;
}

export interface TrixState {
  started: boolean;
  mode: GameMode;
  selfDoubleRule: SelfDoubleRule;
  breakPenalty: boolean;
  kingdomOrder: number[];
  currentKingdomIdx: number;
  lockedContracts: Record<number, TrixContract[]>;
  scores: [number, number, number, number];
  history: HistoryEntry[];
  finished: boolean;
}

export interface ComplexState {
  started: boolean;
  mode: GameMode;
  selfDoubleRule: SelfDoubleRule;
  breakPenalty: boolean;
  kingdomOrder: number[];
  currentKingdomIdx: number;
  lockedContracts: Record<number, ComplexContract[]>;
  scores: [number, number, number, number];
  history: HistoryEntry[];
  finished: boolean;
}

export interface SyrianState {
  started: boolean;
  target: number;
  scores: [number, number, number, number];
  history: HistoryEntry[];
  winnerTeam: number | null;
}

export interface ClassicState {
  started: boolean;
  target: 31 | 61;
  ruleMode: ClassicRuleMode;
  scores: [number, number];
  history: HistoryEntry[];
  winnerTeam: number | null;
}

export interface TableState {
  players: [string, string, string, string];
  teams: [string, string];
  trix: TrixState;
  complex: ComplexState;
  syrian: SyrianState;
  classic: ClassicState;
}

export interface ChallengeItem {
  id: string;
  title: string;
  description: string;
  reward: string;
  kind: 'auto' | 'manual';
  done: boolean;
  winner?: string;
  completedAt?: number;
  custom?: boolean;
}

export interface ArchiveRecord {
  id: string;
  game: ArchiveGameKey;
  table: TableSlot;
  date: number;
  title: string;
  modeLabel: string;
  participants: string[];
  scores: number[];
  winnerName: string;
  rounds: number;
  summary: string;
  notes?: string;
  paid?: boolean;
}

export interface DebtItem {
  id: string;
  from: string;
  to: string;
  item: string;
  amount: string;
  settled: boolean;
  createdAt: number;
}

export interface SavedSquadProfile {
  id: string;
  name: string;
  code: string;
  pass: string;
  playerName: string;
  players: [string, string, string, string];
  teams: [string, string];
  updatedAt: number;
}

export interface SyncSettings {
  squadName: string;
  squadCode: string;
  squadPass: string;
  myName: string;
  autoPush: boolean;
  lastCursor: string;
  lastSyncAt: number | null;
}

export interface DrawPoolState {
  pool: string[];
  lastSelected: string[];
  lastReserve: string[];
  lastTeams: [[string, string], [string, string]] | null;
  history: Array<{
    id: string;
    date: number;
    kind: 'teams4' | 'pool8';
    selected: string[];
    reserve: string[];
    teams?: [[string, string], [string, string]];
  }>;
}

export type TournamentFormat = 'league' | 'knockout';

export interface TournamentMatch {
  id: string;
  round: number;
  roundLabel: string;
  slotIndex: number;
  a: string | null;
  b: string | null;
  scoreA: number | null;
  scoreB: number | null;
  winner: string | null;
  done: boolean;
  nextMatchId?: string;
  nextSlot?: 0 | 1;
}

export interface TournamentState {
  id: string;
  title: string;
  gameLabel: string;
  format: TournamentFormat;
  participants: string[];
  matches: TournamentMatch[];
  champion: string | null;
  createdAt: number;
  finishedAt: number | null;
}

export type BalootMode = 'sun' | 'hokm';
export type BalootMult = 'normal' | 'double' | 'triple' | 'four' | 'gahwa';

export interface BalootState {
  started: boolean;
  target: number;
  teams: [string, string];
  scores: [number, number];
  history: HistoryEntry[];
  winnerTeam: 0 | 1 | null;
}

export interface FreeCounterState {
  title: string;
  players: string[];
  scores: number[];
  winRule: 'high' | 'low';
  target: number | null;
  history: HistoryEntry[];
}

export interface ShillaAppState {
  version: string;
  theme: ThemeMode;
  palette: ThemePalette;
  sfxEnabled: boolean;
  activeTable: TableSlot;
  tables: Record<TableSlot, TableState>;
  challenges: ChallengeItem[];
  champions: Record<string, { wins: number; sheikhs: number; trixFirst: number; cleans: number; sy45: number }>;
  archive: ArchiveRecord[];
  debts: DebtItem[];
  sync: SyncSettings;
  savedProfiles: SavedSquadProfile[];
  draw: DrawPoolState;
  tournament?: TournamentState | null;
  baloot?: BalootState;
  freeCounter?: FreeCounterState;
  punishments?: string[];
  wakeLockEnabled: boolean;
}

export interface QrPayloadV2 {
  v: 2;
  code: string;
  pass: string;
  slot: TableSlot;
  players: [string, string, string, string];
  teams: [string, string];
  trixMode: GameMode;
  complexMode: GameMode;
  classicTarget: 31 | 61;
  classicRuleMode: ClassicRuleMode;
  tx: [number, number, number, number];
  cx: [number, number, number, number];
  sy: [number, number, number, number];
  cl: [number, number];
}

export interface RemoteRoomSnapshot {
  msgId?: string;
  clientId?: string;
  sender: string;
  slot: TableSlot;
  sentAt: number;
  players: [string, string, string, string];
  teams: [string, string];
  tx: [number, number, number, number];
  cx: [number, number, number, number];
  sy: [number, number, number, number];
  cl: [number, number];
  trixMode: GameMode;
  complexMode: GameMode;
  classicTarget: 31 | 61;
  classicRuleMode: ClassicRuleMode;
  summary: string;
}

export interface TrackItem {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  addedAt: number;
  source: 'local' | 'bundled' | 'remote';
  url?: string;
}

export const APP_VERSION = '17.0.0';
export const APP_ID = 'com.techzone.shillaplus';

export const DEFAULT_CHALLENGES: ChallengeItem[] = [
  {
    id: 'ch_sheikh',
    title: 'قناص شيخ الكبة',
    description: 'دبّل شيخ الكبة وخلّي الخصم ياكله (+75).',
    reward: 'شاورما عربي',
    kind: 'auto',
    done: false,
  },
  {
    id: 'ch_clean',
    title: 'الشباك النظيفة',
    description: 'اطلع بصفر ديناري أو صفر لطوش بجولة كاملة.',
    reward: 'كولا / قهوة',
    kind: 'auto',
    done: false,
  },
  {
    id: 'ch_trix1',
    title: 'ملك التركس',
    description: 'انهِ جولة التركس بالمركز الأول (+200).',
    reward: 'تاج الجلسة',
    kind: 'auto',
    done: false,
  },
  {
    id: 'ch_sy45',
    title: 'فوق الـ 45',
    description: 'وصل لمجموع 45 نقطة أو أكثر بطرنيب سوري 41.',
    reward: 'إعفاء من الخلط',
    kind: 'auto',
    done: false,
  },
  {
    id: 'ch_kaboot',
    title: 'الكابوت الأسطوري',
    description: 'جيب كل الأكلات (13 أو 14) بجولة طرنيب.',
    reward: 'عشوة للشلة',
    kind: 'manual',
    done: false,
  },
  {
    id: 'ch_comeback',
    title: 'الريمونتادا',
    description: 'اقلب النتيجة من المركز الأخير إلى الأول.',
    reward: 'لقب الحريف',
    kind: 'manual',
    done: false,
  },
];

export function createEmptyTrixState(): TrixState {
  return {
    started: false,
    mode: 'individual',
    selfDoubleRule: 'full',
    breakPenalty: true,
    kingdomOrder: [0, 1, 2, 3],
    currentKingdomIdx: 0,
    lockedContracts: { 0: [], 1: [], 2: [], 3: [] },
    scores: [0, 0, 0, 0],
    history: [],
    finished: false,
  };
}

export function createEmptyComplexState(): ComplexState {
  return {
    started: false,
    mode: 'individual',
    selfDoubleRule: 'full',
    breakPenalty: true,
    kingdomOrder: [0, 1, 2, 3],
    currentKingdomIdx: 0,
    lockedContracts: { 0: [], 1: [], 2: [], 3: [] },
    scores: [0, 0, 0, 0],
    history: [],
    finished: false,
  };
}

export function createEmptySyrianState(): SyrianState {
  return {
    started: false,
    target: 41,
    scores: [0, 0, 0, 0],
    history: [],
    winnerTeam: null,
  };
}

export function createEmptyClassicState(): ClassicState {
  return {
    started: false,
    target: 31,
    ruleMode: 'official',
    scores: [0, 0],
    history: [],
    winnerTeam: null,
  };
}

export function createDefaultTable(slot: TableSlot): TableState {
  const players: [string, string, string, string] =
    slot === 'table1'
      ? ['أحمد', 'خالد', 'عمر', 'يوسف']
      : ['رامي', 'سامر', 'طارق', 'زيد'];
  const teams: [string, string] =
    slot === 'table1' ? ['فريق أ (أحمد وخالد)', 'فريق ب (عمر ويوسف)'] : ['فريق 1', 'فريق 2'];
  return {
    players,
    teams,
    trix: createEmptyTrixState(),
    complex: createEmptyComplexState(),
    syrian: createEmptySyrianState(),
    classic: createEmptyClassicState(),
  };
}

export function createInitialAppState(): ShillaAppState {
  const code = 'SHL-' + Math.floor(1000 + Math.random() * 9000);
  return {
    version: APP_VERSION,
    theme: 'dark',
    palette: 'emerald',
    sfxEnabled: true,
    activeTable: 'table1',
    tables: {
      table1: createDefaultTable('table1'),
      table2: createDefaultTable('table2'),
    },
    challenges: DEFAULT_CHALLENGES.map((c) => ({ ...c })),
    champions: {},
    archive: [],
    debts: [],
    sync: {
      squadName: 'شلة السهرة',
      squadCode: code,
      squadPass: '',
      myName: 'أحمد',
      autoPush: false,
      lastCursor: '',
      lastSyncAt: null,
    },
    savedProfiles: [],
    draw: {
      pool: ['أحمد', 'خالد', 'عمر', 'يوسف', '', '', '', ''],
      lastSelected: [],
      lastReserve: [],
      lastTeams: null,
      history: [],
    },
    wakeLockEnabled: false,
  };
}
