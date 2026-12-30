import React from 'react';
import {
  ArrowLeft,
  Calculator,
  Club,
  Crown,
  Dices,
  Hash,
  History,
  Layers,
  MoonStar,
  Radio,
  Spade,
  Sparkles,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import type { AppView, ShillaAppState, TableState } from '../types/shilla';
import { computeStandings, getTeamDisplayScores } from '../utils/gameRules';
import { TiltCard3D } from './TiltCard3D';
import { CreditsBanner } from './CreditsBanner';
import {
  LuxuryComplexIcon,
  LuxuryDiamondIcon,
  LuxuryHeartIcon,
  LuxurySpadeIcon,
} from './LuxuryIcons';
import { PWAInstallButton } from './PWAControls';

interface HomeLoungeProps {
  state: ShillaAppState;
  table: TableState;
  onNavigate: (view: AppView) => void;
  onOpenNames: () => void;
  onOpenCalc: () => void;
}

export function HomeLounge({
  state,
  table,
  onNavigate,
  onOpenNames,
  onOpenCalc,
}: HomeLoungeProps) {
  const activeGamesCount = [
    table.trix.started,
    table.complex.started,
    table.syrian.started,
    table.classic.started,
  ].filter(Boolean).length;

  const doneChallenges = state.challenges.filter((c) => c.done).length;
  const openDebts = state.debts.filter((d) => !d.settled).length;

  const trixLeader = table.trix.started
    ? table.trix.mode === 'teams'
      ? table.teams[computeStandings([...getTeamDisplayScores(table.trix.scores)])[0].index]
      : table.players[computeStandings(table.trix.scores)[0].index]
    : null;
  const complexLeader = table.complex.started
    ? table.complex.mode === 'teams'
      ? table.teams[computeStandings([...getTeamDisplayScores(table.complex.scores)])[0].index]
      : table.players[computeStandings(table.complex.scores)[0].index]
    : null;
  const syrianLeader = table.syrian.started
    ? table.players[computeStandings(table.syrian.scores)[0].index]
    : null;
  const classicLeader = table.classic.started
    ? table.teams[computeStandings(table.classic.scores)[0].index]
    : null;

  const gameCards: Array<{
    id: AppView;
    title: string;
    subtitle: string;
    renderIcon: () => React.ReactNode;
    accentClass: string;
    statusText: string;
    progressLabel: string;
    active: boolean;
  }> = [
    {
      id: 'trix',
      title: 'تركس عادي',
      subtitle: 'شيخ · بنات · ديناري · لطوش · تركس',
      renderIcon: () => <LuxurySpadeIcon active className="w-8 h-8 drop-shadow-[0_4px_10px_rgba(30,168,120,0.4)]" />,
      accentClass: 'bg-gradient-to-br from-[#0e4532]/85 to-[#061c15]/90 border border-[#e8b84b]/35',
      statusText: table.trix.started
        ? `${table.trix.history.length} جولة · المتصدر ${trixLeader}`
        : '4 ممالك · فردي أو فرق',
      progressLabel: table.trix.started ? 'استكمال' : 'ابدأ الآن',
      active: table.trix.started,
    },
    {
      id: 'complex',
      title: 'تركس كمبلكس',
      subtitle: 'المجمع الكامل + التركس',
      renderIcon: () => <LuxuryComplexIcon className="w-8 h-8 drop-shadow-[0_4px_10px_rgba(232,184,75,0.35)]" />,
      accentClass: 'bg-gradient-to-br from-[#3b2909]/85 to-[#171004]/90 border border-[#e8b84b]/38',
      statusText: table.complex.started
        ? `${table.complex.history.length} جولة · المتصدر ${complexLeader}`
        : 'جولتين بكل مملكة · سريع وحماسي',
      progressLabel: table.complex.started ? 'استكمال' : 'ابدأ الآن',
      active: table.complex.started,
    },
    {
      id: 'syrian',
      title: 'طرنيب سوري 41',
      subtitle: 'حساب فردي ضمن شراكة · طلبات 11+',
      renderIcon: () => <LuxuryHeartIcon className="w-8 h-8 drop-shadow-[0_4px_10px_rgba(196,52,86,0.4)]" />,
      accentClass: 'bg-gradient-to-br from-[#521226]/85 to-[#1f060e]/90 border border-[#e8b84b]/35',
      statusText: table.syrian.started
        ? `${table.syrian.history.length} جولة · المتصدر ${syrianLeader}`
        : 'عتبات 30/40/50 · الدبل ×2',
      progressLabel: table.syrian.started ? 'استكمال' : 'ابدأ الآن',
      active: table.syrian.started,
    },
    {
      id: 'classic',
      title: 'طرنيب عادي',
      subtitle: '31 أو 61 · رسمي / 50+ / الاثنين',
      renderIcon: () => <LuxuryDiamondIcon className="w-8 h-8 drop-shadow-[0_4px_10px_rgba(46,144,209,0.4)]" />,
      accentClass: 'bg-gradient-to-br from-[#103457]/85 to-[#071626]/90 border border-[#e8b84b]/35',
      statusText: table.classic.started
        ? `${table.classic.scores[0]} - ${table.classic.scores[1]} · المتصدر ${classicLeader}`
        : 'كابوت 26 · فريقان',
      progressLabel: table.classic.started ? 'استكمال' : 'ابدأ الآن',
      active: table.classic.started,
    },
    {
      id: 'baloot',
      title: 'حاسبة البلوت',
      subtitle: 'صن · حكم · كبوت · دبل · مشاريع',
      renderIcon: () => <Layers className="w-7 h-7 text-[#d8b4fe] drop-shadow-[0_4px_10px_rgba(168,85,247,0.4)]" />,
      accentClass: 'bg-gradient-to-br from-[#35174f]/85 to-[#160824]/90 border border-[#e8b84b]/35',
      statusText: state.baloot?.started
        ? `${state.baloot.scores[0]} - ${state.baloot.scores[1]} · هدف ${state.baloot.target || 152}`
        : 'سباق إلى 152 نقطة · فريقان',
      progressLabel: state.baloot?.started ? 'استكمال' : 'ابدأ الآن',
      active: Boolean(state.baloot?.started),
    },
    {
      id: 'free',
      title: 'عدّاد عام حر',
      subtitle: 'أونو · دومينو · كوتشينة · أي لعبة',
      renderIcon: () => <Hash className="w-7 h-7 text-[#6ee7b7] drop-shadow-[0_4px_10px_rgba(16,185,129,0.4)]" />,
      accentClass: 'bg-gradient-to-br from-[#0e3f3b]/85 to-[#061c1a]/90 border border-[#e8b84b]/35',
      statusText: state.freeCounter && state.freeCounter.history.length > 0
        ? `${state.freeCounter.title} · ${state.freeCounter.players.length} لاعبين`
        : '2 إلى 8 لاعبين · أعلى أو أقل يفوز',
      progressLabel: state.freeCounter && state.freeCounter.history.length > 0 ? 'استكمال' : 'ابدأ الآن',
      active: Boolean(state.freeCounter && state.freeCounter.history.length > 0),
    },
  ];

  const quickTools = [
    { id: 'wheel' as AppView, title: 'عجلة الأحكام', desc: 'حكم للخاسر', icon: Sparkles, tone: 'text-[#fb7185] bg-gradient-to-br from-[#4d1225]/75 to-[#18050b]/85 border border-[#e8b84b]/30' },
    { id: 'night' as AppView, title: 'ملخص السهرة', desc: 'بطاقة واتساب', icon: MoonStar, tone: 'text-[#f5d37d] bg-gradient-to-br from-[#3b2909]/75 to-[#140d03]/85 border border-[#e8b84b]/30' },
    { id: 'draw' as AppView, title: 'القرعة', desc: '4 إلى 8 لاعبين', icon: Dices, tone: 'text-[#e8b84b] bg-gradient-to-br from-[#3b2909]/70 to-[#140d03]/85 border border-[#e8b84b]/30' },
    { id: 'challenges' as AppView, title: 'التحديات', desc: `${doneChallenges}/${state.challenges.length} منجز`, icon: Trophy, tone: 'text-[#e8b84b] bg-gradient-to-br from-[#4d1225]/70 to-[#18050b]/85 border border-[#e8b84b]/30' },
    { id: 'sync' as AppView, title: 'المزامنة', desc: state.sync.squadCode, icon: Radio, tone: 'text-[#35c493] bg-gradient-to-br from-[#0e402e]/70 to-[#061812]/85 border border-[#e8b84b]/30' },
    { id: 'archive' as AppView, title: 'الأرشيف', desc: `${state.archive.length} مباراة`, icon: History, tone: 'text-[#e8b84b] bg-gradient-to-br from-[#3d1020]/70 to-[#12040a]/85 border border-[#e8b84b]/30' },
  ];

  return (
    <div className="space-y-6 animate-enter">
      {/* Apple-inspired 3D Frosted Velvet Hero */}
      <TiltCard3D
        asButton={false}
        maxTilt={3.5}
        className="felt-hero rounded-3xl border border-white/15 p-6 sm:p-8 text-white"
      >
        {/* Subtle drifting playing card suits inside hero */}
        <Spade
          className="suit-drift absolute -left-6 -bottom-8 w-44 h-44 text-white/[0.05] pointer-events-none"
          style={{ ['--r' as string]: '12deg', ['--dur' as string]: '14s' }}
        />
        <Club
          className="suit-drift absolute left-28 -top-10 w-32 h-32 text-amber-300/[0.08] pointer-events-none"
          style={{ ['--r' as string]: '-12deg', ['--dur' as string]: '16s', animationDelay: '-4s' }}
        />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4 max-w-2xl">
            <img
              src={`${import.meta.env.BASE_URL}icons/icon-512.png`}
              alt="شِلّة بلس"
              className="hero-icon-3d w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover shadow-2xl ring-1 ring-white/25 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-amber-300/95 font-medium mb-1">
                <span>{state.activeTable === 'table1' ? 'طاولة 1' : 'طاولة 2'}</span>
                <span>·</span>
                <span>{state.sync.squadName || 'شلة السهرة'}</span>
                <span>·</span>
                <span className="num">v{state.version}</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold leading-tight tracking-tight">
                جلسة الورق صارت أرتب وأفخم
              </h1>
              <p className="mt-1.5 text-sm text-slate-200/85 leading-relaxed">
                {table.players.join(' · ')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('trix')}
              className="flex-1 md:flex-none justify-center h-11 px-5 rounded-xl btn-gold-3d font-bold text-sm flex items-center gap-2 cursor-pointer"
            >
              <Crown className="w-4 h-4" />
              <span>ابدأ تركس</span>
            </button>
            <button
              type="button"
              onClick={onOpenNames}
              className="flex-1 md:flex-none justify-center h-11 px-4 rounded-xl bg-white/10 hover:bg-white/18 backdrop-blur-md border border-white/20 text-white font-semibold text-sm flex items-center gap-2 transition active:scale-[0.97] cursor-pointer"
            >
              <Users className="w-4 h-4" />
              <span>تعديل الأسماء</span>
            </button>
            <PWAInstallButton compact className="lg:hidden w-full sm:w-auto h-11 px-4" />
          </div>
        </div>

        {/* Clean unboxed inline stats */}
        <div className="relative z-10 mt-2 pt-5 border-t border-white/12 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300/85">
          <div className="flex items-baseline gap-1.5">
            <span className="text-white font-bold num text-base">{activeGamesCount}</span>
            <span>ألعاب شغّالة</span>
          </div>
          <span className="hidden sm:inline text-white/25">·</span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-white font-bold num text-base">{state.archive.length}</span>
            <span>مباريات مؤرشفة</span>
          </div>
          <span className="hidden sm:inline text-white/25">·</span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-amber-300 font-bold num text-base">{doneChallenges}/{state.challenges.length}</span>
            <span>تحديات</span>
          </div>
          {openDebts > 0 && (
            <>
              <span className="hidden sm:inline text-white/25">·</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-rose-300 font-bold num text-base">{openDebts}</span>
                <span>عزايم مفتوحة</span>
              </div>
            </>
          )}
        </div>
      </TiltCard3D>

      {/* 4 Card Games 3D Grid */}
      <section>
        <div className="flex items-center justify-between mb-3.5">
          <h2 className="font-display text-lg font-bold">اختر اللعبة</h2>
          <button
            type="button"
            onClick={onOpenCalc}
            className="text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--accent-gold)] flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>حاسبة سريعة</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {gameCards.map((card, i) => {
            return (
              <TiltCard3D
                key={card.id}
                onClick={() => onNavigate(card.id)}
                className="group lounge-card rounded-3xl animate-stagger"
                style={{ animationDelay: `${60 + i * 55}ms` }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`icon-3d w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105 ${card.accentClass}`}
                    >
                      {card.renderIcon()}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-lg font-bold group-hover:text-[var(--accent-gold)] transition-colors truncate">
                        {card.title}
                      </h3>
                      <p className="text-xs text-[var(--ink-muted)] mt-0.5 truncate">
                        {card.subtitle}
                      </p>
                    </div>
                  </div>
                  <ArrowLeft className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--accent-gold)] group-hover:-translate-x-1.5 transition-all shrink-0 mt-1" />
                </div>

                <div className="pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 text-xs">
                  <span className="text-[var(--ink-secondary)] truncate">{card.statusText}</span>
                  <span
                    className={`font-bold whitespace-nowrap ${
                      card.active ? 'text-[var(--accent-emerald)]' : 'text-[var(--accent-gold)]'
                    }`}
                  >
                    {card.progressLabel}
                  </span>
                </div>
              </TiltCard3D>
            );
          })}
        </div>
      </section>

      {/* Quick Lounge Tools */}
      <section className="space-y-3.5">
        <h2 className="font-display text-lg font-bold">أدوات الشلة</h2>

        {/* Featured Tournament & League Banner */}
        <TiltCard3D
          onClick={() => onNavigate('tournament')}
          maxTilt={3.5}
          className="group relative overflow-hidden rounded-3xl border border-[#e8b84b]/35 bg-[linear-gradient(135deg,rgba(255,250,238,0.94)_0%,rgba(232,245,239,0.94)_58%,rgba(248,236,240,0.94)_100%)] dark:bg-[linear-gradient(135deg,rgba(56,36,8,0.88)_0%,rgba(10,36,27,0.9)_56%,rgba(52,12,26,0.88)_100%)] shadow-[0_14px_34px_-18px_rgba(0,0,0,0.55)] animate-stagger"
          style={{ animationDelay: '240ms' }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="icon-3d w-12 h-12 rounded-2xl bg-gradient-to-br from-[#f3c85c] via-[#d99d24] to-[#7a1632] flex items-center justify-center shrink-0 text-[#140f06] transition-transform duration-300 group-hover:scale-105">
                <Swords className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-base sm:text-lg font-extrabold text-[var(--ink-primary)] group-hover:text-[var(--accent-gold)] transition-colors truncate">
                    الدوري والبطولة
                  </h3>
                  {state.tournament && (
                    <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] border border-[var(--accent-emerald)]/30">
                      {state.tournament.champion ? 'منتهية' : 'شغّالة'}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--ink-secondary)] mt-0.5 truncate">
                  {state.tournament
                    ? `${state.tournament.title} · ${state.tournament.participants.length} مشاركين · ${
                        state.tournament.champion
                          ? `البطل: ${state.tournament.champion}`
                          : `${state.tournament.matches.filter((m) => m.done).length}/${state.tournament.matches.length} مباريات`
                      }`
                    : 'دوري نقاط أو خروج المغلوب (4 أو 8 فرق) · مزامنة فورية'}
                </p>
              </div>
            </div>
            <ArrowLeft className="w-4 h-4 text-[var(--accent-gold)] group-hover:-translate-x-1.5 transition-transform shrink-0" />
          </div>
        </TiltCard3D>

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5">
          {quickTools.map((tool, i) => {
            const Icon = tool.icon;
            return (
              <TiltCard3D
                key={tool.id}
                onClick={() => onNavigate(tool.id)}
                maxTilt={5}
                className="lounge-card rounded-2xl animate-stagger"
                style={{ animationDelay: `${260 + i * 45}ms` }}
              >
                <div className="flex items-center gap-3">
                  <div className={`icon-3d w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${tool.tone}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm truncate">{tool.title}</div>
                    <div className="text-[11px] text-[var(--ink-muted)] truncate mt-0.5">{tool.desc}</div>
                  </div>
                </div>
              </TiltCard3D>
            );
          })}
        </div>
      </section>

      {/* Creative Animated English Credits Banner */}
      <CreditsBanner />
    </div>
  );
}
