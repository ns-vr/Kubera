/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ExperimentConfig, ScenarioId } from './types';

export interface ScenarioPreset {
  id: ScenarioId;
  name: string;
  shortLabel: string;
  hypothesis: string;
  description: string;
  configOverrides: Partial<ExperimentConfig>;
}

export const DEFAULT_CONFIG: ExperimentConfig = {
  id: 'exp-baseline-default',
  name: 'Baseline Interbank Settlement',
  description: 'Normal payment processing with minimal acknowledgement delay and disciplined waiting behaviour.',
  scenarioId: 'baseline',
  datasetId: 'ds-synthetic-rtgs-16',
  createdAt: new Date('2026-01-15T09:00:00Z').toISOString(),

  numInstitutions: 16,
  connectivity: 0.42,
  initialLiquidityTotal: 1600,
  liquidityDistribution: 'tiered_hub_spoke',
  transactionVolumePerTick: 10,
  avgPaymentSize: 18,

  ackDelayProbability: 0.08,
  delayDistribution: 'exponential',
  meanAckDelayTicks: 2,
  executionUncertaintyProb: 0.04,
  recoveryBehaviour: 'eventual',

  retryPolicy: 'none',
  waitTimeoutTicks: 6,
  reservationPolicy: 'none',
  reservationRatio: 0.25,
  decisionThreshold: 0.55,
  decisionNoise: 0.12,
  allowRerouting: true,

  sharedInfoCorrelation: 0.15,
  decisionNoiseCorrelation: 0.1,
  policySimilarity: 0.45,
  correlatedResponseProb: 0.12,

  totalPeriods: 120,
  seed: 42019,
  repetitions: 5,
};

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'baseline',
    name: 'Baseline',
    shortLabel: 'Baseline',
    hypothesis: 'Under rapid, reliable acknowledgements, liquidity circulates without systemic backlog accumulation.',
    description: 'Normal RTGS-style payment processing with low acknowledgement latency (8%) and no speculative retries or precautionary hoarding.',
    configOverrides: {
      scenarioId: 'baseline',
      name: 'Baseline Interbank Settlement',
      ackDelayProbability: 0.08,
      delayDistribution: 'exponential',
      meanAckDelayTicks: 2,
      executionUncertaintyProb: 0.04,
      recoveryBehaviour: 'eventual',
      retryPolicy: 'none',
      reservationPolicy: 'none',
      reservationRatio: 0.0,
      sharedInfoCorrelation: 0.15,
      decisionNoiseCorrelation: 0.1,
      policySimilarity: 0.45,
      correlatedResponseProb: 0.1,
    },
  },
  {
    id: 'ack_delay',
    name: 'Acknowledgement Delay',
    shortLabel: 'Ack Delay',
    hypothesis: 'Elevated confirmation latency increases in-transit opacity even when settlement execution succeeds.',
    description: 'Simulates slow messaging rails where 52% of confirmations experience log-normal delays averaging 7 periods without retry logic.',
    configOverrides: {
      scenarioId: 'ack_delay',
      name: 'Acknowledgement Delay Study',
      ackDelayProbability: 0.52,
      delayDistribution: 'lognormal',
      meanAckDelayTicks: 7,
      executionUncertaintyProb: 0.22,
      recoveryBehaviour: 'eventual',
      retryPolicy: 'none',
      reservationPolicy: 'none',
      reservationRatio: 0.0,
      sharedInfoCorrelation: 0.2,
      decisionNoiseCorrelation: 0.12,
      policySimilarity: 0.5,
      correlatedResponseProb: 0.15,
    },
  },
  {
    id: 'execution_uncertainty',
    name: 'Execution Uncertainty',
    shortLabel: 'Exec Uncertainty',
    hypothesis: 'Ambiguous post-execution states decouple sender balance beliefs from actual settlement rail balances.',
    description: 'High probability (58%) that executed payments enter an ambiguous unconfirmed state with burst recovery behaviour.',
    configOverrides: {
      scenarioId: 'execution_uncertainty',
      name: 'Execution Uncertainty Regime',
      ackDelayProbability: 0.58,
      delayDistribution: 'heavy_tail',
      meanAckDelayTicks: 9,
      executionUncertaintyProb: 0.58,
      recoveryBehaviour: 'burst_recovery',
      retryPolicy: 'wait_timeout',
      waitTimeoutTicks: 8,
      reservationPolicy: 'none',
      sharedInfoCorrelation: 0.25,
      decisionNoiseCorrelation: 0.18,
      policySimilarity: 0.55,
      correlatedResponseProb: 0.2,
    },
  },
  {
    id: 'retry_behaviour',
    name: 'Retry Behaviour',
    shortLabel: 'Retry Policy',
    hypothesis: 'Retrying unconfirmed payments can induce duplicate debits and accelerate local liquidity depletion.',
    description: 'Institutions aggressively resubmit payments whose acknowledgement remains unresolved beyond a short timeout window.',
    configOverrides: {
      scenarioId: 'retry_behaviour',
      name: 'Aggressive Retry Experiment',
      ackDelayProbability: 0.45,
      delayDistribution: 'lognormal',
      meanAckDelayTicks: 6,
      executionUncertaintyProb: 0.48,
      recoveryBehaviour: 'eventual',
      retryPolicy: 'aggressive',
      waitTimeoutTicks: 3,
      reservationPolicy: 'none',
      reservationRatio: 0.0,
      sharedInfoCorrelation: 0.25,
      decisionNoiseCorrelation: 0.15,
      policySimilarity: 0.65,
      correlatedResponseProb: 0.25,
    },
  },
  {
    id: 'liquidity_reservation',
    name: 'Liquidity Reservation',
    shortLabel: 'Reservation',
    hypothesis: 'Precautionary hoarding protects individual banks locally but can shrink circulating aggregate liquidity.',
    description: 'Institutions withhold liquidity equal to 85% of their uncertain unconfirmed obligations while waiting for final confirmation.',
    configOverrides: {
      scenarioId: 'liquidity_reservation',
      name: 'Liquidity Reservation Study',
      ackDelayProbability: 0.48,
      delayDistribution: 'lognormal',
      meanAckDelayTicks: 7,
      executionUncertaintyProb: 0.42,
      recoveryBehaviour: 'eventual',
      retryPolicy: 'wait_timeout',
      waitTimeoutTicks: 7,
      reservationPolicy: 'conservative',
      reservationRatio: 0.85,
      decisionThreshold: 0.38,
      sharedInfoCorrelation: 0.22,
      decisionNoiseCorrelation: 0.14,
      policySimilarity: 0.6,
      correlatedResponseProb: 0.22,
    },
  },
  {
    id: 'correlated_decisions',
    name: 'Correlated Decisions',
    shortLabel: 'Correlated',
    hypothesis: 'Shared signals and homogeneous policies synchronize defensive responses across counterparties (effect magnitude tested empirically).',
    description: 'Strong shared information correlation (0.85), policy similarity (0.90), and synchronized decision noise across institutions.',
    configOverrides: {
      scenarioId: 'correlated_decisions',
      name: 'Correlated Autonomous Response',
      ackDelayProbability: 0.4,
      delayDistribution: 'heavy_tail',
      meanAckDelayTicks: 6,
      executionUncertaintyProb: 0.38,
      recoveryBehaviour: 'burst_recovery',
      retryPolicy: 'adaptive_backoff',
      waitTimeoutTicks: 5,
      reservationPolicy: 'dynamic_stress',
      reservationRatio: 0.65,
      decisionThreshold: 0.42,
      sharedInfoCorrelation: 0.85,
      decisionNoiseCorrelation: 0.82,
      policySimilarity: 0.9,
      correlatedResponseProb: 0.78,
    },
  },
  {
    id: 'combined_stress',
    name: 'Combined Stress',
    shortLabel: 'Combined Stress',
    hypothesis: 'Evaluate whether interacting uncertainty, retries, hoarding, and correlation compound liquidity shortfall non-linearly.',
    description: 'Full interaction stress test combining heavy-tailed confirmation delays, missing ACKs, aggressive retries, precautionary reservation, and high correlation.',
    configOverrides: {
      scenarioId: 'combined_stress',
      name: 'Combined Systemic Stress',
      ackDelayProbability: 0.64,
      delayDistribution: 'heavy_tail',
      meanAckDelayTicks: 9,
      executionUncertaintyProb: 0.62,
      recoveryBehaviour: 'persistent_loss',
      retryPolicy: 'aggressive',
      waitTimeoutTicks: 3,
      reservationPolicy: 'conservative',
      reservationRatio: 0.95,
      decisionThreshold: 0.35,
      decisionNoise: 0.18,
      sharedInfoCorrelation: 0.82,
      decisionNoiseCorrelation: 0.76,
      policySimilarity: 0.88,
      correlatedResponseProb: 0.8,
      liquidityDistribution: 'stressed_tail',
    },
  },
];

