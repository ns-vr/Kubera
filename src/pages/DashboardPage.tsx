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
import {
  X,
  Download,
  Upload,
  ChevronDown,
  BookmarkPlus,
  HelpCircle,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownLeft,
  Clock,
  RefreshCw,
} from 'lucide-react';
import { DashboardNetwork3D } from '../components/DashboardNetwork3D';
import { formatMoneyM, ParamTooltip } from '../components/ui';
import { SCENARIO_PRESETS, getScenarioLabel } from '../engine/scenarios';
import { SimulationState, ScenarioId } from '../engine/types';

interface DashboardPageProps {
  simState: SimulationState;
  selectedBankId: string | null;
  onSelectBank: (bankId: string | null) => void;
  onQuickScenario: (scenarioId: ScenarioId) => void;
  onSaveSnapshot: () => void;
  onExportData: (kind: 'transactions' | 'events' | 'institutions' | 'timeseries' | 'decisions' | 'live_json') => void;
  onOpenDatasets: () => void;
  onStartSim: () => void;
  onOpenStudio: () => void;
  showOnboarding: boolean;
  onDismissOnboarding: () => void;
}

const CHART_TOOLTIP_STYLE = {
  backgroundColor: '#0B0E17',
  border: '1px solid #2B344D',
  borderRadius: '4px',
  fontSize: '11px',
  color: '#E2E8F0',
  fontFamily: 'IBM Plex Mono, monospace',
};

