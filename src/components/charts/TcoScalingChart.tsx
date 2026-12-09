import type { ReadinessReport, TcoPoint } from '../../types/readiness.ts';

interface TcoScalingChartProps {
  report: ReadinessReport;
  targetTeamCount: number;
  usesSharedSkillFoundation: boolean;
}

const VIEWBOX_WIDTH = 540;
const VIEWBOX_HEIGHT = 272;
const PLOT_LEFT = 62;
const PLOT_RIGHT = 516;
const PLOT_TOP = 30;
const PLOT_BOTTOM = 224;
const PLOT_WIDTH = PLOT_RIGHT - PLOT_LEFT;
const PLOT_HEIGHT = PLOT_BOTTOM - PLOT_TOP;

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, value));
}

function formatCurrencyCompact(dollars: number): string {
  if (!Number.isFinite(dollars)) {
    return '$0';
  }
  const abs = Math.abs(dollars);
  const sign = dollars < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${Math.round(abs / 1_000)}k`;
  }
  return `${sign}$${Math.round(abs)}`;
}

function interpolateTcoAtTeam(
  curve: readonly TcoPoint[],
  teams: number,
): { bespoke: number; shared: number } {
  if (curve.length === 0) {
    return { bespoke: 0, shared: 0 };
  }
  const first = curve[0];
  const last = curve[curve.length - 1];
  if (!first || !last) {
    return { bespoke: 0, shared: 0 };
  }
  if (teams <= first.teams) {
    return { bespoke: first.bespokeYear1Tco, shared: first.sharedFoundationYear1Tco };
  }
  if (teams >= last.teams) {
    return { bespoke: last.bespokeYear1Tco, shared: last.sharedFoundationYear1Tco };
  }

  for (let i = 0; i < curve.length - 1; i += 1) {
    const left = curve[i];
    const right = curve[i + 1];
    if (left && right && teams >= left.teams && teams <= right.teams) {
      const span = Math.max(1, right.teams - left.teams);
      const ratio = (teams - left.teams) / span;
      return {
        bespoke:
          left.bespokeYear1Tco + ratio * (right.bespokeYear1Tco - left.bespokeYear1Tco),
        shared:
          left.sharedFoundationYear1Tco +
          ratio * (right.sharedFoundationYear1Tco - left.sharedFoundationYear1Tco),
      };
    }
  }

  return { bespoke: last.bespokeYear1Tco, shared: last.sharedFoundationYear1Tco };
}

/**
 * Responsive SVG Year-1 Multi-Team TCO scaling chart comparing bespoke builds vs.
 * shared SKILL.md / MCP core, highlighting Team 2 break-even and user's active architecture.
 */
export function TcoScalingChart({
  report,
  targetTeamCount,
  usesSharedSkillFoundation,
}: TcoScalingChartProps) {
  const curve = report.tcoCurve;
  const minTeams = curve[0]?.teams ?? 1;
  const maxTeams = curve[curve.length - 1]?.teams ?? 10;

  const maxCost = curve.reduce(
    (acc, point) =>
      Math.max(acc, point.bespokeYear1Tco, point.sharedFoundationYear1Tco),
    100_000,
  );
  const yCeiling = Math.max(100_000, Math.ceil(maxCost / 300_000) * 300_000);
  const yTicks = [0, 1 / 3, 2 / 3, 1].map((fraction) => yCeiling * fraction);

  const xForTeams = (teams: number): number => {
    const clamped = clamp(teams, minTeams, maxTeams);
    const span = Math.max(1, maxTeams - minTeams);
    return clamp(
      PLOT_LEFT + ((clamped - minTeams) / span) * PLOT_WIDTH,
      PLOT_LEFT,
      PLOT_RIGHT,
    );
  };

  const yForCost = (cost: number): number => {
    const clamped = clamp(cost, 0, yCeiling);
    return clamp(
      PLOT_BOTTOM - (clamped / yCeiling) * PLOT_HEIGHT,
      PLOT_TOP,
      PLOT_BOTTOM,
    );
  };

  const bespokePolyline = curve
    .map((point) => `${xForTeams(point.teams)},${yForCost(point.bespokeYear1Tco)}`)
    .join(' ');
  const sharedPolyline = curve
    .map(
      (point) => `${xForTeams(point.teams)},${yForCost(point.sharedFoundationYear1Tco)}`,
    )
    .join(' ');

  const breakEvenPoint =
    report.tcoBreakEvenTeam !== null
      ? curve.find((point) => point.teams === report.tcoBreakEvenTeam)
      : undefined;
  const lastPoint = curve[curve.length - 1];

  const savingsZonePoints = (() => {
    if (!breakEvenPoint) {
      return '';
    }
    const zoneCurve = curve.filter((point) => point.teams >= breakEvenPoint.teams);
    if (zoneCurve.length < 2) {
      return '';
    }
    const upper = zoneCurve.map(
      (point) => `${xForTeams(point.teams)},${yForCost(point.bespokeYear1Tco)}`,
    );
    const lower = zoneCurve
      .toReversed()
      .map(
        (point) =>
          `${xForTeams(point.teams)},${yForCost(point.sharedFoundationYear1Tco)}`,
      );
    return [...upper, ...lower].join(' ');
  })();

  const safeTeamCount = Number.isFinite(targetTeamCount)
    ? Math.max(1, Math.round(targetTeamCount))
    : 1;
  const clampedMarkerTeam = clamp(safeTeamCount, minTeams, maxTeams);
  const activeCosts = interpolateTcoAtTeam(curve, clampedMarkerTeam);
  const activeMarkerX = xForTeams(clampedMarkerTeam);
  const activeMarkerY = yForCost(
    usesSharedSkillFoundation ? activeCosts.shared : activeCosts.bespoke,
  );
  const activeCostLabel = usesSharedSkillFoundation
    ? activeCosts.shared
    : activeCosts.bespoke;

  const breakEvenX = breakEvenPoint ? xForTeams(breakEvenPoint.teams) : null;
  const activeAnchor =
    clampedMarkerTeam >= maxTeams - 1
      ? 'end'
      : clampedMarkerTeam <= minTeams + 1
        ? 'start'
        : 'middle';

  return (
    <section
      aria-label="Multi-Team TCO Scaling Chart"
      data-testid="tco-scaling-chart"
      className="min-w-0 rounded-xl border border-kortex-border bg-kortex-surface p-4 sm:p-5 space-y-3"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-semibold text-white">
            Year-1 Multi-Team TCO Scaling
          </h2>
          <p className="text-xs text-slate-400 break-words">
            Bespoke per-team builds vs. Shared SKILL.md / MCP Core across 1–10 teams.
          </p>
        </div>

        <span
          data-testid="tco-active-architecture-badge"
          className={`inline-flex shrink-0 self-start items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
            usesSharedSkillFoundation
              ? 'border-kortex-pass/40 bg-kortex-pass/15 text-kortex-pass'
              : 'border-kortex-fail/40 bg-kortex-fail/15 text-kortex-fail'
          }`}
        >
          {safeTeamCount} {safeTeamCount === 1 ? 'Team' : 'Teams'} ·{' '}
          {usesSharedSkillFoundation ? 'Shared Foundation' : 'Bespoke Per-Team'}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        {breakEvenPoint ? (
          <span
            data-testid="tco-breakeven-badge"
            className="inline-flex items-center gap-1.5 rounded-md border border-kortex-accent/40 bg-kortex-accent/10 px-2.5 py-1 font-semibold text-kortex-accent"
          >
            Team {breakEvenPoint.teams} Break-Even: +
            {formatCurrencyCompact(breakEvenPoint.netSavings)} /{' '}
            {breakEvenPoint.savingsPct.toFixed(1)}% savings
          </span>
        ) : null}

        {lastPoint ? (
          <span
            data-testid="tco-scale-savings-badge"
            className="inline-flex items-center gap-1.5 rounded-md border border-kortex-pass/30 bg-kortex-pass/10 px-2.5 py-1 font-semibold text-kortex-pass"
          >
            Team {lastPoint.teams}: {lastPoint.savingsPct.toFixed(1)}% savings
          </span>
        ) : null}
      </div>

      <div className="w-full overflow-hidden rounded-lg border border-kortex-border bg-kortex-bg/60 p-2">
        <svg
          viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
          className="w-full h-auto block"
          role="img"
          aria-label="Year-1 Total Cost of Ownership scaling curve comparing Bespoke vs Shared Foundation"
        >
          {yTicks.map((tick) => {
            const y = yForCost(tick);
            return (
              <g key={tick}>
                <line
                  x1={PLOT_LEFT}
                  y1={y}
                  x2={PLOT_RIGHT}
                  y2={y}
                  stroke="#1f2937"
                  strokeWidth={1}
                  strokeDasharray={tick === 0 ? undefined : '3 3'}
                />
                <text
                  x={PLOT_LEFT - 8}
                  y={y + 4}
                  textAnchor="end"
                  fill="#94a3b8"
                  fontSize="11"
                  fontFamily="ui-sans-serif, system-ui, sans-serif"
                >
                  {formatCurrencyCompact(tick)}
                </text>
              </g>
            );
          })}

          {curve.map((point) => {
            const x = xForTeams(point.teams);
            return (
              <g key={point.teams}>
                <line
                  x1={x}
                  y1={PLOT_TOP}
                  x2={x}
                  y2={PLOT_BOTTOM}
                  stroke="#1f2937"
                  strokeOpacity={0.65}
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={PLOT_BOTTOM + 18}
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize="11"
                  fontFamily="ui-sans-serif, system-ui, sans-serif"
                >
                  {`${point.teams}T`}
                </text>
              </g>
            );
          })}

          <text
            x={PLOT_LEFT + PLOT_WIDTH / 2}
            y={VIEWBOX_HEIGHT - 6}
            textAnchor="middle"
            fill="#64748b"
            fontSize="10"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            Target Team Count (N)
          </text>

          {savingsZonePoints ? (
            <polygon points={savingsZonePoints} fill="#10b981" fillOpacity={0.12} />
          ) : null}

          {breakEvenX !== null && breakEvenPoint ? (
            <g data-testid="tco-breakeven-marker">
              <line
                x1={breakEvenX}
                y1={PLOT_TOP}
                x2={breakEvenX}
                y2={PLOT_BOTTOM}
                stroke="#38bdf8"
                strokeWidth={1.5}
                strokeDasharray="4 4"
              />
              <text
                x={clamp(breakEvenX + 6, PLOT_LEFT + 4, PLOT_RIGHT - 4)}
                y={PLOT_TOP + 12}
                fill="#38bdf8"
                fontSize="10.5"
                fontWeight="700"
                fontFamily="ui-sans-serif, system-ui, sans-serif"
              >
                {`Break-even T${breakEvenPoint.teams}: +${formatCurrencyCompact(breakEvenPoint.netSavings)} (${breakEvenPoint.savingsPct.toFixed(1)}%)`}
              </text>
            </g>
          ) : null}

          {bespokePolyline ? (
            <polyline
              fill="none"
              stroke="#ef4444"
              strokeWidth={usesSharedSkillFoundation ? 2 : 3}
              strokeDasharray={usesSharedSkillFoundation ? '5 4' : undefined}
              points={bespokePolyline}
            />
          ) : null}

          {sharedPolyline ? (
            <polyline
              fill="none"
              stroke="#10b981"
              strokeWidth={usesSharedSkillFoundation ? 3 : 2}
              points={sharedPolyline}
            />
          ) : null}

          {curve.map((point) => {
            const x = xForTeams(point.teams);
            const yBespoke = yForCost(point.bespokeYear1Tco);
            const yShared = yForCost(point.sharedFoundationYear1Tco);
            return (
              <g key={`pts-${point.teams}`}>
                <circle cx={x} cy={yBespoke} r={3.5} fill="#ef4444">
                  <title>{`Team ${point.teams} Bespoke: ${formatCurrencyCompact(point.bespokeYear1Tco)}`}</title>
                </circle>
                <circle cx={x} cy={yShared} r={3.5} fill="#10b981">
                  <title>{`Team ${point.teams} Shared Foundation: ${formatCurrencyCompact(point.sharedFoundationYear1Tco)}`}</title>
                </circle>
              </g>
            );
          })}

          {lastPoint ? (
            <text
              x={PLOT_RIGHT - 4}
              y={clamp(
                yForCost(lastPoint.sharedFoundationYear1Tco) - 10,
                PLOT_TOP + 12,
                PLOT_BOTTOM - 8,
              )}
              textAnchor="end"
              fill="#10b981"
              fontSize="10.5"
              fontWeight="700"
              fontFamily="ui-sans-serif, system-ui, sans-serif"
            >
              {`T${lastPoint.teams}: ${lastPoint.savingsPct.toFixed(1)}% saved`}
            </text>
          ) : null}

          <g data-testid="tco-active-marker">
            <line
              x1={activeMarkerX}
              y1={PLOT_TOP + 18}
              x2={activeMarkerX}
              y2={PLOT_BOTTOM}
              stroke="#f8fafc"
              strokeOpacity={0.35}
              strokeWidth={1}
              strokeDasharray="2 3"
            />
            <circle
              cx={activeMarkerX}
              cy={activeMarkerY}
              r={7.5}
              fill="none"
              stroke="#38bdf8"
              strokeWidth={2}
            />
            <circle
              cx={activeMarkerX}
              cy={activeMarkerY}
              r={4.2}
              fill={usesSharedSkillFoundation ? '#10b981' : '#ef4444'}
              stroke="#0b0f17"
              strokeWidth={1.2}
            />
            <text
              x={activeMarkerX}
              y={clamp(activeMarkerY - 12, PLOT_TOP + 24, PLOT_BOTTOM - 12)}
              textAnchor={activeAnchor}
              fill="#f8fafc"
              fontSize="10.5"
              fontWeight="700"
              fontFamily="ui-sans-serif, system-ui, sans-serif"
            >
              {safeTeamCount > maxTeams
                ? `Active N=${safeTeamCount} (>10T)`
                : `Active N=${safeTeamCount} (${formatCurrencyCompact(activeCostLabel)})`}
            </text>
          </g>
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-kortex-fail" aria-hidden="true" />
            <span>Bespoke Per-Team ($88k/team)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-kortex-pass" aria-hidden="true" />
            <span>Shared Foundation ($86k + $7k/team)</span>
          </span>
        </div>
        {safeTeamCount > maxTeams ? (
          <span className="text-slate-400 tabular-nums">
            Marker clamped at Team {maxTeams} curve ceiling (active target: {safeTeamCount}{' '}
            teams)
          </span>
        ) : null}
      </div>
    </section>
  );
}
