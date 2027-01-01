/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ScenarioId =
  | 'baseline'
  | 'ack_delay'
  | 'execution_uncertainty'
  | 'retry_behaviour'
  | 'liquidity_reservation'
  | 'correlated_decisions'
  | 'combined_stress'
  | 'custom';

export type DelayDistribution = 'fixed' | 'exponential' | 'lognormal' | 'heavy_tail';
export type LiquidityDistribution = 'uniform' | 'tiered_hub_spoke' | 'concentrated' | 'stressed_tail';
export type RetryPolicy = 'none' | 'wait_timeout' | 'aggressive' | 'adaptive_backoff';
export type ReservationPolicy = 'none' | 'conservative' | 'proportional' | 'dynamic_stress';
export type RecoveryBehaviour = 'eventual' | 'burst_recovery' | 'persistent_loss';

/**
 * Core Execution Paradox separation:
 * 1. NOT_EXECUTED: Still queued, waiting for liquidity, or deferred by sender.
 * 2. EXECUTED_UNCONFIRMED: Liquidity already transferred on settlement rail, sender lacks ACK.
 * 3. CONFIRMED: Settlement executed AND final acknowledgement received by sender.
 */
export type PaymentExecutionState = 'NOT_EXECUTED' | 'EXECUTED_UNCONFIRMED' | 'CONFIRMED';

export type PaymentResolution = 'ACTIVE' | 'SETTLED' | 'DEFERRED' | 'DUPLICATE_RETRY' | 'REROUTED';

export type AgentActionType =
  | 'WAIT'
  | 'RETRY'
  | 'RESERVE_LIQUIDITY'
  | 'DEFER'
  | 'REROUTE'
  | 'RELEASE_RESERVE';

export interface ExperimentConfig {
  id: string;
  name: string;
  description: string;
  scenarioId: ScenarioId;
  datasetId: string;
  createdAt: string;

  // Financial network
  numInstitutions: number;
  connectivity: number; // 0.15 - 0.90
  initialLiquidityTotal: number; // in $M
  liquidityDistribution: LiquidityDistribution;
  transactionVolumePerTick: number; // mean new payments per tick
  avgPaymentSize: number; // in $M

  // Acknowledgement uncertainty
  ackDelayProbability: number; // 0 - 0.95
  delayDistribution: DelayDistribution;
  meanAckDelayTicks: number; // 1 - 20
  executionUncertaintyProb: number; // probability executed payment has missing/ambiguous ACK
  recoveryBehaviour: RecoveryBehaviour;

  // Agent behaviour
  retryPolicy: RetryPolicy;
  waitTimeoutTicks: number;
  reservationPolicy: ReservationPolicy;
  reservationRatio: number; // 0 - 1.5x of uncertain amount
  decisionThreshold: number; // stress threshold 0.1 - 0.9
  decisionNoise: number; // 0 - 0.5
  allowRerouting: boolean;

  // Correlation parameters
  sharedInfoCorrelation: number; // 0 - 1
  decisionNoiseCorrelation: number; // 0 - 1
  policySimilarity: number; // 0 - 1
  correlatedResponseProb: number; // 0 - 1

  // Simulation controls
  totalPeriods: number;
  seed: number;
  repetitions: number;
}

export interface Institution {
  id: string;
  code: string;
  name: string;
  tier: 'Tier 1' | 'Tier 2' | 'Regional';
  position: [number, number, number];
  initialLiquidity: number;
  availableLiquidity: number;
  reservedLiquidity: number;
  unconfirmedDebit: number; // debited on rail, awaiting ACK
  incomingQueueCount: number;
  incomingQueueValue: number;
  outgoingQueueCount: number;
  outgoingQueueValue: number;
  obligationsTotal: number;
  settledOutValue: number;
  settledInValue: number;
  shortfallAccumulated: number;
  retryCount: number;
  deferCount: number;
  waitCount: number;
  rerouteCount: number;
  stressLevel: number; // 0 - 1
  decisionPolicy: {
    retryPolicy: RetryPolicy;
    reservationPolicy: ReservationPolicy;
    waitTimeout: number;
    threshold: number;
  };
  lastAckDelayedCount: number;
  degreeCentrality: number;
  weightedCentrality: number;
  isStressed: boolean;
}

export interface NetworkEdge {
  id: string;
  source: string;
  target: string;
  weight: number; // baseline bilateral relationship weight
  activeVolume: number;
  activeCount: number;
  delayedAckCount: number;
  uncertainCount: number;
  congestion: number; // 0 - 1
}

export interface Payment {
  id: string;
  ref: string;
  senderId: string;
  receiverId: string;
  originalReceiverId?: string;
  amount: number;
  createdTick: number;
  executedTick: number | null;
  ackDueTick: number | null;
  confirmedTick: number | null;
  executionState: PaymentExecutionState;
  resolution: PaymentResolution;
  isRetryOf?: string;
  isDuplicateExecution?: boolean;
  retryAttempts: number;
  deferTicks: number;
  progress: number; // 0 - 1 for 3D particle position along arc
}

export interface AgentDecision {
  id: string;
  tick: number;
  institutionId: string;
  institutionCode: string;
  paymentRef: string;
  action: AgentActionType;
  reason: string;
  amountAffected: number;
  sharedSignalTriggered: boolean;
  correlatedCohortSize: number;
}

