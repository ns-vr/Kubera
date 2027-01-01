/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { Download, FileText, GitCompare } from 'lucide-react';
import { exportComparisonCsv, exportComparisonJson, generateResearchPdfReport } from '../engine/exporters';
import { getScenarioLabel } from '../engine/scenarios';
import { welchTTest } from '../engine/statistics';
import { SimulationRun } from '../engine/types';

interface CompareRunsPageProps {
  runs: SimulationRun[];
  onGenerateBaselinePair: () => void;
}

const CHART_STYLE = {
  backgroundColor: '#0B0E17',
  border: '1px solid #2B344D',
  borderRadius: '4px',
  fontSize: '11px',
  color: '#E2E8F0',
  fontFamily: 'IBM Plex Mono, monospace',
};

const COMPARE_METRICS: Array<{
  key: keyof SimulationRun['summary'];
  label: string;
  unit: string;
  higherIsWorse?: boolean;
}> = [
  { key: 'totalLiquidityShortfall', label: 'Liquidity Shortfall', unit: '$M', higherIsWorse: true },
  { key: 'peakBacklogValue', label: 'Peak Backlog Value', unit: '$M', higherIsWorse: true },
  { key: 'meanBacklogValue', label: 'Mean Backlog Value', unit: '$M', higherIsWorse: true },
  { key: 'completionRate', label: 'Completion Rate', unit: '%', higherIsWorse: false },
  { key: 'avgAckDelay', label: 'Avg Ack Delay', unit: 'ticks', higherIsWorse: true },
  { key: 'retryCount', label: 'Retry Frequency', unit: 'tx', higherIsWorse: true },
  { key: 'duplicateDebitCount', label: 'Duplicate Debits', unit: 'tx', higherIsWorse: true },
  { key: 'peakLiquidityUtilization', label: 'Peak Utilisation', unit: '%', higherIsWorse: true },
  { key: 'avgDecisionCorrelation', label: 'Decision Correlation', unit: 'idx', higherIsWorse: false },
];

