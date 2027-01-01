/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { RunSummaryMetrics, StatisticalSummary, TimeSeriesPoint } from './types';

export function mean(values: number[]): number {
  if (values.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i];
  return sum / values.length;
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function stdDev(values: number[]): number {
  if (values.length < 2) return 0;
  const m = mean(values);
  let sumSq = 0;
  for (let i = 0; i < values.length; i++) {
    const d = values[i] - m;
    sumSq += d * d;
  }
  return Math.sqrt(sumSq / (values.length - 1));
}

/**
 * Student's t critical value (two-tailed 95% CI) for small sample sizes.
 */
function tCritical95(df: number): number {
  const table: Record<number, number> = {
    1: 12.706, 2: 4.303, 3: 3.182, 4: 2.776, 5: 2.571,
    6: 2.447, 7: 2.365, 8: 2.306, 9: 2.262, 10: 2.228,
    12: 2.179, 15: 2.131, 20: 2.086, 25: 2.06, 30: 2.042,
  };
  if (df <= 0) return 0;
  if (table[df]) return table[df];
  if (df > 30) return 1.96;
  const keys = Object.keys(table).map(Number).sort((a, b) => a - b);
  for (const k of keys) {
    if (k >= df) return table[k];
  }
  return 1.96;
}

export function summarizeMetric(metric: string, unit: string, values: number[]): StatisticalSummary {
  const n = values.length;
  if (n === 0) {
    return { metric, unit, mean: 0, median: 0, stdDev: 0, min: 0, max: 0, ci95Low: 0, ci95High: 0, n: 0 };
  }
  const m = mean(values);
  const sd = stdDev(values);
  const se = n > 1 ? sd / Math.sqrt(n) : 0;
  const t = n > 1 ? tCritical95(n - 1) : 0;
  return {
    metric,
    unit,
    mean: m,
    median: median(values),
    stdDev: sd,
    min: Math.min(...values),
    max: Math.max(...values),
    ci95Low: m - t * se,
    ci95High: m + t * se,
    n,
  };
}

export function pearsonCorrelation(x: number[], y: number[]): number {
  const n = Math.min(x.length, y.length);
  if (n < 3) return 0;
  const mx = mean(x.slice(0, n));
  const my = mean(y.slice(0, n));
  let num = 0;
  let dx2 = 0;
  let dy2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - mx;
    const dy = y[i] - my;
    num += dx * dy;
    dx2 += dx * dx;
    dy2 += dy * dy;
  }
  const denom = Math.sqrt(dx2 * dy2);
  if (denom < 1e-12) return 0;
  return Math.max(-1, Math.min(1, num / denom));
}

/**
 * Complementary error function approximation for normal/t p-value estimates.
 */
function erfc(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const ans =
    t *
    Math.exp(
      -z * z -
        1.26551223 +
        t *
          (1.00002368 +
            t *
              (0.37409196 +
                t *
                  (0.09678418 +
                    t *
                      (-0.18628806 +
                        t *
                          (0.27886807 +
                            t *
                              (-1.13520398 +
                                t *
                                  (1.48851587 +
                                    t * (-0.82215223 + t * 0.17087277))))))))
    );
  return x >= 0 ? ans : 2 - ans;
}

export interface WelchTestResult {
  meanA: number;
  meanB: number;
  diff: number;
  pctDiff: number | null;
  tStat: number;
  df: number;
  approxPValue: number;
  significant05: boolean;
  note: string;
}

/**
 * Welch's unequal-variance two-sample t-test comparing run A vs run B repetitions.
 * Falls back cleanly with an explicit note when sample size < 2.
 */
