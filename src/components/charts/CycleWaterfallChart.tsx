import { useId } from 'react';
import type { ReadinessReport, StateQueueMetrics } from '../../types/readiness.ts';

interface CycleWaterfallChartProps {
  report: ReadinessReport;
}

interface StageSpec {
  key: 'prepHours' | 'batchWaitHours' | 'queueWaitHours' | 'effectiveReviewHours';
  label: string;
  color: string;
}

const STAGES: readonly StageSpec[] = [
  { key: 'prepHours', label: 'Prep', color: '#38bdf8' },
  { key: 'batchWaitHours', label: 'Batch Lag', color: '#f59e0b' },
  { key: 'queueWaitHours', label: 'Queue Wait', color: '#a78bfa' },
  { key: 'effectiveReviewHours', label: 'Verification', color: '#10b981' },
];

const STATE_DISPLAY: Record<StateQueueMetrics['label'], string> = {
  BASELINE: 'Baseline',
  AI_NAIVE: 'AI-Naive',
  AI_BRIDGED: 'AI-Bridged',
};

const VIEWBOX_WIDTH = 520;
const VIEWBOX_HEIGHT = 258;
const PLOT_LEFT = 16;
const PLOT_RIGHT = 504;
const PLOT_WIDTH = PLOT_RIGHT - PLOT_LEFT;
const BAR_HEIGHT = 22;

function toFiniteNonNegative(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, value));
}

function computeNiceCeiling(rawMax: number): number {
  const safeMax = Number.isFinite(rawMax) && rawMax > 0 ? rawMax : 1;
  const exponent = Math.floor(Math.log10(safeMax));
  const magnitude = Math.pow(10, exponent);
  const normalized = safeMax / magnitude;

  let ceiling: number;
  if (normalized <= 1) ceiling = magnitude;
  else if (normalized <= 1.5) ceiling = 1.5 * magnitude;
  else if (normalized <= 2) ceiling = 2 * magnitude;
  else if (normalized <= 3) ceiling = 3 * magnitude;
  else if (normalized <= 5) ceiling = 5 * magnitude;
  else if (normalized <= 8) ceiling = 8 * magnitude;
  else ceiling = 10 * magnitude;

  return Number.isFinite(ceiling) && ceiling > 0 ? ceiling : safeMax;
}

function formatHoursTick(hours: number): string {
  if (hours >= 10) {
    return `${Math.round(hours)}h`;
  }
  return `${Number(hours.toFixed(1))}h`;
}

function formatUtilization(rho: number): string {
  if (!Number.isFinite(rho)) {
    return '∞';
  }
  return rho.toFixed(2);
}

/**
 * Responsive SVG stacked horizontal waterfall comparing Baseline, AI-Naive, and AI-Bridged
 * cycle stages with strict NaN/Infinity coordinate clamping for unstable queues.
 */
