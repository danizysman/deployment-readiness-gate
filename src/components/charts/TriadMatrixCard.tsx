import type { StructuralTrap } from '../../types/readiness.ts';

interface TriadMatrixCardProps {
  techScore: number;
  govScore: number;
  orgScore: number;
  triadTrap: StructuralTrap;
  triadDiagnosis: string;
}

const ALIGNMENT_THRESHOLD = 4;
const MAX_SCORE = 6;
const VIEWBOX_WIDTH = 360;
const VIEWBOX_HEIGHT = 270;
const CENTER_X = 180;
const CENTER_Y = 148;
const MAX_RADIUS = 88;

const TRAP_BADGE_CLASS: Record<StructuralTrap, string> = {
  BRIDGED_DEPLOYMENT: 'border-kortex-pass/40 bg-kortex-pass/15 text-kortex-pass',
  MANUAL_HANDOFF_BOTTLENECK: 'border-kortex-warn/40 bg-kortex-warn/15 text-kortex-warn',
  ISOLATED_PILOT_TRAP: 'border-kortex-warn/40 bg-kortex-warn/15 text-kortex-warn',
  BUREAUCRATIC_STAGNATION: 'border-kortex-warn/40 bg-kortex-warn/15 text-kortex-warn',
  UNALIGNED_FOUNDATION: 'border-kortex-fail/40 bg-kortex-fail/15 text-kortex-fail',
};

const TRAP_STROKE_COLOR: Record<StructuralTrap, string> = {
  BRIDGED_DEPLOYMENT: '#10b981',
  MANUAL_HANDOFF_BOTTLENECK: '#f59e0b',
  ISOLATED_PILOT_TRAP: '#f59e0b',
  BUREAUCRATIC_STAGNATION: '#f59e0b',
  UNALIGNED_FOUNDATION: '#ef4444',
};

interface AxisConfig {
  id: 'tech' | 'gov' | 'org';
  label: string;
  shortLabel: string;
  angleRad: number;
  labelX: number;
  labelY: number;
  textAnchor: 'start' | 'middle' | 'end';
}

const AXES: readonly AxisConfig[] = [
  {
    id: 'tech',
    label: 'Technology',
    shortLabel: 'Tech',
    angleRad: -Math.PI / 2,
    labelX: CENTER_X,
    labelY: 26,
    textAnchor: 'middle',
  },
  {
    id: 'gov',
    label: 'Governance',
    shortLabel: 'Gov',
    angleRad: Math.PI / 6,
    labelX: 280,
    labelY: 218,
    textAnchor: 'middle',
  },
  {
    id: 'org',
    label: 'Organization',
    shortLabel: 'Org',
    angleRad: (5 * Math.PI) / 6,
    labelX: 80,
    labelY: 218,
    textAnchor: 'middle',
  },
];

function clampScore(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(MAX_SCORE, Math.max(0, value));
}

function polarToCartesian(score: number, angleRad: number): { x: number; y: number } {
  const safeScore = clampScore(score);
  const radius = (safeScore / MAX_SCORE) * MAX_RADIUS;
  return {
    x: Number((CENTER_X + radius * Math.cos(angleRad)).toFixed(2)),
    y: Number((CENTER_Y + radius * Math.sin(angleRad)).toFixed(2)),
  };
}

function trianglePointsForScore(score: number): string {
  return AXES.map((axis) => {
    const pt = polarToCartesian(score, axis.angleRad);
    return `${pt.x},${pt.y}`;
  }).join(' ');
}

/**
 * Responsive SVG 3-axis Tech x Governance x Organization radar matrix showing the >= 4
 * alignment threshold ring, active structural trap status badge, and diagnosis.
 */
