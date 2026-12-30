import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanParticipants,
  computeLeagueStandings,
  createTournamentState,
  generateLeagueSchedule,
  recordTournamentMatchResult,
} from './tournament';

describe('tournament engine', () => {
  it('deduplicates and trims participant names', () => {
    assert.deepEqual(cleanParticipants(['  أحمد ', 'خالد', 'أحمد', '', 'عمر']), ['أحمد', 'خالد', 'عمر']);
  });

  it('generates complete round-robin schedule for even and odd teams', () => {
    const m4 = generateLeagueSchedule(['A', 'B', 'C', 'D']);
    assert.equal(m4.length, 6); // 4*3/2
    const m5 = generateLeagueSchedule(['A', 'B', 'C', 'D', 'E']);
    assert.equal(m5.length, 10); // 5*4/2
  });

  it('computes league standings and crowns champion when all matches finish', () => {
    const created = createTournamentState({
      title: 'دوري الشباب',
      gameLabel: 'تركس',
      format: 'league',
      participants: ['أ', 'ب', 'ج'],
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;
    let st = created.state;
    assert.equal(st.matches.length, 3);

    for (const m of st.matches) {
      // Always let 'أ' win, and 'ب' beat 'ج'
      const aWins = m.a === 'أ' || (m.a === 'ب' && m.b === 'ج');
      const res = recordTournamentMatchResult(st, m.id, aWins ? 100 : 40, aWins ? 40 : 100);
      assert.equal(res.ok, true);
      if (res.ok) st = res.state;
    }

    const standings = computeLeagueStandings(st.participants, st.matches);
    assert.equal(standings[0].name, 'أ');
    assert.equal(standings[0].points, 6);
    assert.equal(standings[1].name, 'ب');
    assert.equal(standings[1].points, 3);
    assert.equal(standings[2].name, 'ج');
    assert.equal(standings[2].points, 0);
    assert.equal(st.champion, 'أ');
  });

  it('validates knockout bracket size and forbids draws', () => {
    const bad = createTournamentState({
      title: 'كأس',
      gameLabel: 'طرنيب',
      format: 'knockout',
      participants: ['1', '2', '3', '4', '5'],
    });
    assert.equal(bad.ok, false);

    const ok = createTournamentState({
      title: 'كأس الخميس',
      gameLabel: 'طرنيب',
      format: 'knockout',
      participants: ['ف1', 'ف2', 'ف3', 'ف4'],
    });
    assert.equal(ok.ok, true);
    if (!ok.ok) return;
    const drawRes = recordTournamentMatchResult(ok.state, 'ko_sf_1', 31, 31);
    assert.equal(drawRes.ok, false);
  });

  it('advances knockout winners automatically and clears downstream when edited', () => {
    const ok = createTournamentState({
      title: 'كأس السهرة',
      gameLabel: 'طرنيب',
      format: 'knockout',
      participants: ['ف1', 'ف2', 'ف3', 'ف4'],
    });
    assert.equal(ok.ok, true);
    if (!ok.ok) return;

    let r1 = recordTournamentMatchResult(ok.state, 'ko_sf_1', 40, 20);
    assert.equal(r1.ok, true);
    if (!r1.ok) return;
    let r2 = recordTournamentMatchResult(r1.state, 'ko_sf_2', 10, 35);
    assert.equal(r2.ok, true);
    if (!r2.ok) return;

    const finalBefore = r2.state.matches.find((m) => m.id === 'ko_f_1')!;
    assert.equal(finalBefore.a, 'ف1');
    assert.equal(finalBefore.b, 'ف4');

    let rf = recordTournamentMatchResult(r2.state, 'ko_f_1', 50, 30);
    assert.equal(rf.ok, true);
    if (!rf.ok) return;
    assert.equal(rf.state.champion, 'ف1');

    // Change SF1 winner from ف1 to ف2 — final must reset cleanly
    const edited = recordTournamentMatchResult(rf.state, 'ko_sf_1', 15, 42);
    assert.equal(edited.ok, true);
    if (!edited.ok) return;
    const finalAfter = edited.state.matches.find((m) => m.id === 'ko_f_1')!;
    assert.equal(finalAfter.a, 'ف2');
    assert.equal(finalAfter.b, 'ف4');
    assert.equal(finalAfter.done, false);
    assert.equal(edited.state.champion, null);
  });
});
