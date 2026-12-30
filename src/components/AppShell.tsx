import React from 'react';
import {
  Dices,
  Moon,
  Music2,
  Sun,
  Calculator,
  Trophy,
  Users,
  Timer,
  Eye,
  Club,
  Volume2,
  VolumeX,
  UserCircle2,
  Swords,
  Sparkles,
  MoonStar,
  Hash,
  Layers,
} from 'lucide-react';
import type { AppView, TableSlot, ThemeMode, UserAccount } from '../types/shilla';
import { AmbientBackground } from './AmbientBackground';
import { PWAInstallButton } from './PWAControls';
import {
  AccountAvatarGlyph,
  LuxuryArchiveIcon,
  LuxuryComplexIcon,
  LuxuryCrownIcon,
  LuxuryDiamondIcon,
  LuxuryHeartIcon,
  LuxuryLoungeIcon,
  LuxurySpadeIcon,
  LuxurySvgDefs,
  LuxurySyncIcon,
} from './LuxuryIcons';

interface AppShellProps {
  view: AppView;
  onNavigate: (view: AppView) => void;
  activeTable: TableSlot;
  onTableChange: (slot: TableSlot) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  syncStatus: 'connecting' | 'connected' | 'offline';
  squadName: string;
  activeAccount: UserAccount | null;
  onOpenAccount: () => void;
  onOpenNames: () => void;
  onOpenCalc: () => void;
  onOpenMusic: () => void;
  isMusicPlaying: boolean;
  timerSeconds: number | null;
  onToggleTimer: () => void;
  wakeLockActive: boolean;
  onToggleWakeLock: () => void;
  sfxEnabled: boolean;
  onToggleSfx: () => void;
  isViewer?: boolean;
  onUnlockViewer?: () => void;
  children: React.ReactNode;
}

const SIDEBAR_ITEMS: Array<{
  id: AppView;
  label: string;
  group: 'main' | 'games' | 'squad';
  renderIcon: (active: boolean) => React.ReactNode;
  activeClass: string;
}> = [
  { id: 'home', label: 'الصالة الرئيسية', group: 'main', renderIcon: (a) => <LuxuryLoungeIcon active={a} className="w-5 h-5" />, activeClass: 'bg-[var(--accent-gold-soft)] text-[var(--accent-gold)] border-[var(--border-strong)]' },
  { id: 'trix', label: 'تركس عادي', group: 'games', renderIcon: (a) => <LuxurySpadeIcon active={a} className="w-5 h-5" />, activeClass: 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] border-[var(--accent-emerald)]/30' },
  { id: 'complex', label: 'تركس كمبلكس', group: 'games', renderIcon: () => <LuxuryComplexIcon className="w-5 h-5" />, activeClass: 'bg-[var(--accent-gold-soft)] text-[var(--accent-gold)] border-[var(--border-strong)]' },
  { id: 'syrian', label: 'طرنيب سوري 41', group: 'games', renderIcon: () => <LuxuryHeartIcon className="w-5 h-5" />, activeClass: 'bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] border-[var(--accent-rose)]/30' },
  { id: 'classic', label: 'طرنيب عادي', group: 'games', renderIcon: () => <LuxuryDiamondIcon className="w-5 h-5" />, activeClass: 'bg-[var(--accent-sky-soft)] text-[var(--accent-sky)] border-[var(--accent-sky)]/30' },
  { id: 'baloot', label: 'حاسبة البلوت', group: 'games', renderIcon: () => <Layers className="w-4 h-4 text-[#c084fc]" />, activeClass: 'bg-[var(--accent-amethyst-soft)] text-[var(--accent-amethyst)] border-[var(--accent-amethyst)]/30' },
  { id: 'free', label: 'عدّاد عام حر', group: 'games', renderIcon: () => <Hash className="w-4 h-4 text-[#34d399]" />, activeClass: 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] border-[var(--accent-emerald)]/30' },
  { id: 'tournament', label: 'الدوري والبطولة', group: 'squad', renderIcon: () => <Swords className="w-4 h-4 text-[#e8b84b]" />, activeClass: 'bg-[var(--accent-gold-soft)] text-[var(--accent-gold)] border-[var(--border-strong)]' },
  { id: 'wheel', label: 'عجلة الأحكام', group: 'squad', renderIcon: () => <Sparkles className="w-4 h-4 text-[#fb7185]" />, activeClass: 'bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] border-[var(--accent-rose)]/30' },
  { id: 'night', label: 'ملخص السهرة', group: 'squad', renderIcon: () => <MoonStar className="w-4 h-4 text-[#f5d37d]" />, activeClass: 'bg-[var(--accent-gold-soft)] text-[var(--accent-gold)] border-[var(--border-strong)]' },
  { id: 'challenges', label: 'التحديات والأبطال', group: 'squad', renderIcon: () => <Trophy className="w-4 h-4 text-[#e8b84b]" />, activeClass: 'bg-[var(--accent-gold-soft)] text-[var(--accent-gold)] border-[var(--border-strong)]' },
  { id: 'draw', label: 'القرعة العشوائية', group: 'squad', renderIcon: () => <Dices className="w-4 h-4 text-[#e8b84b]" />, activeClass: 'bg-[var(--accent-amethyst-soft)] text-[var(--accent-amethyst)] border-[var(--accent-amethyst)]/25' },
  { id: 'sync', label: 'المزامنة و QR', group: 'squad', renderIcon: (a) => <LuxurySyncIcon active={a} className="w-5 h-5" />, activeClass: 'bg-[var(--accent-sky-soft)] text-[var(--accent-sky)] border-[var(--accent-sky)]/25' },
  { id: 'archive', label: 'الأرشيف والإعدادات', group: 'squad', renderIcon: (a) => <LuxuryArchiveIcon active={a} className="w-5 h-5" />, activeClass: 'bg-[var(--accent-amethyst-soft)] text-[var(--accent-amethyst)] border-[var(--accent-amethyst)]/25' },
];

