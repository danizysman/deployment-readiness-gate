import { useEffect, useMemo, useRef, useState } from 'react';
import { CycleWaterfallChart } from './components/charts/CycleWaterfallChart.tsx';
import { TcoScalingChart } from './components/charts/TcoScalingChart.tsx';
import { TriadMatrixCard } from './components/charts/TriadMatrixCard.tsx';
import { ExportToolbar } from './components/ExportToolbar.tsx';
import { GateAccordion } from './components/GateAccordion.tsx';
import { PresetBar } from './components/PresetBar.tsx';
import { SensitivityControls } from './components/SensitivityControls.tsx';
import { TriadInputs } from './components/TriadInputs.tsx';
import { VerdictHeader } from './components/VerdictHeader.tsx';
import { evaluateReadiness } from './engine/index.ts';
import type { WorkflowInput } from './types/readiness.ts';
import {
  buildShareUrl,
  clonePresetInput,
  hydrateWorkflowFromHash,
  parseWorkflowFromHash,
} from './utils/shareUrl.ts';

const HASH_SYNC_DEBOUNCE_MS = 200;

export function App() {
  const [input, setInput] = useState<WorkflowInput>(() =>
    hydrateWorkflowFromHash(
      typeof window !== 'undefined' ? window.location.hash : '',
    ),
  );
  const [resetEpoch, setResetEpoch] = useState(0);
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
        setResetEpoch((epoch) => epoch + 1);
      }
    }

    window.addEventListener('hashchange', handleHashChange);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  function handleSelectPreset(presetId: string) {
    hasUserModifiedRef.current = true;
    setInput(clonePresetInput(presetId));
    setResetEpoch((epoch) => epoch + 1);
  }

  function handleResetPreset() {
    hasUserModifiedRef.current = true;
    setInput(clonePresetInput(input.presetId));
    setResetEpoch((epoch) => epoch + 1);
  }

  function handleUpdateInput(patch: Partial<WorkflowInput>) {
    hasUserModifiedRef.current = true;
    setInput((prev) => ({ ...prev, ...patch }));
  }

  return (
    <div className="min-h-screen bg-canvas text-ink overflow-x-hidden">
      <VerdictHeader input={input} report={report} />

      <main className="mx-auto max-w-7xl px-3 py-4 sm:px-6 sm:py-6 space-y-5">
        <PresetBar
          activePresetId={input.presetId}
          workflowTitle={input.title}
          onSelectPreset={handleSelectPreset}
          onTitleChange={(title) => handleUpdateInput({ title })}
          onResetPreset={handleResetPreset}
        />

        <ExportToolbar input={input} report={report} />

        <section
          aria-label="Queuing and TCO Visual Diagnostics"
          className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
        >
          <div className="lg:col-span-6 min-w-0">
            <CycleWaterfallChart report={report} />
          </div>
          <div className="lg:col-span-6 min-w-0">
            <TcoScalingChart
              report={report}
              targetTeamCount={input.targetTeamCount}
              usesSharedSkillFoundation={input.usesSharedSkillFoundation}
            />
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 min-w-0 space-y-5">
            <GateAccordion
              key={`${input.presetId}-${resetEpoch}`}
              gates={report.gates}
              firstFailedGate={report.firstFailedGate}
              input={input}
              report={report}
              onChange={handleUpdateInput}
            />

            <TriadMatrixCard
              techScore={input.triadTechScore}
              govScore={input.triadGovScore}
              orgScore={input.triadOrgScore}
              triadTrap={report.triadTrap}
              triadDiagnosis={report.triadDiagnosis}
            />

            <TriadInputs
              input={input}
              triadTrap={report.triadTrap}
              triadDiagnosis={report.triadDiagnosis}
              onChange={handleUpdateInput}
            />
          </div>

          <div className="lg:col-span-5 min-w-0">
            <SensitivityControls
              key={`${input.presetId}-${resetEpoch}`}
              input={input}
              report={report}
              onChange={handleUpdateInput}
            />
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
