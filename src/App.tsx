import { X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DiagnosticChartStage } from './components/charts/DiagnosticChartStage.tsx';
import { ExportToolbar } from './components/ExportToolbar.tsx';
import { GateAccordion } from './components/GateAccordion.tsx';
import { PresetBar } from './components/PresetBar.tsx';
import { RemediationCard } from './components/RemediationCard.tsx';
import { SensitivityControls } from './components/SensitivityControls.tsx';
import { StoryHeader } from './components/StoryHeader.tsx';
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
const DESKTOP_DRAWER_BREAKPOINT = 1024;

function getInitialDrawerOpen(): boolean {
  if (typeof window === 'undefined') {
    return true;
  }
  return window.innerWidth >= DESKTOP_DRAWER_BREAKPOINT;
}

export function App() {
  const [input, setInput] = useState<WorkflowInput>(() =>
    hydrateWorkflowFromHash(
      typeof window !== 'undefined' ? window.location.hash : '',
    ),
  );
  const [resetEpoch, setResetEpoch] = useState(0);
  const [previousInputSnapshot, setPreviousInputSnapshot] = useState<WorkflowInput | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(getInitialDrawerOpen);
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
      }
    }

    window.addEventListener('hashchange', handleHashChange);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  useEffect(() => {
    if (!isDrawerOpen || typeof window === 'undefined') {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && window.innerWidth < DESKTOP_DRAWER_BREAKPOINT) {
        setIsDrawerOpen(false);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDrawerOpen]);

  function handleSelectPreset(presetId: string) {
    hasUserModifiedRef.current = true;
    setInput(clonePresetInput(presetId));
    setPreviousInputSnapshot(null);
    setResetEpoch((epoch) => epoch + 1);
  }

  function handleResetPreset() {
    hasUserModifiedRef.current = true;
    setInput(clonePresetInput(input.presetId));
    setPreviousInputSnapshot(null);
    setResetEpoch((epoch) => epoch + 1);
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
      <VerdictHeader
        input={input}
        report={report}
        isDrawerOpen={isDrawerOpen}
        onToggleDrawer={() => setIsDrawerOpen((prev) => !prev)}
      />

      <main className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-7 space-y-6">
        <StoryHeader />

        <PresetBar
          activePresetId={input.presetId}
          workflowTitle={input.title}
          onSelectPreset={handleSelectPreset}
          onTitleChange={(title) => handleUpdateInput({ title })}
          onResetPreset={handleResetPreset}
          onOpenControls={() => setIsDrawerOpen(true)}
        />

        <div className="lg:flex lg:items-start lg:gap-6">
          {isDrawerOpen ? (
            <>
              <div
                aria-hidden="true"
                data-testid="config-drawer-backdrop"
                onClick={() => setIsDrawerOpen(false)}
                className="no-print fixed inset-0 z-40 bg-ink/40 backdrop-blur-[1px] lg:hidden"
              />
              <div
                id="configuration-drawer"
                aria-label="Workflow Configuration Drawer"
                data-testid="config-drawer"
                className="no-print fixed inset-y-0 left-0 z-50 w-full max-w-[380px] overflow-y-auto overflow-x-hidden border-r border-border bg-canvas p-3 shadow-xl lg:static lg:z-auto lg:w-[380px] lg:max-w-none lg:shrink-0 lg:overflow-visible lg:border-r-0 lg:bg-transparent lg:p-0 lg:shadow-none space-y-5"
              >
                <div className="flex items-center justify-between gap-2 pb-1 lg:hidden">
                  <span className="font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Configuration
                  </span>
                  <button
                    type="button"
                    data-testid="drawer-close-btn"
                    aria-label="Close configuration drawer"
                    onClick={() => setIsDrawerOpen(false)}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface text-ink hover:border-terracotta-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <SensitivityControls
                  key={`${input.presetId}-${resetEpoch}`}
                  input={input}
                  report={report}
                  onChange={handleUpdateInput}
                >
                  <TriadInputs
                    input={input}
                    triadTrap={report.triadTrap}
                    triadDiagnosis={report.triadDiagnosis}
                    onChange={handleUpdateInput}
                    embedded
                  />
                </SensitivityControls>
              </div>
            </>
          ) : null}

          <div className="min-w-0 flex-1 space-y-5">
            <GateAccordion
              key={`${input.presetId}-${resetEpoch}`}
              gates={report.gates}
              firstFailedGate={report.firstFailedGate}
              input={input}
              report={report}
              onChange={handleUpdateInput}
            />

            <DiagnosticChartStage
              input={input}
              report={report}
              resetEpoch={resetEpoch}
            />

            <RemediationCard
              input={input}
              report={report}
              canUndo={previousInputSnapshot !== null}
              onApplyFix={handleApplyFix}
              onUndoFix={handleUndoFix}
            />

            <ExportToolbar input={input} report={report} />
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
