/**
 * Pure helpers to keep team labels, Free Counter, and Baloot synchronized
 * whenever player or team names are edited from the global Names modal.
 */

export const DEFAULT_PLAYERS: [string, string, string, string] = ['أحمد', 'خالد', 'عمر', 'يوسف'];

export function isAutoTeamLabel(label: string, side: 0 | 1): boolean {
  const trimmed = (label || '').trim();
  if (!trimmed) return true;
  if (side === 0) return /^فريق\s*أ\s*\([^)]+\s+و[^)]+\)$/.test(trimmed);
  return /^فريق\s*ب\s*\([^)]+\s+و[^)]+\)$/.test(trimmed);
}

export function buildAutoTeamLabel(p1: string, p2: string, side: 0 | 1): string {
  const prefix = side === 0 ? 'فريق أ' : 'فريق ب';
  const a = (p1 || (side === 0 ? 'لاعب 1' : 'لاعب 3')).trim();
  const b = (p2 || (side === 0 ? 'لاعب 2' : 'لاعب 4')).trim();
  return `${prefix} (${a} و${b})`;
}

export function syncAutoTeamNames(
  nextPlayers: [string, string, string, string],
  currentTeams: [string, string],
  prevPlayers?: [string, string, string, string],
): [string, string] {
  const team0Auto =
    isAutoTeamLabel(currentTeams[0], 0) ||
    (prevPlayers && currentTeams[0].trim() === buildAutoTeamLabel(prevPlayers[0], prevPlayers[1], 0));
  const team1Auto =
    isAutoTeamLabel(currentTeams[1], 1) ||
    (prevPlayers && currentTeams[1].trim() === buildAutoTeamLabel(prevPlayers[2], prevPlayers[3], 1));

  return [
    team0Auto ? buildAutoTeamLabel(nextPlayers[0], nextPlayers[1], 0) : currentTeams[0],
    team1Auto ? buildAutoTeamLabel(nextPlayers[2], nextPlayers[3], 1) : currentTeams[1],
  ];
}

export function syncFreeCounterPlayers(
  currentFreePlayers: string[],
  prevTablePlayers: [string, string, string, string],
  nextTablePlayers: [string, string, string, string],
): string[] {
  if (!Array.isArray(currentFreePlayers) || currentFreePlayers.length === 0) {
    return [...nextTablePlayers];
  }
  return currentFreePlayers.map((name, idx) => {
    if (idx >= 4) return name;
    const trimmed = (name || '').trim();
    const matchesPrev = trimmed === (prevTablePlayers[idx] || '').trim();
    const matchesDefault = trimmed === DEFAULT_PLAYERS[idx];
    if (!trimmed || matchesPrev || matchesDefault) {
      return nextTablePlayers[idx];
    }
    return name;
  });
}

export function syncBalootTeams(
  currentBalootTeams: [string, string],
  prevTableTeams: [string, string],
  nextTableTeams: [string, string],
): [string, string] {
  const next: [string, string] = [...currentBalootTeams];
  for (let i = 0; i < 2; i++) {
    const side = i as 0 | 1;
    const userCustomizedThisTeam =
      nextTableTeams[i].trim() !== prevTableTeams[i].trim() && !isAutoTeamLabel(nextTableTeams[i], side);
    const matchesPrevTable = currentBalootTeams[i].trim() === prevTableTeams[i].trim();
    if (userCustomizedThisTeam || matchesPrevTable) {
      next[i] = nextTableTeams[i];
    }
  }
  return next;
}
