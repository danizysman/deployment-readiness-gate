import { useMemo, useState } from 'react';
import { CycleWaterfallChart } from './components/charts/CycleWaterfallChart.tsx';
import { TcoScalingChart } from './components/charts/TcoScalingChart.tsx';
import { TriadMatrixCard } from './components/charts/TriadMatrixCard.tsx';
import { GateAccordion } from './components/GateAccordion.tsx';
import { PresetBar } from './components/PresetBar.tsx';
import { SensitivityControls } from './components/SensitivityControls.tsx';
import { TriadInputs } from './components/TriadInputs.tsx';
import { VerdictHeader } from './components/VerdictHeader.tsx';
import { DEFAULT_PRESET_ID, WORKFLOW_PRESETS, getPresetById } from './data/presets.ts';
import { evaluateReadiness } from './engine/index.ts';
import type { WorkflowInput } from './types/readiness.ts';

function clonePresetInput(presetId: string): WorkflowInput {
  const preset = getPresetById(presetId) ?? WORKFLOW_PRESETS[0];
  if (!preset) {
    throw new Error('No workflow presets configured.');
  }
  return { ...preset.input };
}

export function App() {
  const [input, setInput] = useState<WorkflowInput>(() =>
    clonePresetInput(DEFAULT_PRESET_ID),
  );
  const [resetEpoch, setResetEpoch] = useState(0);

  const report = useMemo(() => evaluateReadiness(input), [input]);

  function handleSelectPreset(presetId: string) {
    setInput(clonePresetInput(presetId));
    setResetEpoch((epoch) => epoch + 1);
  }

  function handleResetPreset() {
    setInput(clonePresetInput(input.presetId));
    setResetEpoch((epoch) => epoch + 1);
  }

  function handleUpdateInput(patch: Partial<WorkflowInput>) {
    setInput((prev) => ({ ...prev, ...patch }));
  }

  return (
    <div className="min-h-screen bg-kortex-bg text-slate-100 overflow-x-hidden">
      <main className="mx-auto max-w-7xl px-3 py-4 sm:px-6 sm:py-6 space-y-5">
        <PresetBar
          activePresetId={input.presetId}
          workflowTitle={input.title}
          onSelectPreset={handleSelectPreset}
          onTitleChange={(title) => handleUpdateInput({ title })}
          onResetPreset={handleResetPreset}
        />

        <VerdictHeader report={report} />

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
