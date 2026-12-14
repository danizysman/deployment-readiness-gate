import type { StructuralTrap } from '../../types/readiness.ts';

interface TriadMatrixCardProps {
  techScore: number;
  govScore: number;
  orgScore: number;
  triadTrap: StructuralTrap;
  triadDiagnosis: string;
  embedded?: boolean;
}

const ALIGNMENT_THRESHOLD = 4;
const MAX_SCORE = 6;
const VIEWBOX_WIDTH = 360;
const VIEWBOX_HEIGHT = 270;
const CENTER_X = 180;
const CENTER_Y = 148;
const MAX_RADIUS = 88;

const TRAP_BADGE_CLASS: Record<StructuralTrap, string> = {
  BRIDGED_DEPLOYMENT: 'border-status-ready-ink/25 bg-status-ready-bg text-status-ready-ink',
  MANUAL_HANDOFF_BOTTLENECK:
    'border-status-risk-ink/25 bg-status-risk-bg text-status-risk-ink',
  ISOLATED_PILOT_TRAP:
    'border-status-risk-ink/25 bg-status-risk-bg text-status-risk-ink',
  BUREAUCRATIC_STAGNATION:
    'border-status-risk-ink/25 bg-status-risk-bg text-status-risk-ink',
  UNALIGNED_FOUNDATION:
    'border-status-blocked-ink/25 bg-status-blocked-bg text-status-blocked-ink',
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
  embedded = false,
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

  const containerClass = embedded
    ? 'min-w-0 space-y-3'
    : 'min-w-0 rounded-xl border border-border bg-surface p-4 sm:p-5 space-y-3';

  return (
    <section
      aria-label="Triad Matrix Diagnostic Card"
      data-testid="triad-matrix-card"
      className={containerClass}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="font-serif text-base text-ink">
            Triad Alignment Matrix
          </h2>
          <p className="text-xs text-ink-muted break-words">
            3-axis capability balance (0–6 scale; ≥ 4 alignment threshold ring).
          </p>
        </div>

        <span
          data-testid="triad-matrix-trap-badge"
          className={`inline-flex max-w-full shrink-0 self-start items-center rounded-full border px-2.5 py-1 font-mono text-[11px] font-bold tracking-wide break-words ${TRAP_BADGE_CLASS[triadTrap]}`}
        >
          {triadTrap}
        </span>
      </div>

      <div className="w-full overflow-hidden rounded-lg border border-border bg-canvas/60 p-2">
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
              stroke={level === ALIGNMENT_THRESHOLD ? '#A65329' : '#DDD0BC'}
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
            stroke="#A65329"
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
                  stroke="#DDD0BC"
                  strokeWidth={1.25}
                />
                <circle
                  cx={thresholdPt.x}
                  cy={thresholdPt.y}
                  r={3}
                  fill="#FAF5EC"
                  stroke="#A65329"
                  strokeWidth={1.5}
                />
                <text
                  x={axis.labelX}
                  y={axis.labelY}
                  textAnchor={axis.textAnchor}
                  fill="#1F1915"
                  fontSize="12"
                  fontWeight="600"
                  fontFamily="var(--font-sans), ui-sans-serif, system-ui, sans-serif"
                >
                  {axis.label}
                </text>
                <text
                  x={axis.labelX}
                  y={axis.labelY + 15}
                  textAnchor={axis.textAnchor}
                  fill={aligned ? '#245233' : '#8A4B14'}
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="var(--font-mono), ui-monospace, SFMono-Regular, monospace"
                >
                  {`${score} / 6`}
                </text>
              </g>
            );
          })}

          <polygon
            points={scorePolygon}
            fill="#C56A3C"
            fillOpacity={0.18}
            stroke="#A65329"
            strokeWidth={2}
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
                fill={aligned ? '#245233' : '#C56A3C'}
                stroke="#FAF5EC"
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
            fill="#574C43"
            fontSize="10.5"
            fontWeight="600"
            fontFamily="var(--font-mono), ui-monospace, SFMono-Regular, monospace"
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
              className="rounded-lg border border-border bg-surface-muted/60 px-2 py-1.5"
            >
              <div className="font-mono text-ink-muted">{axis.shortLabel}</div>
              <div
                className={`font-mono font-bold tabular-nums ${
                  aligned ? 'text-status-ready-ink' : 'text-status-risk-ink'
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
        className="rounded-lg border border-border bg-surface-muted/60 p-3 text-xs leading-relaxed text-ink break-words"
      >
        {triadDiagnosis}
      </p>
    </section>
  );
}
