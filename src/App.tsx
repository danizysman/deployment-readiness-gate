import { useEffect, useMemo, useRef, useState } from 'react';
import { AssumptionsModal } from './components/AssumptionsModal.tsx';
import { ProofChartModal } from './components/ProofChartModal.tsx';
import { StepChooseScenario } from './components/StepChooseScenario.tsx';
import { StepDiagnosis } from './components/StepDiagnosis.tsx';
import { StepExport } from './components/StepExport.tsx';
import { StepRemediation } from './components/StepRemediation.tsx';
import { StepWorkload } from './components/StepWorkload.tsx';
import { VerdictHeader } from './components/VerdictHeader.tsx';
import { WizardStepper, type WizardStepId } from './components/WizardStepper.tsx';
import { INITIAL_WIZARD_PRESET_ID } from './data/presets.ts';
import { evaluateReadiness } from './engine/index.ts';
import type { WorkflowInput } from './types/readiness.ts';
import {
  buildShareUrl,
  clonePresetInput,
  parseWorkflowFromHash,
} from './utils/shareUrl.ts';

const HASH_SYNC_DEBOUNCE_MS = 200;

function hasValidShareHash(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  return parseWorkflowFromHash(window.location.hash) !== null;
}

export function App() {
  const [input, setInput] = useState<WorkflowInput>(() => {
    const hash = typeof window !== 'undefined' ? window.location.hash : '';
    return parseWorkflowFromHash(hash) ?? clonePresetInput(INITIAL_WIZARD_PRESET_ID);
  });
  const [activeStep, setActiveStep] = useState<WizardStepId>(() =>
    hasValidShareHash() ? 3 : 1,
  );
  const [maxVisitedStep, setMaxVisitedStep] = useState<WizardStepId>(() =>
    hasValidShareHash() ? 3 : 1,
  );
  const [resetEpoch, setResetEpoch] = useState(0);
  const [previousInputSnapshot, setPreviousInputSnapshot] =
    useState<WorkflowInput | null>(null);
  const [isAssumptionsOpen, setIsAssumptionsOpen] = useState(false);
  const [isProofChartOpen, setIsProofChartOpen] = useState(false);

  const hasUserModifiedRef = useRef(false);
  const hashSyncTimerRef = useRef<number | null>(null);

  const report = useMemo(() => evaluateReadiness(input), [input]);

  useEffect(() => {
    if (!hasUserModifiedRef.current || typeof window === 'undefined') {
      return;
    }

    if (hashSyncTimerRef.current !== null) {
      window.clearTimeout(hashSyncTimerRef.current);
    }

    hashSyncTimerRef.current = window.setTimeout(() => {
      hashSyncTimerRef.current = null;
      try {
        const nextUrl = buildShareUrl(input, window.location.href);
        window.history.replaceState(null, '', nextUrl);
      } catch {
        // Ignore restricted history environments or oversized transient edits.
      }
    }, HASH_SYNC_DEBOUNCE_MS);

    return () => {
      if (hashSyncTimerRef.current !== null) {
        window.clearTimeout(hashSyncTimerRef.current);
        hashSyncTimerRef.current = null;
      }
    };
  }, [input]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    function handleHashChange() {
      if (hashSyncTimerRef.current !== null) {
        window.clearTimeout(hashSyncTimerRef.current);
        hashSyncTimerRef.current = null;
      }
      hasUserModifiedRef.current = false;
      const parsed = parseWorkflowFromHash(window.location.hash);
      if (parsed) {
        setInput(parsed);
        setPreviousInputSnapshot(null);
        setResetEpoch((epoch) => epoch + 1);
        setIsAssumptionsOpen(false);
        setIsProofChartOpen(false);
        setActiveStep(3);
        setMaxVisitedStep(3);
      }
    }

    window.addEventListener('hashchange', handleHashChange);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  function navigateToStep(step: WizardStepId) {
    setActiveStep(step);
    setMaxVisitedStep((prev) => (step > prev ? step : prev));
  }

  function handleSelectScenario(presetId: string) {
    hasUserModifiedRef.current = true;
    setInput(clonePresetInput(presetId));
    setPreviousInputSnapshot(null);
    setResetEpoch((epoch) => epoch + 1);
    setActiveStep(2);
    setMaxVisitedStep(2);
  }

  function handleStartOver() {
    if (hashSyncTimerRef.current !== null) {
      window.clearTimeout(hashSyncTimerRef.current);
      hashSyncTimerRef.current = null;
    }
    hasUserModifiedRef.current = false;
    setInput(clonePresetInput(INITIAL_WIZARD_PRESET_ID));
    setPreviousInputSnapshot(null);
    setResetEpoch((epoch) => epoch + 1);
    setIsAssumptionsOpen(false);
    setIsProofChartOpen(false);
    setActiveStep(1);
    setMaxVisitedStep(1);
    if (typeof window !== 'undefined' && window.location.hash) {
      try {
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}`,
        );
      } catch {
        // Ignore restricted history environments.
      }
    }
  }

  function handleUpdateInput(patch: Partial<WorkflowInput>) {
    hasUserModifiedRef.current = true;
    setInput((prev) => ({ ...prev, ...patch }));
  }

  function handleApplyFix(patch: Partial<WorkflowInput>) {
    hasUserModifiedRef.current = true;
    setPreviousInputSnapshot(input);
    setInput((prev) => ({ ...prev, ...patch }));
  }

  function handleUndoFix() {
    if (!previousInputSnapshot) {
      return;
    }
    hasUserModifiedRef.current = true;
    setInput(previousInputSnapshot);
    setPreviousInputSnapshot(null);
  }

  return (
    <div className="min-h-screen bg-canvas text-ink overflow-x-hidden">
      <VerdictHeader input={input} onStartOver={handleStartOver} />

      <main className="mx-auto max-w-5xl px-3 py-5 sm:px-6 sm:py-7 space-y-5">
        <WizardStepper
          activeStep={activeStep}
          maxVisitedStep={maxVisitedStep}
          onSelectStep={(step) => setActiveStep(step)}
        />

        {activeStep === 1 ? (
          <StepChooseScenario
            activePresetId={input.presetId}
            onSelectScenario={handleSelectScenario}
          />
        ) : null}

        {activeStep === 2 ? (
          <StepWorkload
            input={input}
            report={report}
            onChange={handleUpdateInput}
            onOpenAssumptions={() => setIsAssumptionsOpen(true)}
            onNextStep={() => navigateToStep(3)}
          />
        ) : null}

        {activeStep === 3 ? (
          <StepDiagnosis
            input={input}
            report={report}
            onInspectProofChart={() => setIsProofChartOpen(true)}
            onNextStep={() => navigateToStep(4)}
          />
        ) : null}

        {activeStep === 4 ? (
          <StepRemediation
            input={input}
            report={report}
            canUndo={previousInputSnapshot !== null}
            onApplyFix={handleApplyFix}
            onUndoFix={handleUndoFix}
            onOpenSandbox={() => setIsAssumptionsOpen(true)}
            onNextStep={() => navigateToStep(5)}
          />
        ) : null}

        {activeStep === 5 ? <StepExport input={input} report={report} /> : null}
      </main>

      <AssumptionsModal
        isOpen={isAssumptionsOpen}
        onClose={() => setIsAssumptionsOpen(false)}
        input={input}
        report={report}
        onChange={handleUpdateInput}
      />

      <ProofChartModal
        isOpen={isProofChartOpen}
        onClose={() => setIsProofChartOpen(false)}
        input={input}
        report={report}
        resetEpoch={resetEpoch}
      />
    </div>
  );
}

export default App;
