/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Download, FileText, Info } from 'lucide-react';
import { formatMoneyM } from '../components/ui';
import {
  exportDecisionsCsv,
  exportEventsCsv,
  exportInstitutionsCsv,
  exportRunJson,
  exportRunStatsCsv,
  exportTimeSeriesCsv,
  exportTransactionsCsv,
  generateResearchPdfReport,
} from '../engine/exporters';
import { getScenarioLabel } from '../engine/scenarios';
import { SimulationRun } from '../engine/types';

interface ResearchAnalyticsPageProps {
  runs: SimulationRun[];
  activeRunId: string | null;
  onSelectRun: (runId: string) => void;
  onRunDefaultExperiment: () => void;
}

const CHART_STYLE = {
  backgroundColor: '#0B0E17',
  border: '1px solid #2B344D',
  borderRadius: '4px',
  fontSize: '11px',
  color: '#E2E8F0',
  fontFamily: 'IBM Plex Mono, monospace',
};

type AnalyticsTab = 'liquidity' | 'backlog' | 'agents' | 'network' | 'statistics';

export function ResearchAnalyticsPage({
  runs,
  activeRunId,
  onSelectRun,
  onRunDefaultExperiment,
}: ResearchAnalyticsPageProps) {
  const [tab, setTab] = useState<AnalyticsTab>('liquidity');
  const activeRun = runs.find((r) => r.id === activeRunId) ?? runs[0] ?? null;

  const actionDistribution = useMemo(() => {
    if (!activeRun) return [];
    const counts = new Map<string, number>();
    for (const d of activeRun.sampleDecisions) {
      counts.set(d.action, (counts.get(d.action) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([action, count]) => ({ action, count }));
  }, [activeRun]);

  const instStressData = useMemo(() => {
    if (!activeRun) return [];
    return [...activeRun.finalInstitutions]
      .sort((a, b) => b.stressLevel - a.stressLevel)
      .slice(0, 12)
      .map((i) => ({
        code: i.code,
        stress: Number((i.stressLevel * 100).toFixed(1)),
        shortfall: Number(i.shortfallAccumulated.toFixed(1)),
        centrality: Number((i.weightedCentrality * 100).toFixed(1)),
      }));
  }, [activeRun]);

  if (!activeRun) {
    return (
      <div className="panel-surface rounded-md p-10 text-center space-y-3">
        <h2 className="text-base font-semibold text-[#F1F5F9]">No completed experiment runs available</h2>
        <p className="text-xs text-[#8B96AE] max-w-md mx-auto">
          Run an experiment batch from the Experiment Studio or save a live simulation snapshot to inspect statistical distributions and correlation matrices.
        </p>
        <button
          type="button"
          onClick={onRunDefaultExperiment}
          className="px-4 py-2 text-xs font-medium text-white bg-[#7C5CFF] hover:bg-[#6B48FF] rounded"
        >
          Run Baseline Experiment (n=5)
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-10">
      {/* Header & Run Picker */}
      <div className="panel-surface rounded-md p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#8B96AE]">
            <span className="text-[#22D3EE]">{getScenarioLabel(activeRun.scenarioId)}</span>
            <span>·</span>
            <span>Seed {activeRun.seed}</span>
            <span>·</span>
            <span>n={activeRun.repetitions} repetitions</span>
            <span>·</span>
            <span>{activeRun.isSyntheticData ? 'Synthetic Dataset' : 'Uploaded CSV'}</span>
          </div>
          <h1 className="text-lg font-semibold text-[#F1F5F9] mt-0.5 truncate">{activeRun.name}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            value={activeRun.id}
            onChange={(e) => onSelectRun(e.target.value)}
            className="px-3 py-1.5 text-xs bg-[#0B0E16] border border-[#25304A] rounded text-[#F1F5F9] max-w-[240px]"
          >
            {runs.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} (seed {r.seed})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => exportTimeSeriesCsv(activeRun.scenarioId, activeRun.timeSeries)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#CBD5E1] bg-[#141824] border border-[#25304A] hover:border-[#22D3EE]/50 rounded"
            title="Export time-series dataset CSV"
          >
            <Download className="w-3.5 h-3.5 text-[#22D3EE]" /> Series CSV
          </button>
          <button
            type="button"
            onClick={() => exportEventsCsv(activeRun.scenarioId, activeRun.sampleEvents)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#CBD5E1] bg-[#141824] border border-[#25304A] hover:border-[#22D3EE]/50 rounded"
            title="Export events CSV"
          >
            <Download className="w-3.5 h-3.5 text-[#F59E0B]" /> Events CSV
          </button>
          <button
            type="button"
            onClick={() => exportRunStatsCsv(activeRun)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#CBD5E1] bg-[#141824] border border-[#25304A] hover:border-[#22D3EE]/50 rounded"
          >
            <Download className="w-3.5 h-3.5 text-[#22D3EE]" /> Stats CSV
          </button>
          <button
            type="button"
            onClick={() => exportRunJson(activeRun)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#CBD5E1] bg-[#141824] border border-[#25304A] hover:border-[#10B981]/50 rounded"
            title="Export complete reproducible run JSON"
          >
            <Download className="w-3.5 h-3.5 text-[#10B981]" /> Run JSON
          </button>
          <button
            type="button"
            onClick={() => generateResearchPdfReport(activeRun)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#7C5CFF] hover:bg-[#6B48FF] rounded"
          >
            <FileText className="w-3.5 h-3.5" /> PDF Report
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1 border-b border-[#1E2538]">
        {([
          { id: 'liquidity', label: 'Liquidity Analysis' },
          { id: 'backlog', label: 'Payment Backlog' },
          { id: 'agents', label: 'Agent Behaviour' },
          { id: 'network', label: 'Network Topology' },
          { id: 'statistics', label: 'Statistical Summary' },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-t transition-colors whitespace-nowrap shrink-0 ${
              tab === t.id
                ? 'bg-[#141824] text-[#F1F5F9] border border-b-0 border-[#2B344D]'
                : 'text-[#8B96AE] hover:text-[#F1F5F9]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Body */}
      {tab === 'liquidity' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 panel-surface rounded-md p-4">
            <h3 className="text-xs font-semibold text-[#F1F5F9] mb-3">
              Aggregate Available, Reserved &amp; Unconfirmed Liquidity ($M)
            </h3>
            <div className="h-[290px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={activeRun.timeSeries}>
                  <CartesianGrid stroke="#1E2538" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="tick" tick={{ fontSize: 10, fill: '#5C6780' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#5C6780' }} />
                  <Tooltip contentStyle={CHART_STYLE} />
                  <Area type="monotone" dataKey="availableLiquidity" name="Available ($M)" stroke="#10B981" fill="#10B981" fillOpacity={0.14} isAnimationActive={false} />
                  <Area type="monotone" dataKey="reservedLiquidity" name="Reserved ($M)" stroke="#7C5CFF" fill="#7C5CFF" fillOpacity={0.22} isAnimationActive={false} />
                  <Area type="monotone" dataKey="unconfirmedLiquidity" name="Unconfirmed ($M)" stroke="#F59E0B" fill="#F59E0B" fillOpacity={0.18} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-4 panel-surface rounded-md p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[#F1F5F9]">Key Liquidity Indicators</h3>
              <button
                type="button"
                onClick={() => exportInstitutionsCsv(activeRun.scenarioId, activeRun.finalInstitutions)}
                className="text-[11px] text-[#22D3EE] hover:underline"
              >
                Export Banks CSV
              </button>
            </div>
            <MetricRow label="Initial Total Pool" value={formatMoneyM(activeRun.config.initialLiquidityTotal)} />
            <MetricRow label="Final Available Liquidity" value={formatMoneyM(activeRun.summary.finalAvailableLiquidity)} color="text-[#10B981]" />
            <MetricRow label="Minimum Available Liquidity" value={formatMoneyM(activeRun.summary.minAvailableLiquidity)} />
            <MetricRow label="Avg Liquidity Utilisation" value={`${activeRun.summary.avgLiquidityUtilization.toFixed(1)}%`} />
            <MetricRow label="Peak Liquidity Utilisation" value={`${activeRun.summary.peakLiquidityUtilization.toFixed(1)}%`} color="text-[#F59E0B]" />
            <MetricRow label="Peak Reserved Capital" value={formatMoneyM(activeRun.summary.totalReservedPeak)} color="text-[#A78BFA]" />
            <MetricRow label="Cumulative Shortfall" value={formatMoneyM(activeRun.summary.totalLiquidityShortfall)} color="text-[#F43F5E]" />
          </div>

          <div className="lg:col-span-12 panel-surface rounded-md p-4">
            <h3 className="text-xs font-semibold text-[#F1F5F9] mb-3">
              Institution-Level Stress &amp; Cumulative Shortfall ($M)
            </h3>
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={instStressData}>
                  <CartesianGrid stroke="#1E2538" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="code" tick={{ fontSize: 10, fill: '#8B96AE' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#5C6780' }} />
                  <Tooltip contentStyle={CHART_STYLE} />
                  <Bar dataKey="stress" name="Stress Index (%)" fill="#7C5CFF" isAnimationActive={false} />
                  <Bar dataKey="shortfall" name="Shortfall ($M)" fill="#E11D48" isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {tab === 'backlog' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 panel-surface rounded-md p-4">
            <h3 className="text-xs font-semibold text-[#F1F5F9] mb-3">
              Backlog Value ($M) &amp; Unsettled Queue Size
            </h3>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={activeRun.timeSeries}>
                  <CartesianGrid stroke="#1E2538" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="tick" tick={{ fontSize: 10, fill: '#5C6780' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#5C6780' }} />
                  <Tooltip contentStyle={CHART_STYLE} />
                  <Area type="monotone" dataKey="backlogValue" name="Backlog Value ($M)" stroke="#E11D48" fill="#E11D48" fillOpacity={0.22} isAnimationActive={false} />
                  <Line type="monotone" dataKey="backlogCount" name="Queue Count (tx)" stroke="#F59E0B" strokeWidth={1.6} dot={false} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-4 panel-surface rounded-md p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[#F1F5F9]">Backlog Metrics</h3>
              <button
                type="button"
                onClick={() => exportTransactionsCsv(activeRun.scenarioId, activeRun.sampleTransactions)}
                className="text-[11px] text-[#22D3EE] hover:underline"
              >
                Transactions CSV
              </button>
            </div>
            <MetricRow label="Peak Backlog Value" value={formatMoneyM(activeRun.summary.peakBacklogValue)} color="text-[#F43F5E]" />
            <MetricRow label="Mean Backlog Value" value={formatMoneyM(activeRun.summary.meanBacklogValue)} />
            <MetricRow label="Peak Queue Count" value={`${activeRun.summary.peakBacklogCount} tx`} />
            <MetricRow label="Backlog Persistence Ratio" value={`${(activeRun.summary.backlogPersistenceRatio * 100).toFixed(1)}%`} />
            <MetricRow label="Payment Completion Rate" value={`${activeRun.summary.completionRate.toFixed(1)}%`} color="text-[#10B981]" />
            <MetricRow label="Throughput per Period" value={`${activeRun.summary.throughputPerTick.toFixed(2)} tx/t`} />
          </div>

          <div className="lg:col-span-12 panel-surface rounded-md p-4">
            <h3 className="text-xs font-semibold text-[#F1F5F9] mb-3">
              Completion Rate (%) Over Simulation Time
            </h3>
            <div className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={activeRun.timeSeries}>
                  <CartesianGrid stroke="#1E2538" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="tick" tick={{ fontSize: 10, fill: '#5C6780' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#5C6780' }} />
                  <Tooltip contentStyle={CHART_STYLE} />
                  <Line type="monotone" dataKey="completionRate" name="Completion Rate (%)" stroke="#22D3EE" strokeWidth={1.8} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {tab === 'agents' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 panel-surface rounded-md p-4">
            <h3 className="text-xs font-semibold text-[#F1F5F9] mb-3">
              Decision Correlation Index &amp; Retry Activity
            </h3>
            <div className="h-[270px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={activeRun.timeSeries}>
                  <CartesianGrid stroke="#1E2538" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="tick" tick={{ fontSize: 10, fill: '#5C6780' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#5C6780' }} />
                  <Tooltip contentStyle={CHART_STYLE} />
                  <Line type="monotone" dataKey="decisionCorrelation" name="Decision Corr." stroke="#7C5CFF" strokeWidth={1.8} dot={false} isAnimationActive={false} />
                  <Line type="monotone" dataKey="retriedTransactions" name="Retries / tick" stroke="#F59E0B" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-5 panel-surface rounded-md p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold text-[#F1F5F9]">Observed Agent Action Mix</h3>
              <button
                type="button"
                onClick={() => exportDecisionsCsv(activeRun.scenarioId, activeRun.sampleDecisions)}
                className="text-[11px] text-[#22D3EE] hover:underline"
              >
                Decisions CSV
              </button>
            </div>
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={actionDistribution} layout="vertical" margin={{ left: 30 }}>
                  <CartesianGrid stroke="#1E2538" strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 10, fill: '#5C6780' }} />
                  <YAxis type="category" dataKey="action" tick={{ fontSize: 10, fill: '#CBD5E1' }} width={105} />
                  <Tooltip contentStyle={CHART_STYLE} />
                  <Bar dataKey="count" name="Sample Count" fill="#22D3EE" isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 pt-2 border-t border-[#1E2538] text-[11px] text-[#8B96AE] flex justify-between font-mono">
              <span>Duplicate Debits</span>
              <span className="text-[#F43F5E] tabular-nums">{activeRun.summary.duplicateDebitCount}</span>
            </div>
          </div>
        </div>
      )}

      {tab === 'network' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="panel-surface rounded-md p-4">
              <div className="text-[11px] text-[#8B96AE]">Institutions</div>
              <div className="text-xl font-mono font-semibold text-[#F1F5F9] mt-1 tabular-nums">
                {activeRun.finalInstitutions.length}
              </div>
            </div>
            <div className="panel-surface rounded-md p-4">
              <div className="text-[11px] text-[#8B96AE]">Network Density</div>
              <div className="text-xl font-mono font-semibold text-[#22D3EE] mt-1 tabular-nums">
                {activeRun.networkDensity.toFixed(3)}
              </div>
            </div>
            <div className="panel-surface rounded-md p-4">
              <div className="text-[11px] text-[#8B96AE]">Liquidity HHI Concentration</div>
              <div className="text-xl font-mono font-semibold text-[#A78BFA] mt-1 tabular-nums">
                {activeRun.hhiConcentration.toFixed(4)}
              </div>
            </div>
            <div className="panel-surface rounded-md p-4">
              <div className="text-[11px] text-[#8B96AE]">Mean Edge Congestion</div>
              <div className="text-xl font-mono font-semibold text-[#F59E0B] mt-1 tabular-nums">
                {(activeRun.summary.meanCongestion * 100).toFixed(1)}%
              </div>
            </div>
          </div>

          <div className="panel-surface rounded-md p-4 overflow-x-auto">
            <h3 className="text-xs font-semibold text-[#F1F5F9] mb-3">
              Institution Centrality &amp; Final Exposure Table
            </h3>
            <table className="w-full text-[11px] text-left">
              <thead className="border-b border-[#1E2538] font-mono text-[#8B96AE]">
                <tr>
                  <th className="py-2 pr-3 font-medium">Bank</th>
                  <th className="py-2 pr-3 font-medium">Tier</th>
                  <th className="py-2 pr-3 font-medium text-right">Deg. Centrality</th>
                  <th className="py-2 pr-3 font-medium text-right">Wt. Centrality</th>
                  <th className="py-2 pr-3 font-medium text-right">Initial ($M)</th>
                  <th className="py-2 pr-3 font-medium text-right">Available ($M)</th>
                  <th className="py-2 pr-3 font-medium text-right">Shortfall ($M)</th>
                  <th className="py-2 font-medium text-right">Retries</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2538]/60 font-mono tabular-nums">
                {activeRun.finalInstitutions.map((i) => (
                  <tr key={i.id} className="hover:bg-[#1A2030]/40">
                    <td className="py-2 pr-3 text-[#F1F5F9] font-sans">
                      <span className="font-mono text-[#22D3EE] mr-2">{i.code}</span>
                      {i.name}
                    </td>
                    <td className="py-2 pr-3 text-[#8B96AE] font-sans">{i.tier}</td>
                    <td className="py-2 pr-3 text-right text-[#CBD5E1]">{i.degreeCentrality.toFixed(3)}</td>
                    <td className="py-2 pr-3 text-right text-[#CBD5E1]">{i.weightedCentrality.toFixed(3)}</td>
                    <td className="py-2 pr-3 text-right text-[#8B96AE]">{i.initialLiquidity.toFixed(1)}</td>
                    <td className="py-2 pr-3 text-right text-[#10B981]">{i.availableLiquidity.toFixed(1)}</td>
                    <td className={`py-2 pr-3 text-right ${i.shortfallAccumulated > 0 ? 'text-[#F43F5E]' : 'text-[#5C6780]'}`}>
                      {i.shortfallAccumulated.toFixed(1)}
                    </td>
                    <td className="py-2 text-right text-[#F59E0B]">{i.retryCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'statistics' && (
        <div className="space-y-4">
          <div className="p-3 bg-[#10131B] border border-[#2B344D] rounded flex items-start gap-2.5 text-xs text-[#8B96AE]">
            <Info className="w-4 h-4 text-[#22D3EE] shrink-0 mt-0.5" />
            <span>
              Statistics below aggregate <strong className="text-[#F1F5F9]">n={activeRun.repetitions}</strong> deterministic Monte Carlo replication(s) from base seed <span className="font-mono text-[#CBD5E1]">{activeRun.seed}</span>. Pearson correlations describe co-movement within this trajectory and do not establish causation.
            </span>
          </div>

          <div className="panel-surface rounded-md p-4 overflow-x-auto">
            <h3 className="text-xs font-semibold text-[#F1F5F9] mb-3">
              Descriptive Statistics &amp; 95% Confidence Intervals
            </h3>
            <table className="w-full text-[11px] text-left">
              <thead className="border-b border-[#1E2538] font-mono text-[#8B96AE]">
                <tr>
                  <th className="py-2 pr-4 font-medium">Metric</th>
                  <th className="py-2 pr-3 font-medium">Unit</th>
                  <th className="py-2 pr-3 font-medium text-right">Mean</th>
                  <th className="py-2 pr-3 font-medium text-right">Median</th>
                  <th className="py-2 pr-3 font-medium text-right">Std Dev</th>
                  <th className="py-2 pr-3 font-medium text-right">95% CI Low</th>
                  <th className="py-2 pr-3 font-medium text-right">95% CI High</th>
                  <th className="py-2 font-medium text-right">n</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2538]/60 font-mono tabular-nums">
                {activeRun.stats.map((s) => (
                  <tr key={s.metric} className="hover:bg-[#1A2030]/40">
                    <td className="py-2 pr-4 text-[#F1F5F9] font-sans">{s.metric}</td>
                    <td className="py-2 pr-3 text-[#5C6780]">{s.unit}</td>
                    <td className="py-2 pr-3 text-right text-[#22D3EE]">{s.mean.toFixed(2)}</td>
                    <td className="py-2 pr-3 text-right text-[#CBD5E1]">{s.median.toFixed(2)}</td>
                    <td className="py-2 pr-3 text-right text-[#8B96AE]">{s.stdDev.toFixed(2)}</td>
                    <td className="py-2 pr-3 text-right text-[#8B96AE]">{s.ci95Low.toFixed(2)}</td>
                    <td className="py-2 pr-3 text-right text-[#8B96AE]">{s.ci95High.toFixed(2)}</td>
                    <td className="py-2 text-right text-[#5C6780]">{s.n}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pearson Correlation Matrix Heatmap */}
          <div className="panel-surface rounded-md p-4 overflow-x-auto">
            <h3 className="text-xs font-semibold text-[#F1F5F9] mb-3">
              Pearson Correlation Matrix (Primary Trajectory, descriptive)
            </h3>
            <table className="w-full text-[10px] font-mono tabular-nums border-collapse">
              <thead>
                <tr>
                  <th className="p-1.5 text-left text-[#5C6780]" />
                  {activeRun.correlationMatrix.labels.map((lbl) => (
                    <th key={lbl} className="p-1.5 text-center text-[#8B96AE] font-medium whitespace-nowrap">
                      {lbl}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {activeRun.correlationMatrix.labels.map((rowLbl, ri) => (
                  <tr key={rowLbl}>
                    <td className="p-1.5 text-[#CBD5E1] whitespace-nowrap font-medium">{rowLbl}</td>
                    {activeRun.correlationMatrix.values[ri].map((val, ci) => {
                      const abs = Math.abs(val);
                      const bg =
                        ri === ci
                          ? 'rgba(124, 92, 255, 0.35)'
                          : val > 0
                          ? `rgba(34, 211, 238, ${Math.min(0.65, abs * 0.6)})`
                          : `rgba(225, 29, 72, ${Math.min(0.65, abs * 0.6)})`;
                      return (
                        <td
                          key={ci}
                          style={{ backgroundColor: bg }}
                          className="p-2 text-center border border-[#07090E] text-[#F1F5F9]"
                        >
                          {val.toFixed(2)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function MetricRow({ label, value, color = 'text-[#F1F5F9]' }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex items-center justify-between text-xs border-b border-[#1E2538]/60 pb-2">
      <span className="text-[#8B96AE]">{label}</span>
      <span className={`font-mono font-medium tabular-nums ${color}`}>{value}</span>
    </div>
  );
}
