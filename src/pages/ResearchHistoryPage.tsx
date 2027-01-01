/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useRef, useState } from 'react';
import { Search, Copy, FileText, Download, Upload, Trash2, BarChart2, GitCompare } from 'lucide-react';
import { ConfirmDialog, formatMoneyM } from '../components/ui';
import {
  exportAllRunsJson,
  exportRunJson,
  exportRunStatsCsv,
  extractRunsFromJson,
  generateResearchPdfReport,
  readJsonFile,
} from '../engine/exporters';
import { SCENARIO_PRESETS, getScenarioLabel } from '../engine/scenarios';
import { ScenarioId, SimulationRun } from '../engine/types';

interface ResearchHistoryPageProps {
  runs: SimulationRun[];
  onOpenAnalytics: (runId: string) => void;
  onDuplicateConfig: (run: SimulationRun) => void;
  onCompare: () => void;
  onDeleteRun: (runId: string) => void;
  onImportRuns: (imported: SimulationRun[]) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', msg: string) => void;
}

export function ResearchHistoryPage({
  runs,
  onOpenAnalytics,
  onDuplicateConfig,
  onCompare,
  onDeleteRun,
  onImportRuns,
  onNotify,
}: ResearchHistoryPageProps) {
  const importRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [scenarioFilter, setScenarioFilter] = useState<ScenarioId | 'all'>('all');
  const [deleteTarget, setDeleteTarget] = useState<SimulationRun | null>(null);

  const handleImportFile = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    try {
      const raw = await readJsonFile(file);
      const imported = extractRunsFromJson(raw);
      onImportRuns(imported);
      onNotify('success', `Imported ${imported.length} simulation run(s) from "${file.name}".`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to import simulation history.');
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return runs.filter((r) => {
      if (scenarioFilter !== 'all' && r.scenarioId !== scenarioFilter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.datasetName.toLowerCase().includes(q) ||
        String(r.seed).includes(q) ||
        getScenarioLabel(r.scenarioId).toLowerCase().includes(q)
      );
    });
  }, [runs, query, scenarioFilter]);

  return (
    <div className="space-y-4 pb-10">
      <div className="panel-surface rounded-md p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-[#F1F5F9]">Research History &amp; Reproducibility Log</h1>
          <p className="text-xs text-[#8B96AE] mt-1">
            Every completed run retains its exact configuration, dataset reference, random seed, and statistical outputs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#5C6780] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, seed, dataset…"
              className="pl-8 pr-3 py-1.5 text-xs bg-[#0B0E16] border border-[#25304A] rounded text-[#F1F5F9] focus:border-[#7C5CFF] outline-none w-56"
            />
          </div>
          <select
            value={scenarioFilter}
            onChange={(e) => setScenarioFilter(e.target.value as ScenarioId | 'all')}
            className="px-3 py-1.5 text-xs bg-[#0B0E16] border border-[#25304A] rounded text-[#CBD5E1]"
          >
            <option value="all">All Scenarios</option>
            {SCENARIO_PRESETS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
            <option value="custom">Custom</option>
          </select>
          <input
            ref={importRef}
            type="file"
            accept=".json"
            onChange={(e) => {
              handleImportFile(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#CBD5E1] bg-[#141824] border border-[#2B344D] hover:border-[#22D3EE]/60 rounded"
          >
            <Upload className="w-3.5 h-3.5 text-[#22D3EE]" /> Import Runs
          </button>
          <button
            type="button"
            onClick={() => {
              exportAllRunsJson(runs);
              onNotify('success', `Exported ${runs.length} run(s) as JSON history bundle.`);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#CBD5E1] bg-[#141824] border border-[#2B344D] hover:border-[#10B981]/60 rounded"
          >
            <Download className="w-3.5 h-3.5 text-[#10B981]" /> Export History
          </button>
          <button
            type="button"
            onClick={onCompare}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#CBD5E1] bg-[#141824] border border-[#2B344D] hover:border-[#7C5CFF]/60 rounded"
          >
            <GitCompare className="w-3.5 h-3.5 text-[#7C5CFF]" /> Compare
          </button>
        </div>
      </div>

      <div className="panel-surface rounded-md overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#5C6780]">
            No matching experiment runs found. Adjust search filters or execute a new run from the Experiment Studio.
          </div>
        ) : (
          <table className="w-full text-[11px] text-left">
            <thead className="bg-[#0D111A] border-b border-[#1E2538] font-mono text-[#8B96AE]">
              <tr>
                <th className="py-2.5 px-3 font-medium">Experiment</th>
                <th className="py-2.5 px-2 font-medium">Scenario</th>
                <th className="py-2.5 px-2 font-medium text-right">Seed</th>
                <th className="py-2.5 px-2 font-medium text-right">Reps</th>
                <th className="py-2.5 px-2 font-medium text-right">Shortfall</th>
                <th className="py-2.5 px-2 font-medium text-right">Peak Backlog</th>
                <th className="py-2.5 px-2 font-medium text-right">Completion</th>
                <th className="py-2.5 px-2 font-medium text-right">Dup. Debits</th>
                <th className="py-2.5 px-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2538]/70 font-mono tabular-nums">
              {filtered.map((run) => (
                <tr key={run.id} className="hover:bg-[#1A2030]/40">
                  <td className="py-2.5 px-3 font-sans">
                    <div className="font-medium text-[#F1F5F9]">{run.name}</div>
                    <div className="text-[10px] text-[#5C6780] font-mono">
                      {run.datasetName} · {new Date(run.createdAt).toLocaleString()}
                    </div>
                  </td>
                  <td className="py-2.5 px-2 font-sans text-[#22D3EE] whitespace-nowrap">
                    {getScenarioLabel(run.scenarioId)}
                  </td>
                  <td className="py-2.5 px-2 text-right text-[#8B96AE]">{run.seed}</td>
                  <td className="py-2.5 px-2 text-right text-[#8B96AE]">{run.repetitions}</td>
                  <td className={`py-2.5 px-2 text-right ${run.summary.totalLiquidityShortfall > 0 ? 'text-[#F43F5E]' : 'text-[#CBD5E1]'}`}>
                    {formatMoneyM(run.summary.totalLiquidityShortfall)}
                  </td>
                  <td className="py-2.5 px-2 text-right text-[#F59E0B]">
                    {formatMoneyM(run.summary.peakBacklogValue)}
                  </td>
                  <td className="py-2.5 px-2 text-right text-[#10B981]">
                    {run.summary.completionRate.toFixed(1)}%
                  </td>
                  <td className="py-2.5 px-2 text-right text-[#CBD5E1]">
                    {run.summary.duplicateDebitCount}
                  </td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenAnalytics(run.id)}
                        className="p-1.5 text-[#8B96AE] hover:text-[#22D3EE]"
                        title="Open analytics"
                      >
                        <BarChart2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicateConfig(run)}
                        className="p-1.5 text-[#8B96AE] hover:text-[#7C5CFF]"
                        title="Duplicate configuration in studio"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => exportRunStatsCsv(run)}
                        className="p-1.5 text-[#8B96AE] hover:text-[#22D3EE]"
                        title="Export statistics CSV"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          exportRunJson(run);
                          onNotify('success', `Exported "${run.name}" as JSON.`);
                        }}
                        className="px-1.5 py-0.5 text-[10px] font-mono text-[#10B981] hover:bg-[#10B981]/15 rounded"
                        title="Export complete run JSON"
                      >
                        JSON
                      </button>
                      <button
                        type="button"
                        onClick={() => generateResearchPdfReport(run)}
                        className="p-1.5 text-[#8B96AE] hover:text-[#F1F5F9]"
                        title="Export PDF report"
                      >
                        <FileText className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(run)}
                        className="p-1.5 text-[#5C6780] hover:text-[#F43F5E]"
                        title="Delete run"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove experiment run?"
        message={`Remove "${deleteTarget?.name ?? ''}" (seed ${deleteTarget?.seed ?? ''}) from local research history?`}
        confirmLabel="Remove Run"
        danger
        onConfirm={() => {
          if (deleteTarget) onDeleteRun(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