export function applyScenarioPreset(
  current: ExperimentConfig,
  scenarioId: ScenarioId
): ExperimentConfig {
  const preset = SCENARIO_PRESETS.find((p) => p.id === scenarioId);
  if (!preset) return current;
  return {
    ...current,
    ...preset.configOverrides,
    id: `exp-${scenarioId}-${Date.now().toString(36)}`,
    description: preset.description,
    createdAt: new Date().toISOString(),
  };
}

export function getScenarioLabel(scenarioId: ScenarioId): string {
  if (scenarioId === 'custom') return 'Custom Configuration';
  return SCENARIO_PRESETS.find((p) => p.id === scenarioId)?.name ?? scenarioId;
}

export const PARAMETER_TOOLTIPS: Record<string, string> = {
  numInstitutions: 'Number of autonomous banking agents participating in the interbank payment network.',
  connectivity: 'Target probability of a directed bilateral payment relationship between any two institutions.',
  initialLiquidityTotal: 'Aggregate starting settlement liquidity ($M) distributed across all institutions.',
  liquidityDistribution: 'How initial liquidity is allocated: tiered hub-spoke mirrors real RTGS systems with core clearing banks.',
  transactionVolumePerTick: 'Mean Poisson arrival rate of newly initiated payments per simulation period.',
  avgPaymentSize: 'Expected nominal value ($M) of each newly initiated payment (log-normally dispersed).',
  ackDelayProbability: 'Probability that an executed payment experiences a delayed acknowledgement beyond immediate settlement.',
  delayDistribution: 'Statistical shape of confirmation delay: heavy-tail produces rare, prolonged communication blackouts.',
  meanAckDelayTicks: 'Expected delay duration (in simulation periods) when an acknowledgement is delayed.',
  executionUncertaintyProb: 'Probability that an executed payment enters an ambiguous state where sender cannot confirm execution.',
  recoveryBehaviour: 'How delayed acknowledgements resolve: burst recovery releases stalled confirmations simultaneously.',
  retryPolicy: 'Autonomous rule governing whether an institution resubmits an unconfirmed payment after timeout.',
  waitTimeoutTicks: 'Number of periods an institution waits for confirmation before triggering retry or escalation.',
  reservationPolicy: 'Rule for ring-fencing liquid funds against unconfirmed obligations awaiting acknowledgement.',
  reservationRatio: 'Multiplier of unconfirmed obligation value withheld from freely usable liquidity.',
  decisionThreshold: 'Institutional stress threshold (0-1) above which defensive deferrals or reservations activate.',
  decisionNoise: 'Idiosyncratic stochastic perturbation added to each agent decision evaluation.',
  sharedInfoCorrelation: 'Strength of common market signal observed simultaneously by all institutions.',
  decisionNoiseCorrelation: 'Correlation of random shocks across agents (models common data feeds or shared models).',
  policySimilarity: 'Degree of homogeneity in retry/reservation rules across the banking network.',
  correlatedResponseProb: 'Probability that agents align their action with the active cohort signal when uncertainty spikes.',
  seed: 'Integer seed for the deterministic Mulberry32 PRNG. Identical seeds reproduce exact simulation trajectories.',
  repetitions: 'Number of independent Monte Carlo replications (with offset seeds) used for confidence intervals.',
};