export function DashboardPage({
  simState,
  selectedBankId,
  onSelectBank,
  onQuickScenario,
  onSaveSnapshot,
  onExportData,
  onOpenDatasets,
  onStartSim,
  onOpenStudio,
  showOnboarding,
  onDismissOnboarding,
}: DashboardPageProps) {
  const [eventFilter, setEventFilter] = useState<'all' | 'warning' | 'critical' | 'success'>('all');
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  const latest = simState.timeSeries[simState.timeSeries.length - 1];
  const recentSeries = useMemo(() => simState.timeSeries.slice(-60), [simState.timeSeries]);

  const selectedBank = useMemo(
    () => simState.institutions.find((i) => i.id === selectedBankId) ?? null,
    [simState.institutions, selectedBankId]
  );

  const bankLookup = useMemo(() => {
    const m = new Map<string, string>();
    for (const i of simState.institutions) m.set(i.id, i.code);
    return m;
  }, [simState.institutions]);

  const selectedBankStats = useMemo(() => {
    if (!selectedBank) return null;
    const outEdges = simState.edges.filter((e) => e.source === selectedBank.id);
    const inEdges = simState.edges.filter((e) => e.target === selectedBank.id);
    const bankPayments = simState.payments.filter(
      (p) => p.senderId === selectedBank.id || p.receiverId === selectedBank.id
    );
    const bankDecisions = simState.decisions.filter((d) => d.institutionId === selectedBank.id).slice(0, 6);
    const unconfirmedOut = bankPayments.filter(
      (p) => p.senderId === selectedBank.id && p.executionState === 'EXECUTED_UNCONFIRMED' && p.resolution === 'ACTIVE'
    );
    return {
      outEdges,
      inEdges,
      bankPayments: bankPayments.slice(-8).reverse(),
      bankDecisions,
      unconfirmedOut,
    };
  }, [selectedBank, simState.edges, simState.payments, simState.decisions]);

  const liquidityDistData = useMemo(
    () =>
      simState.institutions.slice(0, 12).map((b) => ({
        code: b.code,
        avail: Number(b.availableLiquidity.toFixed(1)),
        reserved: Number(b.reservedLiquidity.toFixed(1)),
      })),
    [simState.institutions]
  );

  const filteredEvents = useMemo(() => {
    if (eventFilter === 'all') return simState.events.slice(0, 40);
    return simState.events.filter((e) => e.severity === eventFilter).slice(0, 40);
  }, [simState.events, eventFilter]);

  const stressedRatio =
    simState.institutions.length > 0
      ? (latest?.stressedInstitutions ?? 0) / simState.institutions.length
      : 0;
  const riskLabel =
    stressedRatio >= 0.4 || (latest?.cumulativeShortfall ?? 0) > simState.config.initialLiquidityTotal * 0.25
      ? { text: 'Elevated Stress', color: 'text-[#F43F5E]' }
      : stressedRatio >= 0.15 || (latest?.ackUncertainCount ?? 0) >= 6
      ? { text: 'Watch / Ambiguity', color: 'text-[#F59E0B]' }
      : { text: 'Nominal Range', color: 'text-[#10B981]' };

  return (
    <div className="space-y-3 pb-6">
      {/* Guided First-Time Inline Banner (non-blocking) */}
      {showOnboarding && (
        <div className="panel-surface rounded-md px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 border-[#7C5CFF]/40">
          <div className="flex items-start gap-2.5 text-xs">
            <HelpCircle className="w-4 h-4 text-[#22D3EE] shrink-0 mt-0.5" />
            <div className="leading-relaxed text-[#CBD5E1]">
              <span className="font-semibold text-[#F1F5F9]">Quick Start Guide:</span>{' '}
              Press <strong className="text-[#F1F5F9]">Start</strong> in the top bar to advance the multi-agent payment network, click any bank node in the 3D topology to inspect its liquidity and unconfirmed queue, or switch scenarios below to observe the Execution Paradox.
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onStartSim();
                onDismissOnboarding();
              }}
              className="px-3 py-1.5 text-[11px] font-medium text-white bg-[#7C5CFF] hover:bg-[#6B48FF] rounded whitespace-nowrap"
            >
              Run Simulation
            </button>
            <button
              type="button"
              onClick={onOpenStudio}
              className="px-3 py-1.5 text-[11px] text-[#CBD5E1] bg-[#1A2030] border border-[#2B344D] hover:bg-[#242C42] rounded whitespace-nowrap"
            >
              Configure
            </button>
            <button
              type="button"
              onClick={onDismissOnboarding}
              className="p-1 text-[#5C6780] hover:text-[#F1F5F9]"
              aria-label="Dismiss quick start guide"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Compact Scenario Switcher + Quick Actions Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          <span className="text-[11px] font-mono text-[#5C6780] mr-1.5 whitespace-nowrap shrink-0">Scenario:</span>
          {SCENARIO_PRESETS.map((sc) => {
            const active = simState.config.scenarioId === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => onQuickScenario(sc.id)}
                className={`px-2.5 py-1 text-[11px] rounded transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#7C5CFF]/25 text-[#F1F5F9] border border-[#7C5CFF]/60'
                    : 'text-[#8B96AE] hover:text-[#F1F5F9] bg-[#10131B] border border-[#1E2538]'
                }`}
              >
                {sc.shortLabel}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenDatasets}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1] bg-[#141824] border border-[#25304A] hover:border-[#22D3EE]/50 rounded whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5 text-[#22D3EE]" />
            Import
          </button>
          <button
            type="button"
            onClick={onSaveSnapshot}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1] bg-[#141824] border border-[#25304A] hover:border-[#22D3EE]/50 rounded whitespace-nowrap"
          >
            <BookmarkPlus className="w-3.5 h-3.5 text-[#22D3EE]" />
            Save Run
          </button>
          <div className="relative">
            <button
              type="button"
              onClick={() => setExportMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1] bg-[#141824] border border-[#25304A] hover:border-[#7C5CFF]/50 rounded whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#7C5CFF]" />
              Export
              <ChevronDown className="w-3 h-3 text-[#8B96AE]" />
            </button>
            {exportMenuOpen && (
              <div
                onMouseLeave={() => setExportMenuOpen(false)}
                className="absolute right-0 mt-1.5 w-52 bg-[#0F131D] border border-[#2B344D] rounded-md shadow-2xl z-40 py-1 text-[11px]"
              >
                {([
                  { kind: 'timeseries', label: 'Time Series (CSV)' },
                  { kind: 'transactions', label: 'Transactions (CSV)' },
                  { kind: 'institutions', label: 'Institution Liquidity (CSV)' },
                  { kind: 'events', label: 'Activity Events (CSV)' },
                  { kind: 'decisions', label: 'Agent Decisions (CSV)' },
                  { kind: 'live_json', label: 'Full Live State (JSON)' },
                ] as const).map((item) => (
                  <button
                    key={item.kind}
                    type="button"
                    onClick={() => {
                      onExportData(item.kind);
                      setExportMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-1.5 text-[#CBD5E1] hover:bg-[#1E2538] hover:text-white transition-colors"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Primary Terminal Grid: Left Panels (A, C) | Central 3D Network | Right Panels (B, E) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch">
        {/* Left Analytical Column */}
        <div className="xl:col-span-3 flex flex-col gap-3 min-w-0">
          {/* Panel A — System Liquidity */}
          <section className="panel-surface rounded-md p-3.5 flex-1 flex flex-col min-w-0">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-[12px] font-semibold text-[#F1F5F9] flex items-center">
                System Liquidity
                <ParamTooltip text="Tracks freely usable liquidity vs precautionary reserves ring-fenced against unconfirmed payments." />
              </h2>
              <span className="text-[10px] font-mono text-[#5C6780]">Panel A</span>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-2 mb-2.5">
              <div>
                <div className="text-[10px] text-[#8B96AE]">Available</div>
                <div className="text-[15px] font-mono font-semibold tabular-nums text-[#10B981]">
                  {formatMoneyM(latest?.availableLiquidity ?? 0)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#8B96AE]">Utilisation</div>
                <div className="text-[15px] font-mono font-semibold tabular-nums text-[#F1F5F9]">
                  {(latest?.liquidityUtilization ?? 0).toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#8B96AE]">Reserved</div>
                <div className="text-xs font-mono tabular-nums text-[#A78BFA]">
                  {formatMoneyM(latest?.reservedLiquidity ?? 0)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#8B96AE]">Shortfall (Cum.)</div>
                <div className="text-xs font-mono tabular-nums text-[#F43F5E]">
                  {formatMoneyM(latest?.cumulativeShortfall ?? 0)}
                </div>
              </div>
            </div>

            <div className="h-[118px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={recentSeries} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                  <defs>
                    <linearGradient id="liqGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="resGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#7C5CFF" stopOpacity={0.38} />
                      <stop offset="95%" stopColor="#7C5CFF" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#1E2538" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="tick" tick={{ fontSize: 9, fill: '#5C6780' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 9, fill: '#5C6780' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Area type="monotone" dataKey="availableLiquidity" name="Available ($M)" stroke="#10B981" strokeWidth={1.6} fill="url(#liqGrad)" isAnimationActive={false} />
                  <Area type="monotone" dataKey="reservedLiquidity" name="Reserved ($M)" stroke="#7C5CFF" strokeWidth={1.4} fill="url(#resGrad)" isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-2 pt-2 border-t border-[#1E2538]">
              <div className="text-[10px] text-[#5C6780] mb-1">Institution Distribution ($M)</div>
              <div className="h-[68px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={liquidityDistData} margin={{ top: 2, right: 2, left: -28, bottom: 0 }}>
                    <XAxis dataKey="code" tick={{ fontSize: 8, fill: '#5C6780' }} axisLine={false} tickLine={false} interval={1} />
                    <YAxis tick={{ fontSize: 8, fill: '#5C6780' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                    <Bar dataKey="avail" name="Available" stackId="a" fill="#22D3EE" isAnimationActive={false} />
                    <Bar dataKey="reserved" name="Reserved" stackId="a" fill="#7C5CFF" isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Panel C — Payment Backlog */}
          <section className="panel-surface rounded-md p-3.5 min-w-0">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-[12px] font-semibold text-[#F1F5F9] flex items-center">
                Payment Backlog
                <ParamTooltip text="Unsettled NOT_EXECUTED payments remaining in sender queues due to liquidity constraints or deferrals." />
              </h2>
              <span className="text-[10px] font-mono text-[#5C6780]">Panel C</span>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 mb-2">
              <div>
                <div className="text-[10px] text-[#8B96AE]">Pending Count</div>
                <div className="text-[15px] font-mono font-semibold tabular-nums text-[#F1F5F9]">
                  {latest?.backlogCount ?? 0}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#8B96AE]">Pending Value</div>
                <div className="text-[15px] font-mono font-semibold tabular-nums text-[#F59E0B]">
                  {formatMoneyM(latest?.backlogValue ?? 0)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#8B96AE]">Avg Queue</div>
                <div className="text-xs font-mono tabular-nums text-[#CBD5E1]">
                  {(latest?.avgQueueLength ?? 0).toFixed(2)} tx
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#8B96AE]">Max Queue</div>
                <div className="text-xs font-mono tabular-nums text-[#CBD5E1]">
                  {latest?.maxQueueLength ?? 0} tx
                </div>
              </div>
            </div>

            <div className="h-[104px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={recentSeries} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                  <defs>
                    <linearGradient id="bklGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#E11D48" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#E11D48" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#1E2538" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="tick" tick={{ fontSize: 9, fill: '#5C6780' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 9, fill: '#5C6780' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Area type="monotone" dataKey="backlogValue" name="Backlog ($M)" stroke="#E11D48" strokeWidth={1.6} fill="url(#bklGrad)" isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>

        {/* Center Hero: Live 3D Interconnected Financial Network */}
        <section className="xl:col-span-6 panel-surface rounded-md overflow-hidden flex flex-col min-h-[460px] xl:min-h-[540px] relative">
          <div className="px-3.5 py-2.5 border-b border-[#1E2538] flex flex-wrap items-center justify-between gap-2 bg-[#0D111A]">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-[#F1F5F9]">Interbank Payment Topology</span>
              <span className="text-[#364261]">·</span>
              <span className="font-mono text-[11px] text-[#8B96AE]">
                {simState.institutions.length} nodes / {simState.edges.length} links
              </span>
              <span className="text-[#364261]">·</span>
              <span className="font-mono text-[11px] text-[#22D3EE]">
                {getScenarioLabel(simState.config.scenarioId)}
              </span>
            </div>
            <div className="text-[11px] font-mono text-[#5C6780] tabular-nums">
              Seed {simState.seed} · Drag to orbit · Click node to inspect
            </div>
          </div>

          <div className="relative flex-1 min-h-[400px]">
            <DashboardNetwork3D
              simState={simState}
              selectedBankId={selectedBankId}
              onSelectBank={onSelectBank}
            />

            {/* Contextual Institution Inspector Drawer */}
            {selectedBank && selectedBankStats && (
              <div className="absolute top-3 right-3 bottom-14 w-[280px] max-w-[calc(100%-24px)] bg-[#0C1019]/96 border border-[#2B344D] rounded-md shadow-2xl flex flex-col overflow-hidden z-20">
                <div className="px-3 py-2.5 border-b border-[#1E2538] flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#22D3EE]">{selectedBank.code}</span>
                      <span className="text-[10px] text-[#8B96AE]">{selectedBank.tier}</span>
                    </div>
                    <div className="text-xs font-medium text-[#F1F5F9] mt-0.5">{selectedBank.name}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectBank(null)}
                    className="text-[#5C6780] hover:text-[#F1F5F9]"
                    aria-label="Close institution inspector"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-3 text-[11px]">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-2 bg-[#141824] rounded border border-[#1E2538]">
                      <div className="text-[10px] text-[#8B96AE]">Available Liq.</div>
                      <div className="font-mono font-semibold tabular-nums text-[#10B981]">
                        {formatMoneyM(selectedBank.availableLiquidity)}
                      </div>
                    </div>
                    <div className="p-2 bg-[#141824] rounded border border-[#1E2538]">
                      <div className="text-[10px] text-[#8B96AE]">Reserved</div>
                      <div className="font-mono font-semibold tabular-nums text-[#A78BFA]">
                        {formatMoneyM(selectedBank.reservedLiquidity)}
                      </div>
                    </div>
                    <div className="p-2 bg-[#141824] rounded border border-[#1E2538]">
                      <div className="text-[10px] text-[#8B96AE]">Unconfirmed Out</div>
                      <div className="font-mono font-semibold tabular-nums text-[#F59E0B]">
                        {formatMoneyM(selectedBank.unconfirmedDebit)}
                      </div>
                    </div>
                    <div className="p-2 bg-[#141824] rounded border border-[#1E2538]">
                      <div className="text-[10px] text-[#8B96AE]">Stress Index</div>
                      <div
                        className={`font-mono font-semibold tabular-nums ${
                          selectedBank.isStressed ? 'text-[#F43F5E]' : 'text-[#CBD5E1]'
                        }`}
                      >
                        {(selectedBank.stressLevel * 100).toFixed(0)}%
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1 border-t border-[#1E2538] pt-2">
                    <div className="flex justify-between text-[#8B96AE]">
                      <span>Outgoing Queue</span>
                      <span className="font-mono tabular-nums text-[#F1F5F9]">
                        {selectedBank.outgoingQueueCount} ({formatMoneyM(selectedBank.outgoingQueueValue)})
                      </span>
                    </div>
                    <div className="flex justify-between text-[#8B96AE]">
                      <span>Incoming Queue</span>
                      <span className="font-mono tabular-nums text-[#F1F5F9]">
                        {selectedBank.incomingQueueCount} ({formatMoneyM(selectedBank.incomingQueueValue)})
                      </span>
                    </div>
                    <div className="flex justify-between text-[#8B96AE]">
                      <span>Total Obligations</span>
                      <span className="font-mono tabular-nums text-[#F1F5F9]">
                        {formatMoneyM(selectedBank.obligationsTotal)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#8B96AE]">
                      <span>Cumulative Shortfall</span>
                      <span className="font-mono tabular-nums text-[#F43F5E]">
                        {formatMoneyM(selectedBank.shortfallAccumulated)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#8B96AE]">
                      <span>Retries / Defers / Reroutes</span>
                      <span className="font-mono tabular-nums text-[#CBD5E1]">
                        {selectedBank.retryCount} / {selectedBank.deferCount} / {selectedBank.rerouteCount}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#8B96AE]">
                      <span>Counterparties (Out / In)</span>
                      <span className="font-mono tabular-nums text-[#CBD5E1]">
                        {selectedBankStats.outEdges.length} / {selectedBankStats.inEdges.length}
                      </span>
                    </div>
                  </div>

                  <div className="border-t border-[#1E2538] pt-2">
                    <div className="text-[10px] font-mono text-[#8B96AE] mb-1">Active Decision Policy</div>
                    <div className="text-[11px] font-mono text-[#CBD5E1] space-y-0.5">
                      <div>Retry: {selectedBank.decisionPolicy.retryPolicy} ({selectedBank.decisionPolicy.waitTimeout}t)</div>
                      <div>Reserve: {selectedBank.decisionPolicy.reservationPolicy}</div>
                    </div>
                  </div>

                  {selectedBankStats.unconfirmedOut.length > 0 && (
                    <div className="border-t border-[#1E2538] pt-2">
                      <div className="text-[10px] font-mono text-[#F59E0B] mb-1 flex items-center gap-1">
                        <Clock className="w-3 h-3" /> Executed, Unconfirmed ({selectedBankStats.unconfirmedOut.length})
                      </div>
                      <div className="space-y-1">
                        {selectedBankStats.unconfirmedOut.slice(0, 4).map((p) => (
                          <div key={p.id} className="flex justify-between font-mono text-[10px] text-[#CBD5E1]">
                            <span>{p.ref} → {bankLookup.get(p.receiverId)}</span>
                            <span className="tabular-nums text-[#F59E0B]">${p.amount.toFixed(1)}M</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedBankStats.bankPayments.length > 0 && (
                    <div className="border-t border-[#1E2538] pt-2">
                      <div className="text-[10px] font-mono text-[#8B96AE] mb-1">Recent Activity</div>
                      <div className="space-y-1">
                        {selectedBankStats.bankPayments.map((p) => {
                          const isOut = p.senderId === selectedBank.id;
                          return (
                            <div key={p.id} className="flex items-center justify-between text-[10px] font-mono">
                              <span className="inline-flex items-center gap-1 text-[#CBD5E1] truncate">
                                {isOut ? (
                                  <ArrowUpRight className="w-3 h-3 text-[#F59E0B] shrink-0" />
                                ) : (
                                  <ArrowDownLeft className="w-3 h-3 text-[#10B981] shrink-0" />
                                )}
                                {p.ref}
                              </span>
                              <span className="tabular-nums text-[#8B96AE] ml-2">${p.amount.toFixed(1)}M</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right Analytical Column */}
        <div className="xl:col-span-3 flex flex-col gap-3 min-w-0">
          {/* Panel B — Payment Acknowledgements */}
          <section className="panel-surface rounded-md p-3.5 flex-1 flex flex-col min-w-0">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-[12px] font-semibold text-[#F1F5F9] flex items-center">
                Payment Acknowledgements
                <ParamTooltip text="Separates executed rail transfers from confirmed receipt. High unconfirmed counts signal operational ambiguity." />
              </h2>
              <span className="text-[10px] font-mono text-[#5C6780]">Panel B</span>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-2 mb-2.5">
              <div>
                <div className="text-[10px] text-[#8B96AE]">Confirmed Final</div>
                <div className="text-[15px] font-mono font-semibold tabular-nums text-[#10B981]">
                  {simState.totalConfirmed}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#8B96AE]">Unconfirmed Now</div>
                <div className="text-[15px] font-mono font-semibold tabular-nums text-[#F59E0B]">
                  {simState.totalUncertainNow}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#8B96AE]">Delayed (Cum.)</div>
                <div className="text-xs font-mono tabular-nums text-[#CBD5E1]">
                  {simState.totalDelayedAcks}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#8B96AE]">Avg Ack Delay</div>
                <div className="text-xs font-mono tabular-nums text-[#22D3EE]">
                  {(latest?.avgAckDelay ?? 0).toFixed(2)} ticks
                </div>
              </div>
            </div>

            <div className="text-[10px] text-[#8B96AE] mb-1.5 px-2 py-1 bg-[#0B0E16] border border-[#1E2538] rounded flex items-center justify-between">
              <span>Executed ≠ Confirmed</span>
              <span className="font-mono tabular-nums text-[#F59E0B]">
                {formatMoneyM(latest?.unconfirmedLiquidity ?? 0)} in transit
              </span>
            </div>

            <div className="h-[118px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={recentSeries} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                  <CartesianGrid stroke="#1E2538" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="tick" tick={{ fontSize: 9, fill: '#5C6780' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 9, fill: '#5C6780' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Line type="monotone" dataKey="ackUncertainCount" name="Unconfirmed" stroke="#F59E0B" strokeWidth={1.7} dot={false} isAnimationActive={false} />
                  <Line type="monotone" dataKey="avgAckDelay" name="Avg Delay (t)" stroke="#22D3EE" strokeWidth={1.4} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-2 pt-2 border-t border-[#1E2538] flex items-center justify-between text-[11px] font-mono">
              <span className="text-[#8B96AE]">Completion Rate</span>
              <span className="tabular-nums text-[#10B981] font-medium">
                {(latest?.completionRate ?? 100).toFixed(1)}%
              </span>
            </div>
          </section>

          {/* Panel E — Systemic Risk Monitor */}
          <section className="panel-surface rounded-md p-3.5 min-w-0">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-[12px] font-semibold text-[#F1F5F9] flex items-center">
                Systemic Risk Monitor
                <ParamTooltip text="Experimental research indicators derived from current simulation state; not regulatory risk scores." />
              </h2>
              <span className="text-[10px] font-mono text-[#5C6780]">Panel E</span>
            </div>

            <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#1E2538]">
              <span className="text-[11px] text-[#8B96AE]">Experimental Indicator</span>
              <span className={`inline-flex items-center gap-1 text-[11px] font-mono font-medium ${riskLabel.color}`}>
                <AlertTriangle className="w-3 h-3" />
                {riskLabel.text}
              </span>
            </div>

            <div className="space-y-2 text-[11px]">
              <div className="flex items-center justify-between">
                <span className="text-[#8B96AE]">Stressed Institutions</span>
                <span className={`font-mono tabular-nums ${(latest?.stressedInstitutions ?? 0) > 0 ? 'text-[#F43F5E]' : 'text-[#CBD5E1]'}`}>
                  {latest?.stressedInstitutions ?? 0} / {simState.institutions.length}
                </span>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[#8B96AE]">Payment Congestion</span>
                  <span className="font-mono tabular-nums text-[#CBD5E1]">
                    {((latest?.congestionIndex ?? 0) * 100).toFixed(0)}%
                  </span>
                </div>
                <div className="h-1.5 w-full bg-[#0B0E16] rounded overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#22D3EE] via-[#7C5CFF] to-[#E11D48] transition-all duration-200"
                    style={{ width: `${Math.min(100, Math.round((latest?.congestionIndex ?? 0) * 100))}%` }}
                  />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#8B96AE]">Network Concentration (HHI)</span>
                <span className="font-mono tabular-nums text-[#CBD5E1]">
                  {simState.hhiConcentration.toFixed(3)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#8B96AE]">Duplicate Debit Executions</span>
                <span className={`font-mono tabular-nums ${simState.totalDuplicateDebits > 0 ? 'text-[#F43F5E]' : 'text-[#CBD5E1]'}`}>
                  {simState.totalDuplicateDebits}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#8B96AE]">Decision Correlation</span>
                <span className="font-mono tabular-nums text-[#A78BFA]">
                  {(latest?.decisionCorrelation ?? 0).toFixed(2)}
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Bottom Analytical Row: Panel D (Transaction Flow) & Panel F (Live Activity Stream) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
        {/* Panel D — Transaction Flow */}
        <section className="xl:col-span-5 panel-surface rounded-md p-3.5 min-w-0">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-[12px] font-semibold text-[#F1F5F9]">Transaction Flow</h2>
            <span className="text-[10px] font-mono text-[#5C6780]">Panel D</span>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-3 text-[11px]">
            <div>
              <div className="text-[10px] text-[#8B96AE]">Incoming</div>
              <div className="font-mono font-semibold tabular-nums text-[#F1F5F9]">{latest?.incomingPayments ?? 0}</div>
            </div>
            <div>
              <div className="text-[10px] text-[#8B96AE]">Outgoing</div>
              <div className="font-mono font-semibold tabular-nums text-[#22D3EE]">{latest?.outgoingPayments ?? 0}</div>
            </div>
            <div>
              <div className="text-[10px] text-[#8B96AE]">Completed</div>
              <div className="font-mono font-semibold tabular-nums text-[#10B981]">{latest?.completedTransactions ?? 0}</div>
            </div>
            <div>
              <div className="text-[10px] text-[#8B96AE]">Retried</div>
              <div className="font-mono font-semibold tabular-nums text-[#F59E0B]">{latest?.retriedTransactions ?? 0}</div>
            </div>
            <div>
              <div className="text-[10px] text-[#8B96AE]">Deferred</div>
              <div className="font-mono font-semibold tabular-nums text-[#A78BFA]">{latest?.deferredTransactions ?? 0}</div>
            </div>
            <div>
              <div className="text-[10px] text-[#8B96AE]">Dup. Cum.</div>
              <div className="font-mono font-semibold tabular-nums text-[#F43F5E]">{simState.totalDuplicateDebits}</div>
            </div>
          </div>

          <div className="h-[155px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={recentSeries.slice(-30)} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                <CartesianGrid stroke="#1E2538" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="tick" tick={{ fontSize: 9, fill: '#5C6780' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 9, fill: '#5C6780' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Bar dataKey="completedTransactions" name="Completed" fill="#10B981" isAnimationActive={false} />
                <Bar dataKey="retriedTransactions" name="Retried" fill="#F59E0B" isAnimationActive={false} />
                <Bar dataKey="deferredTransactions" name="Deferred" fill="#7C5CFF" isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Panel F — Simulation Activity Event Stream */}
        <section className="xl:col-span-7 panel-surface rounded-md p-3.5 min-w-0 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2">
              <h2 className="text-[12px] font-semibold text-[#F1F5F9]">Simulation Activity</h2>
              <span className="text-[10px] font-mono text-[#5C6780]">Panel F</span>
            </div>

            <div className="flex items-center gap-1">
              {(['all', 'warning', 'critical', 'success'] as const).map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setEventFilter(sev)}
                  className={`px-2 py-0.5 text-[10px] font-mono rounded transition-colors ${
                    eventFilter === sev
                      ? 'bg-[#1E2538] text-[#F1F5F9]'
                      : 'text-[#5C6780] hover:text-[#CBD5E1]'
                  }`}
                >
                  {sev === 'all' ? 'All' : sev.charAt(0).toUpperCase() + sev.slice(1)}
                </button>
              ))}
              <button
                type="button"
                onClick={() => onExportData('events')}
                className="ml-1 inline-flex items-center gap-1 px-2 py-0.5 text-[10px] text-[#8B96AE] hover:text-[#22D3EE]"
                title="Export event log CSV"
              >
                <Download className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="h-[188px] overflow-y-auto border border-[#1E2538] rounded bg-[#0A0D14]">
            {filteredEvents.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-xs text-[#5C6780] gap-2 p-4">
                <RefreshCw className="w-4 h-4 opacity-50" />
                <span>No simulation events recorded yet. Press Start to run the multi-agent network.</span>
              </div>
            ) : (
              <table className="w-full text-[11px] text-left">
                <thead className="sticky top-0 bg-[#10131B] border-b border-[#1E2538] text-[10px] font-mono text-[#5C6780]">
                  <tr>
                    <th className="px-2.5 py-1.5 font-medium">Time</th>
                    <th className="px-2 py-1.5 font-medium">Bank</th>
                    <th className="px-2 py-1.5 font-medium">Ref</th>
                    <th className="px-2 py-1.5 font-medium">Event</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2538]/60 font-mono">
                  {filteredEvents.map((ev) => {
                    const color =
                      ev.severity === 'critical'
                        ? 'text-[#F43F5E]'
                        : ev.severity === 'warning'
                        ? 'text-[#F59E0B]'
                        : ev.severity === 'success'
                        ? 'text-[#10B981]'
                        : 'text-[#8B96AE]';
                    return (
                      <tr key={ev.id} className="hover:bg-[#141824]/80">
                        <td className="px-2.5 py-1.5 text-[#5C6780] whitespace-nowrap tabular-nums">{ev.timestamp}</td>
                        <td className="px-2 py-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onSelectBank(ev.institutionId)}
                            className="text-[#22D3EE] hover:underline"
                          >
                            {ev.institutionCode}
                          </button>
                        </td>
                        <td className="px-2 py-1.5 text-[#8B96AE] whitespace-nowrap tabular-nums">{ev.paymentRef}</td>
                        <td className={`px-2 py-1.5 font-sans text-[11px] ${color}`}>{ev.message}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
