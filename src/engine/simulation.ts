/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SeededPRNG } from './prng';
import { getScenarioLabel } from './scenarios';
import { buildCorrelationMatrix, mean, summarizeRepetitions } from './statistics';
import {
  AgentDecision,
  ExperimentConfig,
  Institution,
  NetworkEdge,
  Payment,
  RunSummaryMetrics,
  SimulationEvent,
  SimulationRun,
  SimulationState,
  TimeSeriesPoint,
} from './types';

const BANK_TEMPLATES: Array<{ code: string; name: string; tier: 'Tier 1' | 'Tier 2' | 'Regional' }> = [
  { code: 'MRDN', name: 'Meridian Clearing', tier: 'Tier 1' },
  { code: 'VGRD', name: 'Vanguard Reserve', tier: 'Tier 1' },
  { code: 'NSTR', name: 'Northstar Custody', tier: 'Tier 1' },
  { code: 'HLXN', name: 'Helix Interbank', tier: 'Tier 1' },
  { code: 'STRT', name: 'Strata Settlement', tier: 'Tier 2' },
  { code: 'ALTC', name: 'Altus Commercial', tier: 'Tier 2' },
  { code: 'PRSM', name: 'Prism Depository', tier: 'Tier 2' },
  { code: 'KRNV', name: 'Kronos Liquidity', tier: 'Tier 2' },
  { code: 'BRDG', name: 'Bridgeport Trust', tier: 'Tier 2' },
  { code: 'CLRS', name: 'Clarus Treasury', tier: 'Tier 2' },
  { code: 'ORBT', name: 'Orbit Regional', tier: 'Regional' },
  { code: 'VECT', name: 'Vector Credit', tier: 'Regional' },
  { code: 'FNDN', name: 'Foundry Bancorp', tier: 'Regional' },
  { code: 'AXON', name: 'Axon Clearing', tier: 'Regional' },
  { code: 'SLTN', name: 'Solstice Mutual', tier: 'Regional' },
  { code: 'MTRX', name: 'Metric Capital', tier: 'Regional' },
  { code: 'CRST', name: 'Crestline Bank', tier: 'Regional' },
  { code: 'AURA', name: 'Auriga Financial', tier: 'Regional' },
  { code: 'VLTG', name: 'Volta Treasury', tier: 'Regional' },
  { code: 'ZNTH', name: 'Zenith Savings', tier: 'Regional' },
  { code: 'LMIN', name: 'Lumen Federal', tier: 'Regional' },
  { code: 'BSCN', name: 'Beacon Mercantile', tier: 'Regional' },
  { code: 'TDRN', name: 'Tudor Clearing', tier: 'Regional' },
  { code: 'PNNL', name: 'Pinnacle Reserve', tier: 'Regional' },
];