export function welchTTest(sampleA: number[], sampleB: number[]): WelchTestResult {
  const mA = mean(sampleA);
  const mB = mean(sampleB);
  const diff = mB - mA;
  const pctDiff = Math.abs(mA) > 1e-9 ? (diff / Math.abs(mA)) * 100 : null;

  if (sampleA.length < 2 || sampleB.length < 2) {
    return {
      meanA: mA,
      meanB: mB,
      diff,
      pctDiff,
      tStat: 0,
      df: 0,
      approxPValue: 1,
      significant05: false,
      note: 'Requires >= 2 repetitions per run for hypothesis testing',
    };
  }

  const vA = Math.pow(stdDev(sampleA), 2);
  const vB = Math.pow(stdDev(sampleB), 2);
  const nA = sampleA.length;
  const nB = sampleB.length;
  const se2 = vA / nA + vB / nB;

  if (se2 < 1e-12) {
    const identical = Math.abs(diff) < 1e-9;
    return {
      meanA: mA,
      meanB: mB,
      diff,
      pctDiff,
      tStat: identical ? 0 : Math.sign(diff) * 99,
      df: nA + nB - 2,
      approxPValue: identical ? 1 : 0.0001,
      significant05: !identical,
      note: identical ? 'Zero variance, identical values' : 'Zero variance, distinct values',
    };
  }

  const tStat = diff / Math.sqrt(se2);
  const numDf = se2 * se2;
  const denDf = (vA / nA) ** 2 / (nA - 1) + (vB / nB) ** 2 / (nB - 1);
  const df = denDf > 0 ? numDf / denDf : nA + nB - 2;
  // Normal approximation corrected slightly for finite df
  const zEff = Math.abs(tStat) * Math.sqrt(df / (df + 2));
  const approxPValue = Math.min(1, Math.max(0.0001, erfc(zEff / Math.SQRT2)));

  return {
    meanA: mA,
    meanB: mB,
    diff,
    pctDiff,
    tStat,
    df,
    approxPValue,
    significant05: approxPValue < 0.05,
    note: df < 10 ? 'Small-sample approximation; interpret cautiously' : 'Welch two-tailed approximation',
  };
}

export function buildCorrelationMatrix(ts: TimeSeriesPoint[]): {
  labels: string[];
  values: number[][];
} {
  const labels = [
    'Util %',
    'Backlog',
    'Ack Delay',
    'Uncertain',
    'Retries',
    'Reserved',
    'Shortfall',
    'Corr.',
  ];
  const series: number[][] = [
    ts.map((p) => p.liquidityUtilization),
    ts.map((p) => p.backlogValue),
    ts.map((p) => p.avgAckDelay),
    ts.map((p) => p.ackUncertainCount),
    ts.map((p) => p.retriedTransactions),
    ts.map((p) => p.reservedLiquidity),
    ts.map((p) => p.periodShortfall),
    ts.map((p) => p.decisionCorrelation),
  ];

  const values = series.map((row) => series.map((col) => pearsonCorrelation(row, col)));
  return { labels, values };
}

export function summarizeRepetitions(reps: RunSummaryMetrics[]): StatisticalSummary[] {
  return [
    summarizeMetric('Total Liquidity Shortfall', '$M', reps.map((r) => r.totalLiquidityShortfall)),
    summarizeMetric('Peak Backlog Value', '$M', reps.map((r) => r.peakBacklogValue)),
    summarizeMetric('Mean Backlog Value', '$M', reps.map((r) => r.meanBacklogValue)),
    summarizeMetric('Completion Rate', '%', reps.map((r) => r.completionRate)),
    summarizeMetric('Avg Acknowledgement Delay', 'ticks', reps.map((r) => r.avgAckDelay)),
    summarizeMetric('Peak Liquidity Utilisation', '%', reps.map((r) => r.peakLiquidityUtilization)),
    summarizeMetric('Retry Count', 'tx', reps.map((r) => r.retryCount)),
    summarizeMetric('Duplicate Debits', 'tx', reps.map((r) => r.duplicateDebitCount)),
    summarizeMetric('Avg Decision Correlation', 'index', reps.map((r) => r.avgDecisionCorrelation)),
    summarizeMetric('Peak Stressed Institutions', 'banks', reps.map((r) => r.peakStressedInstitutions)),
    summarizeMetric('Throughput per Period', 'tx/t', reps.map((r) => r.throughputPerTick)),
  ];
}