export type SimulationEventType =
  | 'PAYMENT_INITIATED'
  | 'PAYMENT_EXECUTED'
  | 'ACK_DELAYED'
  | 'STATE_UNCERTAIN'
  | 'RETRY_INITIATED'
  | 'DUPLICATE_DEBIT'
  | 'LIQUIDITY_RESERVED'
  | 'RESERVE_RELEASED'
  | 'PAYMENT_DEFERRED'
  | 'PAYMENT_REROUTED'
  | 'PAYMENT_SETTLED'
  | 'LIQUIDITY_SHORTFALL';

export interface SimulationEvent {
  id: string;
  tick: number;
  timestamp: string;
  type: SimulationEventType;
  institutionId: string;
  institutionCode: string;
  counterpartyCode?: string;
  paymentRef: string;
  amount: number;
  message: string;
  severity: 'info' | 'success' | 'warning' | 'critical';
}

export interface TimeSeriesPoint {
  tick: number;
  availableLiquidity: number;
  reservedLiquidity: number;
  unconfirmedLiquidity: number;
  liquidityUtilization: number; // %
  cumulativeShortfall: number;
  periodShortfall: number;
  backlogCount: number;
  backlogValue: number;
  avgQueueLength: number;
  maxQueueLength: number;
  ackConfirmedCount: number;
  ackDelayedCount: number;
  ackUncertainCount: number;
  avgAckDelay: number;
  incomingPayments: number;
  outgoingPayments: number;
  completedTransactions: number;
  retriedTransactions: number;
  duplicateExecutions: number;
  deferredTransactions: number;
  reroutedTransactions: number;
  throughput: number;
  stressedInstitutions: number;
  congestionIndex: number; // 0 - 1
  decisionCorrelation: number; // 0 - 1 instantaneous cohort alignment
  completionRate: number; // %
}

export interface SimulationState {
  tick: number;
  totalPeriods: number;
  status: 'idle' | 'running' | 'paused' | 'completed';
  seed: number;
  config: ExperimentConfig;
  institutions: Institution[];
  edges: NetworkEdge[];
  payments: Payment[]; // active + bounded recent history for UI/3D
  allPaymentsCount: number;
  events: SimulationEvent[];
  decisions: AgentDecision[];
  timeSeries: TimeSeriesPoint[];
  // Cumulative counters
  totalInitiated: number;
  totalExecuted: number;
  totalConfirmed: number;
  totalDelayedAcks: number;
  totalUncertainNow: number;
  totalRetries: number;
  totalDuplicateDebits: number;
  totalDeferred: number;
  totalRerouted: number;
  totalShortfallEvents: number;
  totalShortfallValue: number;
  totalAckDelaySum: number;
  totalAckSamples: number;
  networkDensity: number;
  hhiConcentration: number;
  sharedSignalActive: boolean;
  lastSignalStrength: number;
}

export interface RunSummaryMetrics {
  finalAvailableLiquidity: number;
  minAvailableLiquidity: number;
  avgLiquidityUtilization: number;
  peakLiquidityUtilization: number;
  totalLiquidityShortfall: number;
  peakBacklogCount: number;
  peakBacklogValue: number;
  meanBacklogValue: number;
  backlogPersistenceRatio: number; // fraction of periods backlog > initial 10%
  completionRate: number; // %
  avgAckDelay: number;
  uncertainPeakCount: number;
  retryCount: number;
  duplicateDebitCount: number;
  totalReservedPeak: number;
  waitDecisionCount: number;
  deferDecisionCount: number;
  rerouteDecisionCount: number;
  avgDecisionCorrelation: number;
  peakStressedInstitutions: number;
  meanCongestion: number;
  throughputPerTick: number;
}

export interface StatisticalSummary {
  metric: string;
  unit: string;
  mean: number;
  median: number;
  stdDev: number;
  min: number;
  max: number;
  ci95Low: number;
  ci95High: number;
  n: number;
}

export interface SimulationRun {
  id: string;
  name: string;
  scenarioId: ScenarioId;
  datasetId: string;
  datasetName: string;
  isSyntheticData: boolean;
  createdAt: string;
  seed: number;
  repetitions: number;
  config: ExperimentConfig;
  summary: RunSummaryMetrics;
  timeSeries: TimeSeriesPoint[];
  repetitionSummaries: RunSummaryMetrics[];
  stats: StatisticalSummary[];
  notes: string;
  finalInstitutions: Institution[];
  networkDensity: number;
  hhiConcentration: number;
  correlationMatrix: {
    labels: string[];
    values: number[][];
  };
  sampleTransactions: Payment[];
  sampleEvents: SimulationEvent[];
  sampleDecisions: AgentDecision[];
}

export interface ColumnMapping {
  timestamp: string;
  sender: string;
  receiver: string;
  amount: string;
  ackStatus?: string;
  ackDelay?: string;
  liquidity?: string;
}

export interface DatasetValidationIssue {
  row: number;
  column: string;
  severity: 'warning' | 'error';
  message: string;
}

export interface DatasetRecord {
  id: string;
  name: string;
  sourceType: 'built_in_synthetic' | 'uploaded_csv';
  description: string;
  uploadedAt: string;
  fileSizeBytes: number;
  recordCount: number;
  columnCount: number;
  columns: string[];
  rows: Record<string, string | number>[];
  mapping: ColumnMapping | null;
  status: 'validated' | 'needs_mapping' | 'issues_found';
  missingValueCount: number;
  invalidTimestampCount: number;
  issues: DatasetValidationIssue[];
  derivedStats?: {
    uniqueInstitutions: number;
    totalVolume: number;
    avgTransactionSize: number;
    observedDelayRate: number;
    meanObservedDelay: number;
  };
}

export interface UserSession {
  email: string;
  name: string;
  role: string;
  mode: 'demo_local' | 'prototype_local';
  signedInAt: string;
  rememberMe: boolean;
}
