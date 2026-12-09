import { evaluateGates } from './gates.ts';
import { computeAllQueueStates } from './queuing.ts';
import { computeAsymmetricRisk } from './risk.ts';
import { computeTcoCurve } from './tco.ts';
import { evaluateTriad } from './triad.ts';
import type { ReadinessReport, WorkflowInput } from '../types/readiness.ts';

export { computeAllQueueStates, computeCycleGainPct, computeStateQueueMetrics } from './queuing.ts';
export { computeAsymmetricRisk } from './risk.ts';
export { computeTcoCurve, computeTcoForTeams } from './tco.ts';
export { evaluateTriad } from './triad.ts';
export { evaluateGates } from './gates.ts';

/**
 * Runs the full deterministic deployment readiness simulation for a workflow configuration.
 */
export function evaluateReadiness(input: WorkflowInput): ReadinessReport {
  const queueResult = computeAllQueueStates(input);
  const risk = computeAsymmetricRisk(
    input,
    queueResult.baseline,
    queueResult.aiBridged,
  );
  const { triadTrap, triadDiagnosis } = evaluateTriad(input);
  const { tcoCurve, tcoBreakEvenTeam } = computeTcoCurve();
  const gatesSummary = evaluateGates({
    input,
    baseline: queueResult.baseline,
    aiNaive: queueResult.aiNaive,
    aiBridged: queueResult.aiBridged,
    risk,
  });

  return {
    overallVerdict: gatesSummary.overallVerdict,
    passedGateCount: gatesSummary.passedGateCount,
    firstFailedGate: gatesSummary.firstFailedGate,
    gates: gatesSummary.gates,
    baseline: queueResult.baseline,
    aiNaive: queueResult.aiNaive,
    aiBridged: queueResult.aiBridged,
    naiveVsBaselineCycleGainPct: queueResult.naiveVsBaselineCycleGainPct,
    bridgedVsNaiveCycleGainPct: queueResult.bridgedVsNaiveCycleGainPct,
    risk,
    triadTrap,
    triadDiagnosis,
    tcoCurve,
    tcoBreakEvenTeam,
  };
}
