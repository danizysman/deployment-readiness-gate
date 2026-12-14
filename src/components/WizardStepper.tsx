import { Check } from 'lucide-react';

export type WizardStepId = 1 | 2 | 3 | 4 | 5;

export interface WizardStepMeta {
  id: WizardStepId;
  label: string;
}

export const WIZARD_STEPS: readonly WizardStepMeta[] = [
  { id: 1, label: '1. Choose' },
  { id: 2, label: '2. Workload' },
  { id: 3, label: '3. Diagnosis' },
  { id: 4, label: '4. Fix & Tweak' },
  { id: 5, label: '5. Export' },
];

interface WizardStepperProps {
  activeStep: WizardStepId;
  maxVisitedStep: WizardStepId;
  onSelectStep: (step: WizardStepId) => void;
}

/**
 * Horizontal 5-step progress stepper showing the active stage and allowing backward
 * navigation to any previously visited step.
 */
export function WizardStepper({
  activeStep,
  maxVisitedStep,
  onSelectStep,
}: WizardStepperProps) {
  return (
    <nav
      aria-label="Diagnostic walkthrough progress"
      data-testid="wizard-stepper"
      className="no-print"
    >
      <ol className="flex flex-wrap sm:grid sm:grid-cols-5 gap-1.5 sm:gap-2">
        {WIZARD_STEPS.map((step) => {
          const isActive = step.id === activeStep;
          const isReachable = step.id <= maxVisitedStep;
          const isCompleted = step.id < activeStep || (step.id <= maxVisitedStep && !isActive);

          return (
            <li key={step.id} className="min-w-0">
              <button
                type="button"
                data-testid={`wizard-step-${step.id}`}
                aria-current={isActive ? 'step' : undefined}
                disabled={!isReachable}
                onClick={() => {
                  if (isReachable) {
                    onSelectStep(step.id);
                  }
                }}
                className={`inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 font-mono text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta ${
                  isActive
                    ? 'border-terracotta-hover bg-terracotta-hover font-semibold text-surface shadow-xs'
                    : isReachable
                      ? 'border-border bg-surface font-medium text-ink hover:border-terracotta-hover cursor-pointer'
                      : 'border-border/70 bg-surface-muted/50 text-ink-muted/70 cursor-not-allowed'
                }`}
              >
                {isCompleted ? (
                  <Check
                    className="h-3.5 w-3.5 shrink-0 text-status-ready-ink"
                    aria-hidden="true"
                  />
                ) : null}
                <span className="truncate">{step.label}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
