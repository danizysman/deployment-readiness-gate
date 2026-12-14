import { safeClampInt } from '../engine/math.ts';
import type { StructuralTrap, WorkflowInput } from '../types/readiness.ts';
import { BenchmarkTooltip } from './BenchmarkTooltip.tsx';

interface TriadInputsProps {
  input: WorkflowInput;
  triadTrap: StructuralTrap;
  triadDiagnosis: string;
  onChange: (patch: Partial<WorkflowInput>) => void;
  embedded?: boolean;
}

const TRAP_BADGE_CLASS: Record<StructuralTrap, string> = {
  BRIDGED_DEPLOYMENT: 'border-status-ready-ink/25 bg-status-ready-bg text-status-ready-ink',
  MANUAL_HANDOFF_BOTTLENECK: 'border-status-risk-ink/25 bg-status-risk-bg text-status-risk-ink',
  ISOLATED_PILOT_TRAP: 'border-status-risk-ink/25 bg-status-risk-bg text-status-risk-ink',
  BUREAUCRATIC_STAGNATION: 'border-status-risk-ink/25 bg-status-risk-bg text-status-risk-ink',
  UNALIGNED_FOUNDATION: 'border-status-blocked-ink/25 bg-status-blocked-bg text-status-blocked-ink',
};

interface TriadAxisItem {
  id: string;
  key: 'triadTechScore' | 'triadGovScore' | 'triadOrgScore';
  label: string;
  description: string;
  benchmark?: string;
}

const TRIAD_AXES: readonly TriadAxisItem[] = [
  {
    id: 'triad-tech',
    key: 'triadTechScore',
    label: 'Technology Readiness (0–6)',
    description: 'Provenance citations, structured outputs, and automated eval harnesses.',
  },
  {
    id: 'triad-gov',
    key: 'triadGovScore',
    label: 'Governance & Security (0–6)',
    description: 'Least-privilege access, version-bound audit logs, and shadow-AI controls.',
    benchmark:
      'AvePoint (2025): 88.4% of organizations experienced AI agent security/data breaches; missing governance triggers a 5.92-month average deployment delay.',
  },
  {
    id: 'triad-org',
    key: 'triadOrgScore',
    label: 'Organizational Readiness (0–6)',
    description: 'Rolling review cadence, demand-absorption plan, and internal ownership transfer.',
  },
];

/**
 * Interactive 0–6 Tech x Governance x Organization alignment sliders and structural trap readout.
 */
export function TriadInputs({
  input,
  triadTrap,
  triadDiagnosis,
  onChange,
  embedded = false,
}: TriadInputsProps) {
  return (
    <section
      aria-label="Tech Governance Organization Triad"
      className={
        embedded
          ? 'no-print space-y-3 pt-3 border-t border-border'
          : 'no-print rounded-xl border border-border bg-surface p-4 space-y-4'
      }
    >
      <div className="flex flex-col gap-2">
        <div className="min-w-0 space-y-0.5">
          <h2 className="font-serif text-base text-ink">
            Tech &times; Governance &times; Organization Triad
          </h2>
          <p className="text-xs text-ink-muted">
            All three pillars must score &ge; 4 / 6 to achieve a Bridged Deployment.
          </p>
        </div>

        <span
          data-testid="triad-trap-badge"
          className={`inline-flex shrink-0 self-start items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wide ${TRAP_BADGE_CLASS[triadTrap]}`}
        >
          {triadTrap}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2.5">
        {TRIAD_AXES.map((axis) => {
          const score = safeClampInt(input[axis.key], 0, 6);
          const aligned = score >= 4;
          return (
            <div
              key={axis.id}
              className="min-w-0 rounded-lg border border-border bg-canvas/70 p-3 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex items-center gap-1 flex-wrap">
                  <label htmlFor={axis.id} className="text-xs font-medium text-ink">
                    {axis.label}
                  </label>
                  {axis.benchmark ? (
                    <BenchmarkTooltip label={axis.label} benchmark={axis.benchmark} />
                  ) : null}
                </div>
                <span
                  className={`shrink-0 font-mono text-xs font-bold tabular-nums ${
                    aligned ? 'text-status-ready-ink' : 'text-status-risk-ink'
                  }`}
                >
                  {score} / 6
                </span>
              </div>

              <input
                id={axis.id}
                type="range"
                min={0}
                max={6}
                step={1}
                value={score}
                onChange={(event) => onChange({ [axis.key]: Number(event.target.value) })}
                className="w-full cursor-pointer"
              />

              <p className="text-[11px] leading-relaxed text-ink-muted break-words">
                {axis.description}
              </p>
            </div>
          );
        })}
      </div>

      <p
        data-testid="triad-diagnosis"
        className="rounded-lg border border-border bg-surface-muted/70 p-3 text-xs leading-relaxed text-ink break-words"
      >
        {triadDiagnosis}
      </p>
    </section>
  );
}