const MOBILE_TABS: Array<{
  id: AppView;
  label: string;
  renderIcon: (active: boolean) => React.ReactNode;
}> = [
  { id: 'home', label: 'الصالة', renderIcon: (a) => <LuxuryLoungeIcon active={a} className="w-[23px] h-[23px]" /> },
  { id: 'trix', label: 'تركس', renderIcon: (a) => <LuxurySpadeIcon active={a} className="w-[23px] h-[23px]" /> },
  { id: 'syrian', label: 'طرنيب', renderIcon: (a) => <LuxuryCrownIcon active={a} className="w-[24px] h-[24px]" /> },
  { id: 'sync', label: 'الغرفة', renderIcon: (a) => <LuxurySyncIcon active={a} className="w-[23px] h-[23px]" /> },
  { id: 'archive', label: 'الأرشيف', renderIcon: (a) => <LuxuryArchiveIcon active={a} className="w-[23px] h-[23px]" /> },
];

export function AppShell({
  view,
  onNavigate,
  activeTable,
  onTableChange,
  theme,
  onToggleTheme,
  syncStatus,
  squadName,
  activeAccount,
  onOpenAccount,
  onOpenNames,
  onOpenCalc,
  onOpenMusic,
  isMusicPlaying,
  timerSeconds,
  onToggleTimer,
  wakeLockActive,
  onToggleWakeLock,
  sfxEnabled,
  onToggleSfx,
  isViewer = false,
  onUnlockViewer,
  children,
}: AppShellProps) {
  const isTarneebActive = view === 'syrian' || view === 'classic';
  const isTrixActive = view === 'trix' || view === 'complex';

  return (
    <div className="relative isolate min-h-screen flex bg-transparent text-[var(--ink-primary)] transition-colors duration-300">
      <LuxurySvgDefs />
      <AmbientBackground />
      {/* Desktop Frosted Glass Sidebar — Deep Emerald to Royal Burgundy Velvet */}
      <aside className="sidebar-glass hidden lg:flex flex-col w-64 shrink-0 border-l border-[#e8b84b]/18 sticky top-0 h-screen z-10">
        <div className="p-5 flex items-center gap-3 border-b border-[var(--border-hairline)]">
          <img
            src={`${import.meta.env.BASE_URL}icons/icon-192.png`}
            alt="شِلّة بلس"
            className="w-11 h-11 rounded-2xl object-cover shadow-md"
          />
          <div className="min-w-0">
            <div className="font-display font-extrabold text-base tracking-tight truncate">
              شِلّة بلس
            </div>
            <div className="text-xs text-[var(--ink-muted)] truncate flex items-center gap-1.5">
              {syncStatus === 'connected' && (
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500" />
              )}
              <span>{squadName || 'شلة السهرة'}</span>
            </div>
          </div>
        </div>

        {/* Table switcher */}
        <div className="px-4 pt-4">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
            {(['table1', 'table2'] as TableSlot[]).map((slot) => {
              const active = activeTable === slot;
              return (
                <button
                  key={slot}
                  type="button"
                  onClick={() => onTableChange(slot)}
                  className={`h-9 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] shadow-sm'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {slot === 'table1' ? 'طاولة 1' : 'طاولة 2'}
                </button>
              );
            })}
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          <div>
            {SIDEBAR_ITEMS.filter((i) => i.group === 'main').map((item) => (
              <SidebarButton
                key={item.id}
                item={item}
                active={view === item.id}
                onClick={() => onNavigate(item.id)}
              />
            ))}
          </div>

          <div>
            <div className="px-3 mb-2 text-[11px] font-semibold text-[var(--ink-muted)]">
              الألعاب
            </div>
            <div className="space-y-0.5">
              {SIDEBAR_ITEMS.filter((i) => i.group === 'games').map((item) => (
                <SidebarButton
                  key={item.id}
                  item={item}
                  active={view === item.id}
                  onClick={() => onNavigate(item.id)}
                />
              ))}
            </div>
          </div>

          <div>
            <div className="px-3 mb-2 text-[11px] font-semibold text-[var(--ink-muted)]">
              أدوات الشلة
            </div>
            <div className="space-y-0.5">
              {SIDEBAR_ITEMS.filter((i) => i.group === 'squad').map((item) => (
                <SidebarButton
                  key={item.id}
                  item={item}
                  active={view === item.id}
                  onClick={() => onNavigate(item.id)}
                />
              ))}
            </div>
          </div>
        </nav>

        {/* Bottom quick tools — Account card + calm glass */}
        <div className="p-3 border-t border-[var(--border-hairline)] space-y-2">
          <button
            type="button"
            onClick={onOpenAccount}
            className="w-full p-2 rounded-2xl bg-gradient-to-l from-[#3a0d1c]/70 via-[#171210]/70 to-[#0a3024]/70 border border-[#e8b84b]/30 hover:border-[#e8b84b]/55 flex items-center gap-2.5 text-right transition cursor-pointer"
          >
            <AccountAvatarGlyph avatar={activeAccount?.avatar || 'crown'} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-[#f4ead2] truncate">
                {activeAccount ? activeAccount.name : 'إنشاء حساب'}
              </div>
              <div className="text-[10px] text-[#e8b84b]/85 truncate num">
                {activeAccount ? activeAccount.syncCode : 'مزامنة بين أجهزتك'}
              </div>
            </div>
          </button>
          <PWAInstallButton compact className="w-full" />
          <div className="grid grid-cols-5 gap-1.5">
            <button
              type="button"
              onClick={onOpenNames}
              title="أسماء اللاعبين"
              aria-label="تعديل أسماء اللاعبين"
              className="h-9 rounded-xl flex items-center justify-center bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
            >
              <Users className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenCalc}
              title="الحاسبة"
              aria-label="فتح الحاسبة"
              className="h-9 rounded-xl flex items-center justify-center bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
            >
              <Calculator className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenMusic}
              title="مشغل الموسيقى"
              aria-label="فتح مشغل الموسيقى"
              className={`h-9 rounded-xl flex items-center justify-center border transition-colors cursor-pointer ${
                isMusicPlaying
                  ? 'bg-[var(--accent-gold-soft)] border-[var(--border-strong)] text-[var(--accent-gold)]'
                  : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Music2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleSfx}
              title={sfxEnabled ? 'كتم المؤثرات الصوتية' : 'تفعيل المؤثرات الصوتية'}
              aria-label={sfxEnabled ? 'كتم المؤثرات الصوتية' : 'تفعيل المؤثرات الصوتية'}
              className={`h-9 rounded-xl flex items-center justify-center border transition-colors cursor-pointer ${
                sfxEnabled
                  ? 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--accent-emerald)]'
                  : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-muted)]'
              }`}
            >
              {sfxEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}
              aria-label={theme === 'dark' ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي'}
              className="h-9 rounded-xl flex items-center justify-center bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col">
        {/* Compact Distinctive Emerald-Sapphire Glass Top Bar */}
        <header className="topbar-glass sticky top-0 z-30 h-14 px-3 sm:px-5 lg:px-7 flex items-center justify-between gap-2">
          {/* Brand / Back / Title */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="lg:hidden flex items-center gap-2 min-w-0 cursor-pointer"
            >
              <img
                src={`${import.meta.env.BASE_URL}icons/icon-192.png`}
                alt="شِلّة بلس"
                className="w-8 h-8 rounded-xl object-cover shrink-0"
              />
              <span className="font-display font-bold text-sm whitespace-nowrap">
                {view === 'home' ? 'شِلّة بلس' : getViewTitle(view)}
              </span>
            </button>
            <div className="hidden lg:flex items-center gap-2 text-sm min-w-0">
              <span className="font-display font-bold text-[var(--ink-primary)] truncate">
                {getViewTitle(view)}
              </span>
              <span className="text-[var(--ink-muted)]">·</span>
              <span className="text-xs text-[var(--ink-secondary)] whitespace-nowrap">
                {activeTable === 'table1' ? 'الطاولة 1' : 'الطاولة 2'}
              </span>
            </div>
          </div>

          {/* Quiet, cohesive monochrome controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Mobile table toggle */}
            <button
              type="button"
              onClick={() => onTableChange(activeTable === 'table1' ? 'table2' : 'table1')}
              className="lg:hidden h-8.5 px-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] whitespace-nowrap cursor-pointer"
              aria-label="تبديل الطاولة"
            >
              {activeTable === 'table1' ? 'ط1' : 'ط2'}
            </button>

            <button
              type="button"
              onClick={onToggleTimer}
              className={`h-8.5 px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                timerSeconds !== null
                  ? 'bg-[var(--accent-rose-soft)] border-[var(--accent-rose)]/40 text-[var(--accent-rose)]'
                  : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
              aria-label="مؤقت الدور 30 ثانية"
            >
              <Timer className="w-3.5 h-3.5" />
              <span className="num text-[11px]">{timerSeconds !== null ? `${timerSeconds}s` : '30s'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleWakeLock}
              className={`hidden sm:flex h-8.5 w-8.5 rounded-xl border items-center justify-center cursor-pointer transition-colors ${
                wakeLockActive
                  ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)]/35 text-[var(--accent-emerald)]'
                  : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
              title="إبقاء الشاشة مضاءة"
              aria-label="إبقاء الشاشة مضاءة"
            >
              <Eye className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onOpenNames}
              className="hidden sm:flex h-8.5 px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-xs font-semibold text-[var(--ink-primary)] items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Users className="w-3.5 h-3.5 text-[var(--accent-gold)]" />
              <span>الأسماء</span>
            </button>

            <button
              type="button"
              onClick={onOpenAccount}
              aria-label={activeAccount ? `حساب ${activeAccount.name}` : 'إنشاء حساب'}
              title={activeAccount ? `حساب ${activeAccount.name}` : 'إنشاء حساب / مزامنة'}
              className="h-8.5 px-2 sm:px-2.5 rounded-xl bg-gradient-to-l from-[#4a1023]/80 to-[#0d3b2c]/80 border border-[#e8b84b]/40 hover:border-[#e8b84b]/70 text-[#f8eed2] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition"
            >
              {activeAccount ? (
                <AccountAvatarGlyph avatar={activeAccount.avatar} size="xs" />
              ) : (
                <UserCircle2 className="w-4 h-4 text-[#e8b84b]" />
              )}
              <span className="hidden sm:inline">{activeAccount ? activeAccount.name : 'حسابي'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              className="lg:hidden h-8.5 w-8.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer transition-colors"
              aria-label={theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-5 lg:px-7 py-4 sm:py-6 pb-32 lg:pb-24">
          {isViewer && (
            <div
              role="status"
              className="mb-4 rounded-2xl px-3.5 py-2.5 bg-gradient-to-l from-[#3a0d1c]/90 via-[#15181c]/92 to-[#0b3124]/90 border border-[#e8b84b]/40 text-[#f8eed2] shadow-lg flex items-center justify-between gap-3 animate-reveal-panel"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-[#e8b84b]/18 border border-[#e8b84b]/35 flex items-center justify-center shrink-0">
                  <Eye className="w-4 h-4 text-[#f5d37d]" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold truncate">وضع المشاهد فقط</div>
                  <div className="text-[11px] text-[#f8eed2]/75 truncate">
                    التحديث المباشر شغّال · التعديل مقفل
                  </div>
                </div>
              </div>
              {onUnlockViewer && (
                <button
                  type="button"
                  onClick={onUnlockViewer}
                  className="shrink-0 h-8 px-3 rounded-xl bg-[#e8b84b]/18 hover:bg-[#e8b84b]/30 border border-[#e8b84b]/45 text-[11px] font-bold text-[#f8e4a8] transition cursor-pointer"
                >
                  فتح التعديل
                </button>
              )}
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Royal Burgundy Velvet Mobile Bottom Nav with Bespoke Gilded Playing-Card Icons */}
      <nav
        aria-label="التنقل الرئيسي"
        className="bottombar-glass lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[66px] pb-safe grid grid-cols-5 items-center px-1.5"
      >
        {MOBILE_TABS.map((tab) => {
          const active =
            view === tab.id ||
            (tab.id === 'trix' && isTrixActive) ||
            (tab.id === 'syrian' && isTarneebActive);
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              className={`relative h-full flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                active
                  ? 'text-[#f2c863] dark:text-[#f7d674]'
                  : 'text-[#8c7078] dark:text-[#c0a6ae]/80 hover:text-[var(--ink-primary)]'
              }`}
            >
              {active && (
                <span className="absolute top-0 inset-x-4 h-[2px] rounded-full bg-gradient-to-r from-transparent via-[#f0c762] to-transparent" />
              )}
              <span
                className={`w-11 h-8 rounded-2xl flex items-center justify-center transition-all duration-200 ${
                  active
                    ? 'bg-gradient-to-b from-[#691832]/90 via-[#3b0c1c]/90 to-[#0e3f2f]/80 border border-[#e8b84b]/55 shadow-[0_1px_0_rgba(253,230,155,0.45)_inset,0_6px_16px_-6px_rgba(232,184,75,0.48)] -translate-y-[1px] scale-105 animate-chip-pop'
                    : 'opacity-85 active:scale-90'
                }`}
              >
                {tab.renderIcon(active)}
              </span>
              <span className={`text-[10px] leading-none ${active ? 'font-extrabold text-[#7a1632] dark:text-[#f7d674]' : 'font-semibold'}`}>
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

function SidebarButton({
  item,
  active,
  onClick,
}: {
  item: { id: AppView; label: string; renderIcon: (active: boolean) => React.ReactNode; activeClass: string };
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full h-10 px-3 rounded-xl flex items-center gap-2.5 text-sm font-medium transition-all cursor-pointer ${
        active
          ? `${item.activeClass} font-bold border border-[#e8b84b]/30 shadow-sm`
          : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
      }`}
    >
      <span className="shrink-0 flex items-center justify-center w-5 h-5">
        {item.renderIcon(active)}
      </span>
      <span className="truncate">{item.label}</span>
    </button>
  );
}

export function getViewTitle(view: AppView): string {
  switch (view) {
    case 'home':
      return 'الصالة الرئيسية';
    case 'trix':
      return 'تركس عادي';
    case 'complex':
      return 'تركس كمبلكس';
    case 'syrian':
      return 'طرنيب سوري 41';
    case 'classic':
      return 'طرنيب عادي';
    case 'baloot':
      return 'حاسبة البلوت';
    case 'free':
      return 'عدّاد عام حر';
    case 'tournament':
      return 'الدوري والبطولة';
    case 'wheel':
      return 'عجلة الأحكام';
    case 'night':
      return 'ملخص السهرة';
    case 'challenges':
      return 'التحديات والأبطال';
    case 'draw':
      return 'القرعة العشوائية';
    case 'sync':
      return 'المزامنة و QR';
    case 'archive':
      return 'الأرشيف والإعدادات';
  }
}

export { Club };