export function formatSimClock(tick: number): string {
  const baseMinutes = 9 * 60 + tick * 4;
  const hh = Math.floor(baseMinutes / 60) % 24;
  const mm = baseMinutes % 60;
  const day = Math.floor(baseMinutes / (24 * 60)) + 1;
  return `D${day} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function generate3DPosition(
  index: number,
  total: number,
  tier: 'Tier 1' | 'Tier 2' | 'Regional',
  rng: SeededPRNG
): [number, number, number] {
  // Tier 1 core ring, Tier 2 mid ring, Regional outer 3D shell
  if (tier === 'Tier 1') {
    const coreCount = Math.max(1, Math.min(4, total));
    const angle = (index / coreCount) * Math.PI * 2 + 0.35;
    const radius = 2.6 + rng.range(-0.25, 0.25);
    return [
      Math.cos(angle) * radius,
      rng.range(-0.9, 1.1),
      Math.sin(angle) * radius,
    ];
  }
  if (tier === 'Tier 2') {
    const idx = index - 4;
    const count = Math.max(1, Math.min(6, total - 4));
    const angle = (idx / count) * Math.PI * 2 + 0.15;
    const radius = 5.4 + rng.range(-0.45, 0.45);
    return [
      Math.cos(angle) * radius,
      Math.sin(angle * 2) * 1.4 + rng.range(-0.4, 0.4),
      Math.sin(angle) * radius,
    ];
  }
  const idx = Math.max(0, index - 10);
  const count = Math.max(1, total - 10);
  const angle = (idx / count) * Math.PI * 2 + 0.6;
  const radius = 8.0 + rng.range(-0.6, 0.7);
  return [
    Math.cos(angle) * radius,
    Math.cos(angle * 3) * 2.2 + rng.range(-0.5, 0.5),
    Math.sin(angle) * radius,
  ];
}

function computeLiquidityShares(
  count: number,
  dist: ExperimentConfig['liquidityDistribution'],
  rng: SeededPRNG
): number[] {
  const weights: number[] = [];
  for (let i = 0; i < count; i++) {
    if (dist === 'uniform') {
      weights.push(1 + rng.range(-0.08, 0.08));
    } else if (dist === 'tiered_hub_spoke') {
      if (i < 4) weights.push(2.4 + rng.range(-0.15, 0.2));
      else if (i < 10) weights.push(1.25 + rng.range(-0.15, 0.15));
      else weights.push(0.65 + rng.range(-0.1, 0.15));
    } else if (dist === 'concentrated') {
      weights.push(i < 2 ? 4.5 : i < 6 ? 1.1 : 0.45);
    } else {
      // stressed_tail: a few peripheral institutions start thin
      weights.push(i < 4 ? 2.2 : i >= count - 4 ? 0.3 : 0.95);
    }
  }
  const sum = weights.reduce((a, b) => a + b, 0);
  return weights.map((w) => w / sum);
}

function sampleAckDelay(config: ExperimentConfig, rng: SeededPRNG): number {
  const m = Math.max(1, config.meanAckDelayTicks);
  let raw = m;
  if (config.delayDistribution === 'fixed') {
    raw = m;
  } else if (config.delayDistribution === 'exponential') {
    raw = rng.exponential(m);
  } else if (config.delayDistribution === 'lognormal') {
    raw = rng.lognormal(m, 0.65);
  } else {
    raw = rng.heavyTail(Math.max(1, m * 0.65), 1.8);
  }
  return Math.max(1, Math.min(35, Math.round(raw)));
}

/**
 * Class holding live deterministic runtime state for incremental ticking
 * and exact seed reproducibility.
 */
export class KuberaSimulationEngine {
  private rng: SeededPRNG;
  private eventSeq = 0;
  private paymentSeq = 0;
  private decisionSeq = 0;
  private burstQueue: Payment[] = [];
  private activePayments: Payment[] = [];
  private allPaymentsLog: Payment[] = [];
  private allEventsLog: SimulationEvent[] = [];
  private allDecisionsLog: AgentDecision[] = [];
  public state: SimulationState;

  constructor(config: ExperimentConfig, overrideSeed?: number) {
    const seed = overrideSeed ?? config.seed;
    this.rng = new SeededPRNG(seed);
    this.state = this.initializeState({ ...config, seed });
  }

  private initializeState(config: ExperimentConfig): SimulationState {
    const count = Math.max(6, Math.min(24, Math.round(config.numInstitutions)));
    const shares = computeLiquidityShares(count, config.liquidityDistribution, this.rng);

    const institutions: Institution[] = Array.from({ length: count }, (_, i) => {
      const tpl = BANK_TEMPLATES[i % BANK_TEMPLATES.length];
      const suffix = i >= BANK_TEMPLATES.length ? ` ${Math.floor(i / BANK_TEMPLATES.length) + 1}` : '';
      const tier: Institution['tier'] = i < 4 ? 'Tier 1' : i < 10 ? 'Tier 2' : 'Regional';
      const initialLiq = Number((config.initialLiquidityTotal * shares[i]).toFixed(2));
      const samePolicy = this.rng.next() < config.policySimilarity;

      return {
        id: `bank-${i + 1}`,
        code: `${tpl.code}${i >= BANK_TEMPLATES.length ? i + 1 : ''}`,
        name: `${tpl.name}${suffix}`,
        tier,
        position: generate3DPosition(i, count, tier, this.rng),
        initialLiquidity: initialLiq,
        availableLiquidity: initialLiq,
        reservedLiquidity: 0,
        unconfirmedDebit: 0,
        incomingQueueCount: 0,
        incomingQueueValue: 0,
        outgoingQueueCount: 0,
        outgoingQueueValue: 0,
        obligationsTotal: 0,
        settledOutValue: 0,
        settledInValue: 0,
        shortfallAccumulated: 0,
        retryCount: 0,
        deferCount: 0,
        waitCount: 0,
        rerouteCount: 0,
        stressLevel: 0,
        decisionPolicy: {
          retryPolicy: samePolicy
            ? config.retryPolicy
            : (['none', 'wait_timeout', 'adaptive_backoff'][this.rng.int(0, 2)] as Institution['decisionPolicy']['retryPolicy']),
          reservationPolicy: samePolicy
            ? config.reservationPolicy
            : (['none', 'proportional', 'conservative'][this.rng.int(0, 2)] as Institution['decisionPolicy']['reservationPolicy']),
          waitTimeout: Math.max(
            2,
            Math.round(config.waitTimeoutTicks + (samePolicy ? 0 : this.rng.range(-2, 3)))
          ),
          threshold: Math.max(
            0.15,
            Math.min(0.85, config.decisionThreshold + (samePolicy ? 0 : this.rng.range(-0.12, 0.12)))
          ),
        },
        lastAckDelayedCount: 0,
        degreeCentrality: 0,
        weightedCentrality: 0,
        isStressed: false,
      };
    });

    // Build directed network edges guaranteeing connectedness (ring backbone + preferential links)
    const edges: NetworkEdge[] = [];
    const edgeSet = new Set<string>();
    const addEdge = (srcIdx: number, tgtIdx: number, weight: number) => {
      if (srcIdx === tgtIdx) return;
      const key = `${srcIdx}->${tgtIdx}`;
      if (edgeSet.has(key)) return;
      edgeSet.add(key);
      edges.push({
        id: `e-${srcIdx + 1}-${tgtIdx + 1}`,
        source: institutions[srcIdx].id,
        target: institutions[tgtIdx].id,
        weight: Number(weight.toFixed(3)),
        activeVolume: 0,
        activeCount: 0,
        delayedAckCount: 0,
        uncertainCount: 0,
        congestion: 0,
      });
    };

    // Connected ring so every institution can reach the system
    for (let i = 0; i < count; i++) {
      const next = (i + 1) % count;
      addEdge(i, next, this.rng.range(0.6, 1.0));
      addEdge(next, i, this.rng.range(0.5, 0.95));
    }

    // Add probabilistic links weighted toward Tier 1 clearing hubs
    for (let i = 0; i < count; i++) {
      for (let j = 0; j < count; j++) {
        if (i === j) continue;
        const hubBoost = institutions[i].tier === 'Tier 1' || institutions[j].tier === 'Tier 1' ? 0.2 : -0.05;
        const p = Math.max(0.08, Math.min(0.95, config.connectivity + hubBoost));
        if (this.rng.next() < p) {
          addEdge(i, j, this.rng.range(0.35, 1.0));
        }
      }
    }

    // Compute degree centrality & density
    const outCounts = new Map<string, number>();
    const inCounts = new Map<string, number>();
    const weightSums = new Map<string, number>();
    for (const e of edges) {
      outCounts.set(e.source, (outCounts.get(e.source) ?? 0) + 1);
      inCounts.set(e.target, (inCounts.get(e.target) ?? 0) + 1);
      weightSums.set(e.source, (weightSums.get(e.source) ?? 0) + e.weight);
      weightSums.set(e.target, (weightSums.get(e.target) ?? 0) + e.weight);
    }
    const maxDeg = Math.max(1, 2 * (count - 1));
    const totalWeight = Array.from(weightSums.values()).reduce((a, b) => a + b, 0) || 1;
    for (const inst of institutions) {
      inst.degreeCentrality = Number(
        (((outCounts.get(inst.id) ?? 0) + (inCounts.get(inst.id) ?? 0)) / maxDeg).toFixed(3)
      );
      inst.weightedCentrality = Number(((weightSums.get(inst.id) ?? 0) / totalWeight).toFixed(3));
    }

    const networkDensity = Number((edges.length / Math.max(1, count * (count - 1))).toFixed(3));
    const hhiConcentration = Number(
      shares.reduce((acc, s) => acc + s * s, 0).toFixed(4)
    );

    const initialPoint: TimeSeriesPoint = {
      tick: 0,
      availableLiquidity: config.initialLiquidityTotal,
      reservedLiquidity: 0,
      unconfirmedLiquidity: 0,
      liquidityUtilization: 0,
      cumulativeShortfall: 0,
      periodShortfall: 0,
      backlogCount: 0,
      backlogValue: 0,
      avgQueueLength: 0,
      maxQueueLength: 0,
      ackConfirmedCount: 0,
      ackDelayedCount: 0,
      ackUncertainCount: 0,
      avgAckDelay: 0,
      incomingPayments: 0,
      outgoingPayments: 0,
      completedTransactions: 0,
      retriedTransactions: 0,
      duplicateExecutions: 0,
      deferredTransactions: 0,
      reroutedTransactions: 0,
      throughput: 0,
      stressedInstitutions: 0,
      congestionIndex: 0,
      decisionCorrelation: 0,
      completionRate: 100,
    };

    return {
      tick: 0,
      totalPeriods: config.totalPeriods,
      status: 'idle',
      seed: config.seed,
      config,
      institutions,
      edges,
      payments: [],
      allPaymentsCount: 0,
      events: [],
      decisions: [],
      timeSeries: [initialPoint],
      totalInitiated: 0,
      totalExecuted: 0,
      totalConfirmed: 0,
      totalDelayedAcks: 0,
      totalUncertainNow: 0,
      totalRetries: 0,
      totalDuplicateDebits: 0,
      totalDeferred: 0,
      totalRerouted: 0,
      totalShortfallEvents: 0,
      totalShortfallValue: 0,
      totalAckDelaySum: 0,
      totalAckSamples: 0,
      networkDensity,
      hhiConcentration,
      sharedSignalActive: false,
      lastSignalStrength: 0,
    };
  }

  private emitEvent(
    type: SimulationEvent['type'],
    inst: Institution,
    paymentRef: string,
    amount: number,
    message: string,
    severity: SimulationEvent['severity'],
    counterpartyCode?: string
  ) {
    const evt: SimulationEvent = {
      id: `evt-${++this.eventSeq}`,
      tick: this.state.tick,
      timestamp: formatSimClock(this.state.tick),
      type,
      institutionId: inst.id,
      institutionCode: inst.code,
      counterpartyCode,
      paymentRef,
      amount: Number(amount.toFixed(2)),
      message,
      severity,
    };
    this.allEventsLog.push(evt);
    this.state.events.unshift(evt);
    if (this.state.events.length > 140) {
      this.state.events.pop();
    }
  }

  private recordDecision(
    inst: Institution,
    paymentRef: string,
    action: AgentDecision['action'],
    reason: string,
    amountAffected: number,
    sharedSignalTriggered: boolean,
    correlatedCohortSize: number
  ) {
    const dec: AgentDecision = {
      id: `dec-${++this.decisionSeq}`,
      tick: this.state.tick,
      institutionId: inst.id,
      institutionCode: inst.code,
      paymentRef,
      action,
      reason,
      amountAffected: Number(amountAffected.toFixed(2)),
      sharedSignalTriggered,
      correlatedCohortSize,
    };
    this.allDecisionsLog.push(dec);
    this.state.decisions.unshift(dec);
    if (this.state.decisions.length > 180) {
      this.state.decisions.pop();
    }
  }

  /**
   * Advances simulation by exactly 1 discrete period.
   */
  public step(): SimulationState {
    if (this.state.tick >= this.state.totalPeriods) {
      this.state.status = 'completed';
      return this.state;
    }

    const cfg = this.state.config;
    const tick = this.state.tick + 1;
    this.state.tick = tick;

    const bankById = new Map<string, Institution>();
    for (const b of this.state.institutions) {
      bankById.set(b.id, b);
    }

    // Outgoing adjacency lookup
    const outEdgesByBank = new Map<string, NetworkEdge[]>();
    for (const e of this.state.edges) {
      const list = outEdgesByBank.get(e.source) ?? [];
      list.push(e);
      outEdgesByBank.set(e.source, list);
      e.activeVolume = 0;
      e.activeCount = 0;
      e.delayedAckCount = 0;
      e.uncertainCount = 0;
    }

    let periodIncoming = 0;
    let periodOutgoing = 0;
    let periodConfirmed = 0;
    let periodRetries = 0;
    let periodDuplicates = 0;
    let periodDeferred = 0;
    let periodRerouted = 0;
    let periodShortfall = 0;
    let periodAckDelaySum = 0;
    let periodAckDelayCount = 0;

    // 1. Common market / uncertainty signal for correlated decision modelling
    const uncertainBefore = this.activePayments.filter(
      (p) => p.executionState === 'EXECUTED_UNCONFIRMED' && p.resolution === 'ACTIVE'
    ).length;
    const uncertaintyPressure = Math.min(
      1,
      uncertainBefore / Math.max(4, cfg.transactionVolumePerTick * 1.4)
    );
    const commonNoise = this.rng.normal() * cfg.decisionNoise;
    const sharedSignalStrength = Math.min(
      1,
      Math.max(
        0,
        uncertaintyPressure * (0.4 + 0.6 * cfg.sharedInfoCorrelation) +
          (this.rng.next() < cfg.sharedInfoCorrelation * 0.25 ? 0.35 : 0)
      )
    );
    const sharedSignalActive = sharedSignalStrength >= cfg.decisionThreshold * 0.85;
    this.state.sharedSignalActive = sharedSignalActive;
    this.state.lastSignalStrength = Number(sharedSignalStrength.toFixed(3));

    // 2. Generate new interbank payment obligations (Poisson arrivals)
    const arrivalCount = Math.max(1, this.rng.poisson(cfg.transactionVolumePerTick));
    for (let i = 0; i < arrivalCount; i++) {
      const sender = this.state.institutions[this.rng.int(0, this.state.institutions.length - 1)];
      const candidates = outEdgesByBank.get(sender.id) ?? [];
      if (candidates.length === 0) continue;
      const edge = candidates[this.rng.int(0, candidates.length - 1)];
      const receiver = bankById.get(edge.target);
      if (!receiver) continue;

      const amount = Number(
        Math.max(1.2, this.rng.lognormal(cfg.avgPaymentSize, 0.52)).toFixed(2)
      );
      const ref = `TX-${String(tick).padStart(3, '0')}-${String(++this.paymentSeq).padStart(4, '0')}`;
      const pmt: Payment = {
        id: `pmt-${this.paymentSeq}`,
        ref,
        senderId: sender.id,
        receiverId: receiver.id,
        amount,
        createdTick: tick,
        executedTick: null,
        ackDueTick: null,
        confirmedTick: null,
        executionState: 'NOT_EXECUTED',
        resolution: 'ACTIVE',
        retryAttempts: 0,
        deferTicks: 0,
        progress: 0.05,
      };

      this.activePayments.push(pmt);
      this.allPaymentsLog.push(pmt);
      this.state.allPaymentsCount++;
      this.state.totalInitiated++;
      sender.obligationsTotal += amount;
      periodIncoming++;

      if (i < 4) {
        this.emitEvent(
          'PAYMENT_INITIATED',
          sender,
          pmt.ref,
          pmt.amount,
          `${sender.code} queued payment of $${pmt.amount.toFixed(1)}M to ${receiver.code}`,
          'info',
          receiver.code
        );
      }
    }

    // 3. Process pending acknowledgements (distinguishing execution from ACK receipt)
    const releaseBurstNow =
      cfg.recoveryBehaviour === 'burst_recovery' &&
      this.burstQueue.length > 0 &&
      (tick % 6 === 0 || this.rng.next() < 0.25);

    if (releaseBurstNow) {
      for (const bp of this.burstQueue) {
        if (bp.ackDueTick !== null && bp.ackDueTick > tick) {
          bp.ackDueTick = tick;
        }
      }
      this.burstQueue = [];
    }

    for (const pmt of this.activePayments) {
      if (pmt.executionState === 'EXECUTED_UNCONFIRMED' && pmt.resolution === 'ACTIVE') {
        if (pmt.ackDueTick !== null && tick >= pmt.ackDueTick) {
          const sender = bankById.get(pmt.senderId)!;
          const receiver = bankById.get(pmt.receiverId)!;
          const ackLatency = tick - (pmt.executedTick ?? tick);

          pmt.executionState = 'CONFIRMED';
          pmt.resolution = 'SETTLED';
          pmt.confirmedTick = tick;
          pmt.progress = 1;

          // Release sender's tracked unconfirmed balance & any associated reservation
          sender.unconfirmedDebit = Math.max(0, sender.unconfirmedDebit - pmt.amount);
          this.state.totalConfirmed++;
          this.state.totalAckDelaySum += ackLatency;
          this.state.totalAckSamples++;
          periodConfirmed++;
          periodAckDelaySum += ackLatency;
          periodAckDelayCount++;

          if (ackLatency > 2 || periodConfirmed <= 3) {
            this.emitEvent(
              'PAYMENT_SETTLED',
              sender,
              pmt.ref,
              pmt.amount,
              `ACK confirmed (${ackLatency}t latency) for ${sender.code} → ${receiver.code}`,
              'success',
              receiver.code
            );
          }

          // Reconcile liquidity reservation release proportional to remaining uncertain debits
          if (sender.reservedLiquidity > 0 && sender.unconfirmedDebit < sender.reservedLiquidity) {
            const release = Number(
              Math.min(sender.reservedLiquidity, sender.reservedLiquidity - sender.unconfirmedDebit * cfg.reservationRatio).toFixed(2)
            );
            if (release > 0.5) {
              sender.reservedLiquidity = Math.max(0, sender.reservedLiquidity - release);
              sender.availableLiquidity += release;
              this.recordDecision(
                sender,
                pmt.ref,
                'RELEASE_RESERVE',
                'Released precautionary reserve upon ACK confirmation',
                release,
                false,
                1
              );
              this.emitEvent(
                'RESERVE_RELEASED',
                sender,
                pmt.ref,
                release,
                `${sender.code} released $${release.toFixed(1)}M reserved liquidity`,
                'info'
              );
            }
          }
        }
      }
    }

    // 4. Autonomous Agent Decisions on EXECUTED_UNCONFIRMED payments (The Execution Paradox)
    const actionCountsThisTick: Record<string, number> = {
      WAIT: 0,
      RETRY: 0,
      RESERVE_LIQUIDITY: 0,
      DEFER: 0,
      REROUTE: 0,
    };

    const cohortTriggered =
      sharedSignalActive && this.rng.next() < cfg.correlatedResponseProb;
    const cohortSize = cohortTriggered
      ? Math.max(
          2,
          Math.round(this.state.institutions.length * (0.3 + 0.65 * cfg.sharedInfoCorrelation))
        )
      : 1;

    const newRetries: Payment[] = [];

    for (const pmt of this.activePayments) {
      if (pmt.executionState !== 'EXECUTED_UNCONFIRMED' || pmt.resolution !== 'ACTIVE') continue;
      const sender = bankById.get(pmt.senderId)!;
      const receiver = bankById.get(pmt.receiverId)!;
      const age = tick - (pmt.executedTick ?? tick);

      // Noise combining common shock & idiosyncratic component
      const idioNoise = this.rng.normal() * cfg.decisionNoise;
      const combinedNoise =
        cfg.decisionNoiseCorrelation * commonNoise +
        (1 - cfg.decisionNoiseCorrelation) * idioNoise;

      const localUncertainty = Math.min(
        1,
        sender.unconfirmedDebit / Math.max(10, sender.initialLiquidity * 0.4)
      );
      const effectiveStress = Math.max(
        0,
        Math.min(
          1,
          localUncertainty * (1 - cfg.sharedInfoCorrelation * 0.45) +
            sharedSignalStrength * (cfg.sharedInfoCorrelation * 0.55) +
            combinedNoise
        )
      );

      const timedOut = age >= sender.decisionPolicy.waitTimeout;
      const policy = sender.decisionPolicy.retryPolicy;
      const reservePol = sender.decisionPolicy.reservationPolicy;

      // Retry decision on unconfirmed (already executed!) payment
      const shouldRetry =
        policy !== 'none' &&
        pmt.retryAttempts < 2 &&
        (policy === 'aggressive'
          ? age >= Math.max(2, Math.floor(sender.decisionPolicy.waitTimeout * 0.7))
          : policy === 'adaptive_backoff'
          ? age >= sender.decisionPolicy.waitTimeout + pmt.retryAttempts * 2 &&
            (effectiveStress > sender.decisionPolicy.threshold || cohortTriggered)
          : timedOut);

      if (shouldRetry && sender.availableLiquidity >= pmt.amount) {
        // Because sender confuses missing ACK with non-execution, it submits a duplicate payment!
        sender.availableLiquidity -= pmt.amount;
        receiver.availableLiquidity += pmt.amount;
        sender.settledOutValue += pmt.amount;
        receiver.settledInValue += pmt.amount;
        sender.retryCount++;
        pmt.retryAttempts++;

        this.state.totalRetries++;
        this.state.totalDuplicateDebits++;
        periodRetries++;
        periodDuplicates++;
        periodOutgoing++;
        actionCountsThisTick.RETRY++;

        const retryRef = `${pmt.ref}-R${pmt.retryAttempts}`;
        const retryPmt: Payment = {
          id: `pmt-${++this.paymentSeq}`,
          ref: retryRef,
          senderId: sender.id,
          receiverId: receiver.id,
          amount: pmt.amount,
          createdTick: tick,
          executedTick: tick,
          ackDueTick: tick + sampleAckDelay(cfg, this.rng),
          confirmedTick: null,
          executionState: 'EXECUTED_UNCONFIRMED',
          resolution: 'DUPLICATE_RETRY',
          isRetryOf: pmt.ref,
          isDuplicateExecution: true,
          retryAttempts: pmt.retryAttempts,
          deferTicks: 0,
          progress: 0.35,
        };
        newRetries.push(retryPmt);
        this.allPaymentsLog.push(retryPmt);
        this.state.allPaymentsCount++;

        this.recordDecision(
          sender,
          pmt.ref,
          'RETRY',
          `No ACK after ${age}t; retried already-executed payment (duplicate debit)`,
          pmt.amount,
          cohortTriggered,
          cohortSize
        );
        this.emitEvent(
          'RETRY_INITIATED',
          sender,
          retryRef,
          pmt.amount,
          `${sender.code} retried unconfirmed ${pmt.ref} after ${age}t delay`,
          'warning',
          receiver.code
        );
        this.emitEvent(
          'DUPLICATE_DEBIT',
          sender,
          retryRef,
          pmt.amount,
          `Duplicate execution: $${pmt.amount.toFixed(1)}M double-debited from ${sender.code}`,
          'critical',
          receiver.code
        );
        continue;
      }

      // Precautionary Liquidity Reservation decision
      const shouldReserve =
        reservePol !== 'none' &&
        cfg.reservationRatio > 0 &&
        sender.availableLiquidity > pmt.amount * 0.35 &&
        (reservePol === 'conservative'
          ? age >= 1
          : reservePol === 'dynamic_stress'
          ? effectiveStress >= sender.decisionPolicy.threshold || cohortTriggered
          : age >= 2);

      if (shouldReserve) {
        const targetReserve = sender.unconfirmedDebit * cfg.reservationRatio;
        const needed = Math.max(0, targetReserve - sender.reservedLiquidity);
        const reserveAmt = Number(Math.min(needed, sender.availableLiquidity * 0.35).toFixed(2));
        if (reserveAmt >= 1.0) {
          sender.availableLiquidity -= reserveAmt;
          sender.reservedLiquidity += reserveAmt;
          actionCountsThisTick.RESERVE_LIQUIDITY++;
          this.recordDecision(
            sender,
            pmt.ref,
            'RESERVE_LIQUIDITY',
            `Ring-fenced $${reserveAmt.toFixed(1)}M against unconfirmed obligation`,
            reserveAmt,
            cohortTriggered,
            cohortSize
          );
          this.emitEvent(
            'LIQUIDITY_RESERVED',
            sender,
            pmt.ref,
            reserveAmt,
            `${sender.code} reserved $${reserveAmt.toFixed(1)}M while awaiting ACK`,
            'warning'
          );
          continue;
        }
      }

      // Default: WAIT for acknowledgement
      sender.waitCount++;
      actionCountsThisTick.WAIT++;
      if (age === Math.max(2, Math.floor(sender.decisionPolicy.waitTimeout / 2))) {
        this.recordDecision(
          sender,
          pmt.ref,
          'WAIT',
          `Held position waiting for delayed confirmation (${age}t elapsed)`,
          pmt.amount,
          cohortTriggered,
          cohortSize
        );
      }
    }

    if (newRetries.length > 0) {
      this.activePayments.push(...newRetries);
    }

    // 5. Attempt execution of NOT_EXECUTED payments in outgoing queues
    const pendingToExecute = this.activePayments
      .filter((p) => p.executionState === 'NOT_EXECUTED' && p.resolution !== 'SETTLED')
      .sort((a, b) => a.createdTick - b.createdTick);

    for (const pmt of pendingToExecute) {
      const sender = bankById.get(pmt.senderId)!;
      const receiver = bankById.get(pmt.receiverId)!;
      const reserveRatioStress =
        sender.initialLiquidity > 0
          ? (sender.reservedLiquidity + sender.unconfirmedDebit) / sender.initialLiquidity
          : 0;
      const shouldDeferByPolicy =
        cohortTriggered &&
        cfg.reservationPolicy !== 'none' &&
        reserveRatioStress > sender.decisionPolicy.threshold * 0.9 &&
        pmt.deferTicks < 4 &&
        this.rng.next() < cfg.correlatedResponseProb * 0.55;

      if (shouldDeferByPolicy) {
        pmt.deferTicks++;
        pmt.resolution = 'DEFERRED';
        sender.deferCount++;
        this.state.totalDeferred++;
        periodDeferred++;
        actionCountsThisTick.DEFER++;
        if (periodDeferred <= 3) {
          this.recordDecision(
            sender,
            pmt.ref,
            'DEFER',
            'Deferred outgoing payment under correlated uncertainty signal',
            pmt.amount,
            true,
            cohortSize
          );
          this.emitEvent(
            'PAYMENT_DEFERRED',
            sender,
            pmt.ref,
            pmt.amount,
            `${sender.code} deferred $${pmt.amount.toFixed(1)}M to ${receiver.code}`,
            'warning',
            receiver.code
          );
        }
        continue;
      }

      if (sender.availableLiquidity >= pmt.amount) {
        // Optional rerouting if destination edge is heavily congested
        let targetBank = receiver;
        if (cfg.allowRerouting && pmt.deferTicks >= 2 && this.rng.next() < 0.25) {
          const alts = (outEdgesByBank.get(sender.id) ?? []).filter(
            (e) => e.target !== receiver.id
          );
          if (alts.length > 0) {
            const altEdge = alts[this.rng.int(0, alts.length - 1)];
            const altBank = bankById.get(altEdge.target);
            if (altBank && !altBank.isStressed) {
              pmt.originalReceiverId = receiver.id;
              pmt.receiverId = altBank.id;
              targetBank = altBank;
              sender.rerouteCount++;
              this.state.totalRerouted++;
              periodRerouted++;
              actionCountsThisTick.REROUTE++;
              this.recordDecision(
                sender,
                pmt.ref,
                'REROUTE',
                `Rerouted congested payment via ${altBank.code}`,
                pmt.amount,
                false,
                1
              );
              this.emitEvent(
                'PAYMENT_REROUTED',
                sender,
                pmt.ref,
                pmt.amount,
                `${sender.code} rerouted ${pmt.ref} via ${altBank.code}`,
                'info',
                altBank.code
              );
            }
          }
        }

        // EXECUTE the payment (real funds move now!)
        sender.availableLiquidity -= pmt.amount;
        targetBank.availableLiquidity += pmt.amount;
        sender.settledOutValue += pmt.amount;
        targetBank.settledInValue += pmt.amount;
        pmt.executedTick = tick;
        this.state.totalExecuted++;
        periodOutgoing++;

        // Separate execution from acknowledgement!
        const isDelayed = this.rng.next() < cfg.ackDelayProbability;
        const isUncertain = isDelayed && this.rng.next() < cfg.executionUncertaintyProb;

        if (!isDelayed) {
          pmt.executionState = 'CONFIRMED';
          pmt.resolution = 'SETTLED';
          pmt.ackDueTick = tick;
          pmt.confirmedTick = tick;
          pmt.progress = 1;
          this.state.totalConfirmed++;
          this.state.totalAckSamples++;
          periodConfirmed++;
          periodAckDelayCount++;
        } else {
          const delay =
            cfg.recoveryBehaviour === 'persistent_loss' && isUncertain && this.rng.next() < 0.25
              ? Math.max(14, sampleAckDelay(cfg, this.rng) * 2)
              : sampleAckDelay(cfg, this.rng);
          pmt.executionState = 'EXECUTED_UNCONFIRMED';
          pmt.resolution = 'ACTIVE';
          pmt.ackDueTick = tick + delay;
          pmt.progress = 0.48;
          sender.unconfirmedDebit += pmt.amount;
          sender.lastAckDelayedCount++;
          this.state.totalDelayedAcks++;

          if (cfg.recoveryBehaviour === 'burst_recovery') {
            this.burstQueue.push(pmt);
          }

          if (isUncertain) {
            this.emitEvent(
              'STATE_UNCERTAIN',
              sender,
              pmt.ref,
              pmt.amount,
              `Executed payment ${pmt.ref} lacks ACK (state uncertain, ~${delay}t)`,
              'warning',
              targetBank.code
            );
          } else if (periodOutgoing <= 4) {
            this.emitEvent(
              'ACK_DELAYED',
              sender,
              pmt.ref,
              pmt.amount,
              `ACK delayed ${delay}t on ${sender.code} → ${targetBank.code}`,
              'warning',
              targetBank.code
            );
          }
        }
      } else {
        // Liquidity shortfall prevents execution (true NOT_EXECUTED backlog)
        pmt.deferTicks++;
        pmt.resolution = 'ACTIVE';
        const gap = Math.max(0, pmt.amount - sender.availableLiquidity);
        sender.shortfallAccumulated += gap;
        periodShortfall += gap;
        this.state.totalShortfallEvents++;
        this.state.totalShortfallValue += gap;
        if (periodShortfall < gap * 3) {
          this.emitEvent(
            'LIQUIDITY_SHORTFALL',
            sender,
            pmt.ref,
            gap,
            `${sender.code} shortfall $${gap.toFixed(1)}M on ${pmt.ref} (avail $${sender.availableLiquidity.toFixed(1)}M)`,
            'critical',
            receiver.code
          );
        }
      }
    }

    // 6. Recompute per-institution queues, stress, and edge congestion from live state
    for (const b of this.state.institutions) {
      b.incomingQueueCount = 0;
      b.incomingQueueValue = 0;
      b.outgoingQueueCount = 0;
      b.outgoingQueueValue = 0;
      b.lastAckDelayedCount = 0;
    }

    let backlogCount = 0;
    let backlogValue = 0;
    let uncertainNowCount = 0;
    let delayedNowCount = 0;
    let totalUnconfirmedVal = 0;

    const edgeMap = new Map<string, NetworkEdge>();
    for (const e of this.state.edges) edgeMap.set(`${e.source}->${e.target}`, e);

    for (const pmt of this.activePayments) {
      const sender = bankById.get(pmt.senderId);
      const receiver = bankById.get(pmt.receiverId);
      if (!sender || !receiver) continue;

      if (pmt.executionState === 'NOT_EXECUTED') {
        backlogCount++;
        backlogValue += pmt.amount;
        sender.outgoingQueueCount++;
        sender.outgoingQueueValue += pmt.amount;
        receiver.incomingQueueCount++;
        receiver.incomingQueueValue += pmt.amount;
        pmt.progress = Math.min(0.28, 0.08 + pmt.deferTicks * 0.04);
      } else if (pmt.executionState === 'EXECUTED_UNCONFIRMED' && pmt.resolution === 'ACTIVE') {
        uncertainNowCount++;
        delayedNowCount++;
        totalUnconfirmedVal += pmt.amount;
        sender.lastAckDelayedCount++;
        const due = pmt.ackDueTick ?? tick + 1;
        const execT = pmt.executedTick ?? tick;
        pmt.progress = Math.min(0.92, Math.max(0.35, (tick - execT) / Math.max(1, due - execT)));
      }

      const edge = edgeMap.get(`${pmt.senderId}->${pmt.receiverId}`);
      if (edge && pmt.resolution !== 'SETTLED') {
        edge.activeCount++;
        edge.activeVolume += pmt.amount;
        if (pmt.executionState === 'EXECUTED_UNCONFIRMED') {
          edge.delayedAckCount++;
          edge.uncertainCount++;
        }
      } else if (edge && pmt.confirmedTick === tick) {
        edge.activeCount++;
        edge.activeVolume += pmt.amount;
      }
    }

    // Also count duplicate retries that were executed this tick in edge activity
    for (const rp of newRetries) {
      const edge = edgeMap.get(`${rp.senderId}->${rp.receiverId}`);
      if (edge) {
        edge.activeCount++;
        edge.activeVolume += rp.amount;
        edge.uncertainCount++;
      }
    }

    for (const e of this.state.edges) {
      e.congestion = Number(
        Math.min(1, e.activeCount / 4 + e.delayedAckCount * 0.25 + e.activeVolume / 140).toFixed(3)
      );
    }

    let totalAvailable = 0;
    let totalReserved = 0;
    let maxQueue = 0;
    let stressedCount = 0;

    for (const b of this.state.institutions) {
      totalAvailable += b.availableLiquidity;
      totalReserved += b.reservedLiquidity;
      maxQueue = Math.max(maxQueue, b.outgoingQueueCount);

      const liqRatio = b.initialLiquidity > 0 ? b.availableLiquidity / b.initialLiquidity : 1;
      const queuePressure = b.initialLiquidity > 0 ? b.outgoingQueueValue / b.initialLiquidity : 0;
      const unconfPressure = b.initialLiquidity > 0 ? b.unconfirmedDebit / b.initialLiquidity : 0;
      const stress = Math.min(
        1,
        Math.max(0, (1 - Math.min(1.2, liqRatio)) * 0.7 + queuePressure * 0.45 + unconfPressure * 0.4)
      );
      b.stressLevel = Number(stress.toFixed(3));
      b.isStressed = stress >= 0.48 || b.availableLiquidity < b.initialLiquidity * 0.28;
      if (b.isStressed) stressedCount++;
    }

    this.state.totalUncertainNow = uncertainNowCount;

    const totalSystemPool = Math.max(1, cfg.initialLiquidityTotal);
    const utilization = Math.min(
      100,
      Math.max(
        0,
        ((totalSystemPool - totalAvailable) / totalSystemPool) * 100
      )
    );

    // Decision correlation index = concentration of agent actions this period (Herfindahl over action types)
    const totalActions = Object.values(actionCountsThisTick).reduce((a, b) => a + b, 0);
    let decisionCorrelation = 0;
    if (totalActions > 0) {
      let hhiAct = 0;
      for (const c of Object.values(actionCountsThisTick)) {
        const s = c / totalActions;
        hhiAct += s * s;
      }
      // Normalize slightly with shared signal strength
      decisionCorrelation = Number(
        Math.min(1, hhiAct * (0.55 + 0.45 * sharedSignalStrength)).toFixed(3)
      );
    }

    const avgCongestion =
      this.state.edges.length > 0
        ? this.state.edges.reduce((acc, e) => acc + e.congestion, 0) / this.state.edges.length
        : 0;

    const avgAckDelay =
      this.state.totalAckSamples > 0
        ? this.state.totalAckDelaySum / this.state.totalAckSamples
        : periodAckDelayCount > 0
        ? periodAckDelaySum / periodAckDelayCount
        : 0;

    const completionRate =
      this.state.totalInitiated > 0
        ? Math.min(100, (this.state.totalConfirmed / this.state.totalInitiated) * 100)
        : 100;

    const point: TimeSeriesPoint = {
      tick,
      availableLiquidity: Number(totalAvailable.toFixed(2)),
      reservedLiquidity: Number(totalReserved.toFixed(2)),
      unconfirmedLiquidity: Number(totalUnconfirmedVal.toFixed(2)),
      liquidityUtilization: Number(utilization.toFixed(2)),
      cumulativeShortfall: Number(this.state.totalShortfallValue.toFixed(2)),
      periodShortfall: Number(periodShortfall.toFixed(2)),
      backlogCount,
      backlogValue: Number(backlogValue.toFixed(2)),
      avgQueueLength: Number((backlogCount / this.state.institutions.length).toFixed(2)),
      maxQueueLength: maxQueue,
      ackConfirmedCount: this.state.totalConfirmed,
      ackDelayedCount: delayedNowCount,
      ackUncertainCount: uncertainNowCount,
      avgAckDelay: Number(avgAckDelay.toFixed(2)),
      incomingPayments: periodIncoming,
      outgoingPayments: periodOutgoing,
      completedTransactions: periodConfirmed,
      retriedTransactions: periodRetries,
      duplicateExecutions: periodDuplicates,
      deferredTransactions: periodDeferred,
      reroutedTransactions: periodRerouted,
      throughput: periodConfirmed,
      stressedInstitutions: stressedCount,
      congestionIndex: Number(avgCongestion.toFixed(3)),
      decisionCorrelation,
      completionRate: Number(completionRate.toFixed(2)),
    };
    this.state.timeSeries.push(point);

    // Prune settled payments older than 2 ticks from activePayments (keep full log separately)
    this.activePayments = this.activePayments.filter(
      (p) => p.resolution !== 'SETTLED' || (p.confirmedTick !== null && tick - p.confirmedTick <= 1)
    );
    // Bound live UI payment array for smooth 60fps rendering
    this.state.payments = this.activePayments.slice(-160);

    if (tick >= this.state.totalPeriods) {
      this.state.status = 'completed';
    }

    return this.state;
  }

  public getFullLogs() {
    return {
      payments: this.allPaymentsLog,
      events: this.allEventsLog,
      decisions: this.allDecisionsLog,
    };
  }

  public computeSummary(): RunSummaryMetrics {
    const ts = this.state.timeSeries;
    const initLiq = Math.max(1, this.state.config.initialLiquidityTotal);
    const backlogThreshold = initLiq * 0.05;
    const nonZeroTicks = ts.filter((p) => p.tick > 0);
    const backlogPersistence =
      nonZeroTicks.length > 0
        ? nonZeroTicks.filter((p) => p.backlogValue > backlogThreshold).length / nonZeroTicks.length
        : 0;
    const last = ts[ts.length - 1];

    return {
      finalAvailableLiquidity: last?.availableLiquidity ?? initLiq,
      minAvailableLiquidity: Math.min(...ts.map((p) => p.availableLiquidity)),
      avgLiquidityUtilization: Number(mean(ts.map((p) => p.liquidityUtilization)).toFixed(2)),
      peakLiquidityUtilization: Math.max(...ts.map((p) => p.liquidityUtilization)),
      totalLiquidityShortfall: Number(this.state.totalShortfallValue.toFixed(2)),
      peakBacklogCount: Math.max(...ts.map((p) => p.backlogCount)),
      peakBacklogValue: Math.max(...ts.map((p) => p.backlogValue)),
      meanBacklogValue: Number(mean(ts.map((p) => p.backlogValue)).toFixed(2)),
      backlogPersistenceRatio: Number(backlogPersistence.toFixed(3)),
      completionRate: last?.completionRate ?? 100,
      avgAckDelay: last?.avgAckDelay ?? 0,
      uncertainPeakCount: Math.max(...ts.map((p) => p.ackUncertainCount)),
      retryCount: this.state.totalRetries,
      duplicateDebitCount: this.state.totalDuplicateDebits,
      totalReservedPeak: Math.max(...ts.map((p) => p.reservedLiquidity)),
      waitDecisionCount: this.allDecisionsLog.filter((d) => d.action === 'WAIT').length,
      deferDecisionCount: this.state.totalDeferred,
      rerouteDecisionCount: this.state.totalRerouted,
      avgDecisionCorrelation: Number(mean(nonZeroTicks.map((p) => p.decisionCorrelation)).toFixed(3)),
      peakStressedInstitutions: Math.max(...ts.map((p) => p.stressedInstitutions)),
      meanCongestion: Number(mean(nonZeroTicks.map((p) => p.congestionIndex)).toFixed(3)),
      throughputPerTick: Number(
        (this.state.totalConfirmed / Math.max(1, this.state.tick)).toFixed(2)
      ),
    };
  }
}

/**
 * Executes a full reproducible multi-repetition Monte Carlo experiment batch
 * synchronously so researchers can compare configurations immediately.
 */
export function runExperimentBatch(
  config: ExperimentConfig,
  datasetName: string,
  isSyntheticData: boolean
): SimulationRun {
  const reps = Math.max(1, Math.min(20, Math.round(config.repetitions)));
  const repSummaries: RunSummaryMetrics[] = [];
  let primaryEngine: KuberaSimulationEngine | null = null;

  for (let r = 0; r < reps; r++) {
    const repSeed = config.seed + r * 7919;
    const engine = new KuberaSimulationEngine(config, repSeed);
    while (engine.state.tick < engine.state.totalPeriods) {
      engine.step();
    }
    repSummaries.push(engine.computeSummary());
    if (r === 0) primaryEngine = engine;
  }

  const engine = primaryEngine!;
  const logs = engine.getFullLogs();
  const primarySummary = repSummaries[0];
  const stats = summarizeRepetitions(repSummaries);
  const correlationMatrix = buildCorrelationMatrix(engine.state.timeSeries);

  const runName = config.name || `${getScenarioLabel(config.scenarioId)} Run`;

  return {
    id: `run-${Date.now().toString(36)}-${Math.floor(Math.random() * 999)}`,
    name: runName,
    scenarioId: config.scenarioId,
    datasetId: config.datasetId,
    datasetName,
    isSyntheticData,
    createdAt: new Date().toISOString(),
    seed: config.seed,
    repetitions: reps,
    config: { ...config },
    summary: primarySummary,
    timeSeries: engine.state.timeSeries,
    repetitionSummaries: repSummaries,
    stats,
    notes: `${reps} Monte Carlo repetition(s) starting from seed ${config.seed}.`,
    finalInstitutions: engine.state.institutions.map((i) => ({ ...i })),
    networkDensity: engine.state.networkDensity,
    hhiConcentration: engine.state.hhiConcentration,
    correlationMatrix,
    sampleTransactions: logs.payments.slice(-250),
    sampleEvents: logs.events.slice(-200),
    sampleDecisions: logs.decisions.slice(-200),
  };
}
