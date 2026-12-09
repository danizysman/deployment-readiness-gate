import type { TcoPoint } from '../types/readiness.ts';

const TCO_TEAM_COUNTS = [1, 2, 3, 5, 8, 10] as const;

const BESPOKE_BUILD_PER_TEAM = 40_000;
const BESPOKE_MAINT_PER_TEAM = 48_000;
const BESPOKE_PER_TEAM_YEAR1 = BESPOKE_BUILD_PER_TEAM + BESPOKE_MAINT_PER_TEAM;

const SHARED_CORE_BUILD = 50_000;
const SHARED_CORE_MAINT = 36_000;
const SHARED_CORE_FIXED_YEAR1 = SHARED_CORE_BUILD + SHARED_CORE_MAINT;

const SHARED_ONBOARD_PER_TEAM = 1_000;
const SHARED_LOCAL_MAINT_PER_TEAM = 6_000;
const SHARED_PER_TEAM_YEAR1 =
  SHARED_ONBOARD_PER_TEAM + SHARED_LOCAL_MAINT_PER_TEAM;

export interface TcoCurveResult {
  tcoCurve: TcoPoint[];
  tcoBreakEvenTeam: number | null;
}

/**
 * Computes Year-1 Total Cost of Ownership for a given number of teams,
 * comparing bespoke per-team builds against a shared SKILL.md / MCP foundation.
 */
export function computeTcoForTeams(teams: number): TcoPoint {
  const safeTeams = Number.isFinite(teams)
    ? Math.max(1, Math.round(teams))
    : 1;
  const bespokeYear1Tco = BESPOKE_PER_TEAM_YEAR1 * safeTeams;
  const sharedFoundationYear1Tco =
    SHARED_CORE_FIXED_YEAR1 + SHARED_PER_TEAM_YEAR1 * safeTeams;
  const netSavings = bespokeYear1Tco - sharedFoundationYear1Tco;
  const savingsPct =
    bespokeYear1Tco > 0 ? (netSavings / bespokeYear1Tco) * 100 : 0;

  return {
    teams: safeTeams,
    bespokeYear1Tco,
    sharedFoundationYear1Tco,
    netSavings,
    savingsPct,
  };
}

/**
 * Computes Year-1 Total Cost of Ownership scaling across N = [1, 2, 3, 5, 8, 10] teams
 * comparing bespoke per-team builds against a shared SKILL.md / MCP foundation.
 */
export function computeTcoCurve(): TcoCurveResult {
  const tcoCurve: TcoPoint[] = TCO_TEAM_COUNTS.map((teams) =>
    computeTcoForTeams(teams),
  );

  const breakEvenPoint = tcoCurve.find((point) => point.netSavings > 0);

  return {
    tcoCurve,
    tcoBreakEvenTeam: breakEvenPoint ? breakEvenPoint.teams : null,
  };
}