export function TriadMatrixCard({
  techScore,
  govScore,
  orgScore,
  triadTrap,
  triadDiagnosis,
}: TriadMatrixCardProps) {
  const scoresById: Record<AxisConfig['id'], number> = {
    tech: clampScore(techScore),
    gov: clampScore(govScore),
    org: clampScore(orgScore),
  };

  const thresholdRadius = Number(((ALIGNMENT_THRESHOLD / MAX_SCORE) * MAX_RADIUS).toFixed(2));
  const scorePoints = AXES.map((axis) =>
    polarToCartesian(scoresById[axis.id], axis.angleRad),
  );
  const scorePolygon = scorePoints.map((pt) => `${pt.x},${pt.y}`).join(' ');
  const activeColor = TRAP_STROKE_COLOR[triadTrap];

  return (
    <section
      aria-label="Triad Matrix Diagnostic Card"
      data-testid="triad-matrix-card"
      className="min-w-0 rounded-xl border border-kortex-border bg-kortex-surface p-4 sm:p-5 space-y-3"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-semibold text-white">
            Triad Alignment Matrix
          </h2>
          <p className="text-xs text-slate-400 break-words">
            3-axis capability balance (0–6 scale; ≥ 4 alignment threshold ring).
          </p>
        </div>

        <span
          data-testid="triad-matrix-trap-badge"
          className={`inline-flex max-w-full shrink-0 self-start items-center rounded-full border px-2.5 py-1 text-[11px] font-bold tracking-wide break-words ${TRAP_BADGE_CLASS[triadTrap]}`}
        >
          {triadTrap}
        </span>
      </div>

      <div className="w-full overflow-hidden rounded-lg border border-kortex-border bg-kortex-bg/60 p-2">
        <svg
          viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
          className="w-full h-auto block max-w-sm mx-auto"
          role="img"
          aria-label={`Tech ${scoresById.tech} of 6, Governance ${scoresById.gov} of 6, Organization ${scoresById.org} of 6 — ${triadTrap}`}
        >
          {[2, 4, 6].map((level) => (
            <polygon
              key={level}
              points={trianglePointsForScore(level)}
              fill="none"
              stroke={level === ALIGNMENT_THRESHOLD ? '#38bdf8' : '#1f2937'}
              strokeWidth={level === ALIGNMENT_THRESHOLD ? 1.5 : 1}
              strokeDasharray={level === ALIGNMENT_THRESHOLD ? '4 3' : undefined}
              strokeOpacity={level === ALIGNMENT_THRESHOLD ? 0.75 : 1}
            />
          ))}

          <circle
            cx={CENTER_X}
            cy={CENTER_Y}
            r={thresholdRadius}
            fill="none"
            stroke="#38bdf8"
            strokeWidth={1.25}
            strokeDasharray="3 4"
            strokeOpacity={0.55}
            data-testid="triad-threshold-ring"
          />

          {AXES.map((axis) => {
            const outer = polarToCartesian(MAX_SCORE, axis.angleRad);
            const thresholdPt = polarToCartesian(ALIGNMENT_THRESHOLD, axis.angleRad);
            const score = scoresById[axis.id];
            const aligned = score >= ALIGNMENT_THRESHOLD;
            return (
              <g key={axis.id}>
                <line
                  x1={CENTER_X}
                  y1={CENTER_Y}
                  x2={outer.x}
                  y2={outer.y}
                  stroke="#334155"
                  strokeWidth={1.25}
                />
                <circle
                  cx={thresholdPt.x}
                  cy={thresholdPt.y}
                  r={3}
                  fill="#0b0f17"
                  stroke="#38bdf8"
                  strokeWidth={1.5}
                />
                <text
                  x={axis.labelX}
                  y={axis.labelY}
                  textAnchor={axis.textAnchor}
                  fill="#f8fafc"
                  fontSize="12"
                  fontWeight="600"
                  fontFamily="ui-sans-serif, system-ui, sans-serif"
                >
                  {axis.label}
                </text>
                <text
                  x={axis.labelX}
                  y={axis.labelY + 15}
                  textAnchor={axis.textAnchor}
                  fill={aligned ? '#10b981' : '#f59e0b'}
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="ui-sans-serif, system-ui, sans-serif"
                >
                  {`${score} / 6`}
                </text>
              </g>
            );
          })}

          <polygon
            points={scorePolygon}
            fill={activeColor}
            fillOpacity={0.22}
            stroke={activeColor}
            strokeWidth={2.5}
            strokeLinejoin="round"
            data-testid="triad-score-polygon"
          />

          {AXES.map((axis, index) => {
            const pt = scorePoints[index];
            if (!pt) {
              return null;
            }
            const score = scoresById[axis.id];
            const aligned = score >= ALIGNMENT_THRESHOLD;
            return (
              <circle
                key={`vertex-${axis.id}`}
                cx={pt.x}
                cy={pt.y}
                r={4.5}
                fill={aligned ? '#10b981' : '#f59e0b'}
                stroke="#0b0f17"
                strokeWidth={1.5}
              >
                <title>{`${axis.label}: ${score} / 6`}</title>
              </circle>
            );
          })}

          <text
            x={CENTER_X}
            y={VIEWBOX_HEIGHT - 8}
            textAnchor="middle"
            fill="#38bdf8"
            fontSize="10.5"
            fontWeight="600"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            Dashed ring = ≥ 4 / 6 alignment threshold
          </text>
        </svg>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
        {AXES.map((axis) => {
          const score = scoresById[axis.id];
          const aligned = score >= ALIGNMENT_THRESHOLD;
          return (
            <div
              key={`chip-${axis.id}`}
              className="rounded-lg border border-kortex-border bg-kortex-bg/70 px-2 py-1.5"
            >
              <div className="text-slate-400">{axis.shortLabel}</div>
              <div
                className={`font-bold tabular-nums ${
                  aligned ? 'text-kortex-pass' : 'text-kortex-warn'
                }`}
              >
                {score}/6 · {aligned ? 'Aligned' : 'Gap'}
              </div>
            </div>
          );
        })}
      </div>

      <p
        data-testid="triad-matrix-diagnosis"
        className="rounded-lg border border-kortex-border bg-kortex-bg/70 p-3 text-xs leading-relaxed text-slate-300 break-words"
      >
        {triadDiagnosis}
      </p>
    </section>
  );
}