export function CycleWaterfallChart({ report }: CycleWaterfallChartProps) {
  const hatchPatternId = useId();
  const states: readonly StateQueueMetrics[] = [
    report.baseline,
    report.aiNaive,
    report.aiBridged,
  ];

  let maxStableTotal = 0;
  let maxUnstableFiniteParts = 0;

  for (const state of states) {
    const finiteParts =
      toFiniteNonNegative(state.prepHours) +
      toFiniteNonNegative(state.batchWaitHours) +
      toFiniteNonNegative(state.effectiveReviewHours);

    if (state.isUnstable) {
      maxUnstableFiniteParts = Math.max(maxUnstableFiniteParts, finiteParts);
    } else {
      const stableTotal = finiteParts + toFiniteNonNegative(state.queueWaitHours);
      maxStableTotal = Math.max(maxStableTotal, stableTotal);
    }
  }

  const axisCeiling = computeNiceCeiling(
    Math.max(1, maxStableTotal * 1.12, maxUnstableFiniteParts * 1.35),
  );

  const tickValues = [0, 0.25, 0.5, 0.75, 1].map((fraction) => axisCeiling * fraction);
  const unstableStates = states.filter((state) => state.isUnstable);

  return (
    <section
      aria-label="Cycle Time Waterfall Chart"
      data-testid="cycle-waterfall-chart"
      className="min-w-0 rounded-xl border border-kortex-border bg-kortex-surface p-4 sm:p-5 space-y-3"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-semibold text-white">
            Cycle Time Waterfall Breakdown
          </h2>
          <p className="text-xs text-slate-400 break-words">
            Prep, Batch Lag, Queue Wait, and Verification across workflow states.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-300 shrink-0">
          {STAGES.map((stage) => (
            <span key={stage.key} className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-xs shrink-0"
                style={{ backgroundColor: stage.color }}
                aria-hidden="true"
              />
              <span>{stage.label}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="w-full overflow-hidden rounded-lg border border-kortex-border bg-kortex-bg/60 p-2">
        <svg
          viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
          className="w-full h-auto block"
          role="img"
          aria-label="Stacked horizontal cycle time waterfall comparing Baseline, AI-Naive, and AI-Bridged"
        >
          <defs>
            <pattern
              id={hatchPatternId}
              width="8"
              height="8"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="8" height="8" fill="#7f1d1d" fillOpacity="0.45" />
              <line x1="0" y1="0" x2="0" y2="8" stroke="#ef4444" strokeWidth="2.5" />
            </pattern>
          </defs>

          {tickValues.map((tick, index) => {
            const x = clamp(
              PLOT_LEFT + (tick / axisCeiling) * PLOT_WIDTH,
              PLOT_LEFT,
              PLOT_RIGHT,
            );
            const anchor =
              index === 0 ? 'start' : index === tickValues.length - 1 ? 'end' : 'middle';
            return (
              <g key={tick}>
                <line
                  x1={x}
                  y1={14}
                  x2={x}
                  y2={224}
                  stroke="#1f2937"
                  strokeWidth={1}
                  strokeDasharray={index === 0 ? undefined : '3 3'}
                />
                <text
                  x={x}
                  y={242}
                  textAnchor={anchor}
                  fill="#94a3b8"
                  fontSize="11"
                  fontFamily="ui-sans-serif, system-ui, sans-serif"
                >
                  {formatHoursTick(tick)}
                </text>
              </g>
            );
          })}

          {states.map((state, rowIndex) => {
            const labelY = 26 + rowIndex * 68;
            const barY = labelY + 8;

            const stageValues: Record<StageSpec['key'], number> = {
              prepHours: toFiniteNonNegative(state.prepHours),
              batchWaitHours: toFiniteNonNegative(state.batchWaitHours),
              queueWaitHours: state.isUnstable ? 0 : toFiniteNonNegative(state.queueWaitHours),
              effectiveReviewHours: toFiniteNonNegative(state.effectiveReviewHours),
            };

            let cursorX = PLOT_LEFT;
            const finiteSegments = STAGES.map((stage) => {
              const hours = stageValues[stage.key];
              const rawWidth = (hours / axisCeiling) * PLOT_WIDTH;
              const remaining = Math.max(0, PLOT_RIGHT - cursorX);
              const width = clamp(rawWidth, 0, remaining);
              const segmentX = cursorX;
              cursorX = clamp(cursorX + width, PLOT_LEFT, PLOT_RIGHT);
              return {
                ...stage,
                hours,
                x: segmentX,
                width,
              };
            });

            const overflowX = cursorX;
            const overflowWidth = state.isUnstable
              ? clamp(PLOT_RIGHT - overflowX, 0, PLOT_WIDTH)
              : 0;

            const rightLabel = state.isUnstable
              ? `ρ=${formatUtilization(state.utilization)} · UNBOUNDED (+${toFiniteNonNegative(state.weeklyBacklogDelta).toFixed(1)}/wk)`
              : `ρ=${formatUtilization(state.utilization)} · ${
                  Number.isFinite(state.totalCycleHours)
                    ? `${toFiniteNonNegative(state.totalCycleHours).toFixed(1)}h`
                    : '∞'
                }`;

            return (
              <g key={state.label} data-testid={`waterfall-row-${state.label}`}>
                <text
                  x={PLOT_LEFT}
                  y={labelY}
                  fill="#f8fafc"
                  fontSize="12"
                  fontWeight="600"
                  fontFamily="ui-sans-serif, system-ui, sans-serif"
                >
                  {STATE_DISPLAY[state.label]}
                </text>

                <text
                  x={PLOT_RIGHT}
                  y={labelY}
                  textAnchor="end"
                  fill={state.isUnstable ? '#fca5a5' : '#cbd5e1'}
                  fontSize="11"
                  fontWeight={state.isUnstable ? '600' : '500'}
                  fontFamily="ui-sans-serif, system-ui, sans-serif"
                >
                  {rightLabel}
                </text>

                <rect
                  x={PLOT_LEFT}
                  y={barY}
                  width={PLOT_WIDTH}
                  height={BAR_HEIGHT}
                  rx={4}
                  fill="#0b0f17"
                  stroke={state.isUnstable ? '#7f1d1d' : '#1f2937'}
                  strokeWidth={1}
                />

                {finiteSegments.map((segment) =>
                  segment.width > 0 ? (
                    <rect
                      key={segment.key}
                      x={segment.x}
                      y={barY}
                      width={segment.width}
                      height={BAR_HEIGHT}
                      fill={segment.color}
                    >
                      <title>{`${STATE_DISPLAY[state.label]} ${segment.label}: ${segment.hours.toFixed(2)}h`}</title>
                    </rect>
                  ) : null,
                )}

                {state.isUnstable && overflowWidth > 0 ? (
                  <g>
                    <rect
                      x={overflowX}
                      y={barY}
                      width={overflowWidth}
                      height={BAR_HEIGHT}
                      fill={`url(#${hatchPatternId})`}
                      stroke="#ef4444"
                      strokeWidth={1.25}
                    >
                      <title>{`${STATE_DISPLAY[state.label]} Queue Wait: UNBOUNDED (ρ ≥ 1.0)`}</title>
                    </rect>
                    {overflowWidth >= 72 ? (
                      <text
                        x={clamp(overflowX + overflowWidth / 2, PLOT_LEFT, PLOT_RIGHT)}
                        y={barY + 15}
                        textAnchor="middle"
                        fill="#fecaca"
                        fontSize="10"
                        fontWeight="700"
                        fontFamily="ui-sans-serif, system-ui, sans-serif"
                      >
                        ∞ CLAMPED
                      </text>
                    ) : null}
                  </g>
                ) : null}
              </g>
            );
          })}
        </svg>
      </div>

      {unstableStates.length > 0 ? (
        <div
          data-testid="waterfall-unstable-badges"
          className="flex flex-wrap gap-2"
        >
          {unstableStates.map((state) => (
            <div
              key={state.label}
              className="inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-kortex-fail/40 bg-kortex-fail/10 px-2.5 py-1.5 text-[11px]"
            >
              <span className="font-semibold text-white">
                {STATE_DISPLAY[state.label]}:
              </span>
              <span className="rounded bg-kortex-fail/20 px-1.5 py-0.5 font-bold text-kortex-fail">
                UNBOUNDED QUEUE (ρ ≥ 1.0)
              </span>
              <span className="font-medium text-red-200 tabular-nums">
                +{toFiniteNonNegative(state.weeklyBacklogDelta).toFixed(1)} items/wk backlog
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