export function CompareRunsPage({ runs, onGenerateBaselinePair }: CompareRunsPageProps) {
  const [runAId, setRunAId] = useState<string>(runs[0]?.id ?? '');
  const [runBId, setRunBId] = useState<string>(runs[1]?.id ?? runs[0]?.id ?? '');
  const [chartMetric, setChartMetric] = useState<'availableLiquidity' | 'backlogValue' | 'ackUncertainCount' | 'liquidityUtilization'>('backlogValue');

  const runA = runs.find((r) => r.id === runAId) ?? runs[0];
  const runB = runs.find((r) => r.id === runBId) ?? runs[1] ?? runs[0];

  const overlaySeries = useMemo(() => {
    if (!runA || !runB) return [];
    const maxLen = Math.max(runA.timeSeries.length, runB.timeSeries.length);
    const merged: Array<{ tick: number; a: number | null; b: number | null }> = [];
    for (let i = 0; i < maxLen; i++) {
      merged.push({
        tick: i,
        a: runA.timeSeries[i]?.[chartMetric] ?? null,
        b: runB.timeSeries[i]?.[chartMetric] ?? null,
      });
    }
    return merged;
  }, [runA, runB, chartMetric]);

  const distributionData = useMemo(() => {
    if (!runA || !runB) return [];
    return [
      { metric: 'Shortfall ($M)', a: Number(runA.summary.totalLiquidityShortfall.toFixed(1)), b: Number(runB.summary.totalLiquidityShortfall.toFixed(1)) },
      { metric: 'Peak Backlog ($M)', a: Number(runA.summary.peakBacklogValue.toFixed(1)), b: Number(runB.summary.peakBacklogValue.toFixed(1)) },
      { metric: 'Completion (%)', a: Number(runA.summary.completionRate.toFixed(1)), b: Number(runB.summary.completionRate.toFixed(1)) },
      { metric: 'Retries (tx)', a: runA.summary.retryCount, b: runB.summary.retryCount },
      { metric: 'Dup. Debits (tx)', a: runA.summary.duplicateDebitCount, b: runB.summary.duplicateDebitCount },
    ];
  }, [runA, runB]);

  if (runs.length < 2) {
    return (
      <div className="panel-surface rounded-md p-10 text-center space-y-3">
        <GitCompare className="w-8 h-8 text-[#7C5CFF] mx-auto" />
        <h2 className="text-base font-semibold text-[#F1F5F9]">At least two experiment runs are required to compare</h2>
        <p className="text-xs text-[#8B96AE] max-w-md mx-auto">
          Generate a matched-seed Baseline vs. Combined Stress comparison pair to inspect percentage deltas and Welch&apos;s t-test significance.
        </p>
        <button
          type="button"
          onClick={onGenerateBaselinePair}
          className="px-4 py-2 text-xs font-medium text-white bg-[#7C5CFF] hover:bg-[#6B48FF] rounded"
        >
          Generate Baseline vs. Combined Stress Pair
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-10">
      {/* Selector & Exports */}
      <div className="panel-surface rounded-md p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 max-w-2xl">
          <div>
            <label className="block text-[10px] font-mono text-[#22D3EE] mb-1">Run A (Reference / Baseline)</label>
            <select
              value={runA?.id ?? ''}
              onChange={(e) => setRunAId(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-[#0B0E16] border border-[#22D3EE]/50 rounded text-[#F1F5F9]"
            >
              {runs.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} · {getScenarioLabel(r.scenarioId)} (n={r.repetitions})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-mono text-[#A78BFA] mb-1">Run B (Experimental Condition)</label>
            <select
              value={runB?.id ?? ''}
              onChange={(e) => setRunBId(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-[#0B0E16] border border-[#7C5CFF]/60 rounded text-[#F1F5F9]"
            >
              {runs.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} · {getScenarioLabel(r.scenarioId)} (n={r.repetitions})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => runA && runB && exportComparisonCsv(runA, runB)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#CBD5E1] bg-[#141824] border border-[#25304A] hover:border-[#22D3EE]/50 rounded"
          >
            <Download className="w-3.5 h-3.5 text-[#22D3EE]" /> Comparison CSV
          </button>
          <button
            type="button"
            onClick={() => runA && runB && exportComparisonJson(runA, runB)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#CBD5E1] bg-[#141824] border border-[#25304A] hover:border-[#10B981]/50 rounded"
          >
            <Download className="w-3.5 h-3.5 text-[#10B981]" /> Comparison JSON
          </button>
          <button
            type="button"
            onClick={() => runA && runB && generateResearchPdfReport(runA, runB)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#7C5CFF] hover:bg-[#6B48FF] rounded"
          >
            <FileText className="w-3.5 h-3.5" /> Paired PDF Report
          </button>
        </div>
      </div>

      {/* Overlay Time Series */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 panel-surface rounded-md p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-xs font-semibold text-[#F1F5F9]">Overlay Time-Series Comparison</h3>
            <div className="flex items-center gap-1">
              {([
                { id: 'backlogValue', label: 'Backlog $M' },
                { id: 'availableLiquidity', label: 'Liquidity $M' },
                { id: 'ackUncertainCount', label: 'Unconfirmed' },
                { id: 'liquidityUtilization', label: 'Util %' },
              ] as const).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setChartMetric(m.id)}
                  className={`px-2 py-1 text-[10px] font-mono rounded ${
                    chartMetric === m.id
                      ? 'bg-[#1E2538] text-[#F1F5F9]'
                      : 'text-[#5C6780] hover:text-[#CBD5E1]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={overlaySeries}>
                <CartesianGrid stroke="#1E2538" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="tick" tick={{ fontSize: 10, fill: '#5C6780' }} />
                <YAxis tick={{ fontSize: 10, fill: '#5C6780' }} />
                <Tooltip contentStyle={CHART_STYLE} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Line type="monotone" dataKey="a" name={runA.name} stroke="#22D3EE" strokeWidth={1.8} dot={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="b" name={runB.name} stroke="#7C5CFF" strokeWidth={1.8} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 panel-surface rounded-md p-4">
          <h3 className="text-xs font-semibold text-[#F1F5F9] mb-3">Summary Snapshot</h3>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distributionData} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid stroke="#1E2538" strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 9, fill: '#5C6780' }} />
                <YAxis type="category" dataKey="metric" tick={{ fontSize: 9, fill: '#CBD5E1' }} width={95} />
                <Tooltip contentStyle={CHART_STYLE} />
                <Bar dataKey="a" name={runA.name} fill="#22D3EE" isAnimationActive={false} />
                <Bar dataKey="b" name={runB.name} fill="#7C5CFF" isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Paired Statistical Comparison Table */}
      <div className="panel-surface rounded-md p-4 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-xs font-semibold text-[#F1F5F9]">
            Statistical Comparison &amp; Welch Two-Sample t-Test
          </h3>
          <span className="text-[10px] font-mono text-[#5C6780]">
            Run A n={runA.repetitions} vs Run B n={runB.repetitions} · α = 0.05
          </span>
        </div>

        <table className="w-full text-[11px] text-left">
          <thead className="border-b border-[#1E2538] font-mono text-[#8B96AE]">
            <tr>
              <th className="py-2 pr-3 font-medium">Metric</th>
              <th className="py-2 pr-3 font-medium">Unit</th>
              <th className="py-2 pr-3 font-medium text-right text-[#22D3EE]">Run A Mean</th>
              <th className="py-2 pr-3 font-medium text-right text-[#A78BFA]">Run B Mean</th>
              <th className="py-2 pr-3 font-medium text-right">Delta (B − A)</th>
              <th className="py-2 pr-3 font-medium text-right">% Diff</th>
              <th className="py-2 pr-3 font-medium text-right">t-stat</th>
              <th className="py-2 pr-3 font-medium text-right">Approx. p</th>
              <th className="py-2 font-medium text-right">Evidence</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1E2538]/60 font-mono tabular-nums">
            {COMPARE_METRICS.map((m) => {
              const sA = runA.repetitionSummaries.map((r) => Number(r[m.key]));
              const sB = runB.repetitionSummaries.map((r) => Number(r[m.key]));
              const res = welchTTest(sA, sB);
              const pctColor =
                res.pctDiff === null || Math.abs(res.pctDiff) < 1
                  ? 'text-[#8B96AE]'
                  : m.higherIsWorse
                  ? res.pctDiff > 0
                    ? 'text-[#F43F5E]'
                    : 'text-[#10B981]'
                  : res.pctDiff > 0
                  ? 'text-[#10B981]'
                  : 'text-[#F43F5E]';

              return (
                <tr key={m.key} className="hover:bg-[#1A2030]/40">
                  <td className="py-2 pr-3 font-sans text-[#F1F5F9]">{m.label}</td>
                  <td className="py-2 pr-3 text-[#5C6780]">{m.unit}</td>
                  <td className="py-2 pr-3 text-right text-[#CBD5E1]">{res.meanA.toFixed(2)}</td>
                  <td className="py-2 pr-3 text-right text-[#CBD5E1]">{res.meanB.toFixed(2)}</td>
                  <td className="py-2 pr-3 text-right text-[#F1F5F9]">
                    {res.diff > 0 ? '+' : ''}
                    {res.diff.toFixed(2)}
                  </td>
                  <td className={`py-2 pr-3 text-right ${pctColor}`}>
                    {res.pctDiff !== null ? `${res.pctDiff > 0 ? '+' : ''}${res.pctDiff.toFixed(1)}%` : 'N/A'}
                  </td>
                  <td className="py-2 pr-3 text-right text-[#8B96AE]">{res.tStat.toFixed(2)}</td>
                  <td className="py-2 pr-3 text-right text-[#8B96AE]">
                    {res.approxPValue < 0.001 ? '<0.001' : res.approxPValue.toFixed(3)}
                  </td>
                  <td className={`py-2 text-right font-sans ${res.significant05 ? 'text-[#22D3EE]' : 'text-[#5C6780]'}`}>
                    {sA.length < 2 || sB.length < 2
                      ? 'Need n≥2'
                      : res.significant05
                      ? 'Significant (p<0.05)'
                      : 'Not sig.'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
