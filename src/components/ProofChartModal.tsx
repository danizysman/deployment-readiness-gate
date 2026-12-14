import type { ReadinessReport, WorkflowInput } from '../types/readiness.ts';
import { Modal } from './Modal.tsx';
import { DiagnosticChartStage } from './charts/DiagnosticChartStage.tsx';

interface ProofChartModalProps {
  isOpen: boolean;
  onClose: () => void;
  input: WorkflowInput;
  report: ReadinessReport;
  resetEpoch: number;
}

/**
 * Focused modal displaying the auto-matched Terracotta DiagnosticChartStage.
 */
export function ProofChartModal({
  isOpen,
  onClose,
  input,
  report,
  resetEpoch,
}: ProofChartModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      testId="proof-chart-modal"
      title="Diagnostic Proof Chart"
      subtitle="Visual queuing, TCO scaling, and Triad alignment curves computed from your workload parameters."
      maxWidthClass="max-w-4xl"
    >
      <DiagnosticChartStage
        input={input}
        report={report}
        resetEpoch={resetEpoch}
        inModal
      />
    </Modal>
  );
}
