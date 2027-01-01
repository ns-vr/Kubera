/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import { Play, Copy, Save, RotateCcw, ArrowRight, Upload, Download } from 'lucide-react';
import { ParamTooltip } from '../components/ui';
import {
  exportAllConfigsJson,
  exportConfigJson,
  extractConfigsFromJson,
  readJsonFile,
} from '../engine/exporters';
import {
  DEFAULT_CONFIG,
  PARAMETER_TOOLTIPS,
  SCENARIO_PRESETS,
  applyScenarioPreset,
} from '../engine/scenarios';
import {
  DatasetRecord,
  DelayDistribution,
  ExperimentConfig,
  LiquidityDistribution,
  RecoveryBehaviour,
  ReservationPolicy,
  RetryPolicy,
  ScenarioId,
} from '../engine/types';

interface ExperimentStudioPageProps {
  config: ExperimentConfig;
  datasets: DatasetRecord[];
  savedConfigs: ExperimentConfig[];
  onChangeConfig: (cfg: ExperimentConfig) => void;
  onApplyLive: (cfg: ExperimentConfig) => void;
  onRunBatch: (cfg: ExperimentConfig) => void;
  onSaveConfig: (cfg: ExperimentConfig) => void;
  onDuplicateConfig: (cfg: ExperimentConfig) => void;
  onImportConfigs: (configs: ExperimentConfig[]) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', msg: string) => void;
}

export function ExperimentStudioPage({
  config,
  datasets,
  savedConfigs,
  onChangeConfig,
  onApplyLive,
  onRunBatch,
  onSaveConfig,
  onDuplicateConfig,
  onImportConfigs,
  onNotify,
}: ExperimentStudioPageProps) {
  const [isRunning, setIsRunning] = useState(false);
  const configImportRef = useRef<HTMLInputElement | null>(null);

  const handleImportFile = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    try {
      const raw = await readJsonFile(file);
      const imported = extractConfigsFromJson(raw);
      onImportConfigs(imported);
      onChangeConfig(imported[0]);
      onNotify('success', `Imported ${imported.length} experiment config(s) from "${file.name}".`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to import configuration.');
    }
  };

  const update = <K extends keyof ExperimentConfig>(key: K, value: ExperimentConfig[K]) => {
    onChangeConfig({
      ...config,
      [key]: value,
      scenarioId: key === 'scenarioId' ? (value as ScenarioId) : 'custom',
    });
  };

  const handlePreset = (scenarioId: ScenarioId) => {
    const next = applyScenarioPreset(config, scenarioId);
    onChangeConfig(next);
  };

  const handleBatchRun = () => {
    setIsRunning(true);
    // Yield briefly so UI button renders running state
    window.setTimeout(() => {
      onRunBatch(config);
      setIsRunning(false);
    }, 30);
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Header & Actions */}
      <div className="panel-surface rounded-md p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-[#F1F5F9]">Experiment Configuration Studio</h1>
          <p className="text-xs text-[#8B96AE] mt-1">
            Modify network structure, acknowledgement latency, autonomous retry/reservation policies, and correlation parameters.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={configImportRef}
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
            onClick={() => configImportRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#CBD5E1] bg-[#10131B] border border-[#25304A] hover:border-[#22D3EE]/50 rounded"
          >
            <Upload className="w-3.5 h-3.5 text-[#22D3EE]" /> Import Config
          </button>
          <button
            type="button"
            onClick={() => {
              exportConfigJson(config);
              onNotify('success', `Exported configuration "${config.name}" as JSON.`);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#CBD5E1] bg-[#10131B] border border-[#25304A] hover:border-[#10B981]/50 rounded"
          >
            <Download className="w-3.5 h-3.5 text-[#10B981]" /> Export Config
          </button>
          <button
            type="button"
            onClick={() => onChangeConfig({ ...DEFAULT_CONFIG, id: `exp-${Date.now().toString(36)}` })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#8B96AE] hover:text-[#F1F5F9] bg-[#10131B] border border-[#25304A] rounded"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Defaults
          </button>
          <button
            type="button"
            onClick={() => onDuplicateConfig(config)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#CBD5E1] bg-[#141824] border border-[#2B344D] hover:border-[#7C5CFF]/60 rounded"
          >
            <Copy className="w-3.5 h-3.5" /> Duplicate
          </button>
          <button
            type="button"
            onClick={() => onSaveConfig(config)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#CBD5E1] bg-[#141824] border border-[#2B344D] hover:border-[#22D3EE]/60 rounded"
          >
            <Save className="w-3.5 h-3.5 text-[#22D3EE]" /> Save Config
          </button>
          <button
            type="button"
            onClick={() => onApplyLive(config)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#F1F5F9] bg-[#1E2538] border border-[#364261] hover:bg-[#27314B] rounded"
          >
            Load in Live View <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={isRunning}
            onClick={handleBatchRun}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-[#7C5CFF] hover:bg-[#6B48FF] disabled:opacity-60 rounded"
          >
            <Play className="w-3.5 h-3.5" />
            {isRunning ? 'Running...' : `Run Batch (n=${config.repetitions})`}
          </button>
        </div>
      </div>

      {/* Scenario Presets Strip */}
      <div className="panel-surface rounded-md p-4">
        <div className="text-xs font-semibold text-[#F1F5F9] mb-2.5">Predefined Scenarios</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-2">
          {SCENARIO_PRESETS.map((sc) => {
            const active = config.scenarioId === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => handlePreset(sc.id)}
                className={`text-left p-2.5 rounded border transition-colors ${
                  active
                    ? 'bg-[#7C5CFF]/18 border-[#7C5CFF] text-[#F1F5F9]'
                    : 'bg-[#0C1019] border-[#1E2538] text-[#8B96AE] hover:border-[#2B344D] hover:text-[#CBD5E1]'
                }`}
              >
                <div className="text-[11px] font-semibold truncate">{sc.name}</div>
                <div className="text-[10px] font-mono text-[#5C6780] mt-1">
                  Delay {Math.round((sc.configOverrides.ackDelayProbability ?? 0.08) * 100)}%
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Metadata & Saved Configurations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 panel-surface rounded-md p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-[#8B96AE] mb-1">Experiment Name</label>
            <input
              type="text"
              value={config.name}
              onChange={(e) => update('name', e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-[#0B0E16] border border-[#25304A] rounded text-[#F1F5F9] focus:border-[#7C5CFF] outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-[#8B96AE] mb-1">Research Objective / Notes</label>
            <input
              type="text"
              value={config.description}
              onChange={(e) => update('description', e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-[#0B0E16] border border-[#25304A] rounded text-[#CBD5E1] focus:border-[#7C5CFF] outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#8B96AE] mb-1">Active Reference Dataset</label>
            <select
              value={config.datasetId}
              onChange={(e) => update('datasetId', e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-[#0B0E16] border border-[#25304A] rounded text-[#F1F5F9] focus:border-[#7C5CFF] outline-none"
            >
              {datasets.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.sourceType === 'built_in_synthetic' ? 'Synthetic' : 'CSV'})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] text-[#8B96AE] mb-1">
                Periods
              </label>
              <input
                type="number"
                min={30}
                max={360}
                value={config.totalPeriods}
                onChange={(e) => update('totalPeriods', Math.max(30, Math.min(360, Number(e.target.value) || 120)))}
                className="w-full px-2 py-1.5 text-xs font-mono tabular-nums bg-[#0B0E16] border border-[#25304A] rounded text-[#F1F5F9]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#8B96AE] mb-1">
                Seed
                <ParamTooltip text={PARAMETER_TOOLTIPS.seed} />
              </label>
              <input
                type="number"
                value={config.seed}
                onChange={(e) => update('seed', Math.max(1, Number(e.target.value) || 42019))}
                className="w-full px-2 py-1.5 text-xs font-mono tabular-nums bg-[#0B0E16] border border-[#25304A] rounded text-[#F1F5F9]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#8B96AE] mb-1">
                Reps
                <ParamTooltip text={PARAMETER_TOOLTIPS.repetitions} />
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={config.repetitions}
                onChange={(e) => update('repetitions', Math.max(1, Math.min(20, Number(e.target.value) || 5)))}
                className="w-full px-2 py-1.5 text-xs font-mono tabular-nums bg-[#0B0E16] border border-[#25304A] rounded text-[#F1F5F9]"
              />
            </div>
          </div>
        </div>

        {/* Saved Configs */}
        <div className="panel-surface rounded-md p-4 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-semibold text-[#F1F5F9]">
              Saved Configurations ({savedConfigs.length})
            </span>
            {savedConfigs.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  exportAllConfigsJson(savedConfigs);
                  onNotify('success', `Exported ${savedConfigs.length} saved configuration(s).`);
                }}
                className="text-[10px] font-mono text-[#22D3EE] hover:underline"
              >
                Export All
              </button>
            )}
          </div>
          {savedConfigs.length === 0 ? (
            <div className="text-xs text-[#5C6780] flex-1 flex items-center justify-center border border-dashed border-[#1E2538] rounded p-4 text-center">
              Save a configuration to reload or duplicate later.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-[170px] overflow-y-auto">
              {savedConfigs.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onChangeConfig({ ...sc })}
                  className="w-full text-left px-2.5 py-2 rounded bg-[#0C1019] border border-[#1E2538] hover:border-[#22D3EE]/50 transition-colors"
                >
                  <div className="text-[11px] font-medium text-[#F1F5F9] truncate">{sc.name}</div>
                  <div className="text-[10px] font-mono text-[#5C6780]">
                    {sc.numInstitutions} banks · seed {sc.seed} · n={sc.repetitions}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Parameter Groups */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Financial Network */}
        <section className="panel-surface rounded-md p-4 space-y-4">
          <h2 className="text-xs font-semibold text-[#22D3EE] border-b border-[#1E2538] pb-2">
            1. Financial Network Parameters
          </h2>

          <RangeField
            label="Number of Institutions"
            tooltip={PARAMETER_TOOLTIPS.numInstitutions}
            value={config.numInstitutions}
            min={6}
            max={24}
            step={1}
            display={`${config.numInstitutions} banks`}
            onChange={(v) => update('numInstitutions', v)}
          />
          <RangeField
            label="Network Connectivity"
            tooltip={PARAMETER_TOOLTIPS.connectivity}
            value={config.connectivity}
            min={0.15}
            max={0.85}
            step={0.01}
            display={config.connectivity.toFixed(2)}
            onChange={(v) => update('connectivity', v)}
          />
          <RangeField
            label="Initial Aggregate Liquidity"
            tooltip={PARAMETER_TOOLTIPS.initialLiquidityTotal}
            value={config.initialLiquidityTotal}
            min={400}
            max={4000}
            step={50}
            display={`$${config.initialLiquidityTotal}M`}
            onChange={(v) => update('initialLiquidityTotal', v)}
          />
          <RangeField
            label="Transaction Volume / Period"
            tooltip={PARAMETER_TOOLTIPS.transactionVolumePerTick}
            value={config.transactionVolumePerTick}
            min={3}
            max={25}
            step={1}
            display={`${config.transactionVolumePerTick} tx/t`}
            onChange={(v) => update('transactionVolumePerTick', v)}
          />
          <RangeField
            label="Average Payment Size"
            tooltip={PARAMETER_TOOLTIPS.avgPaymentSize}
            value={config.avgPaymentSize}
            min={5}
            max={60}
            step={1}
            display={`$${config.avgPaymentSize}M`}
            onChange={(v) => update('avgPaymentSize', v)}
          />
          <div>
            <label className="text-[11px] text-[#CBD5E1] flex items-center mb-1">
              Initial Liquidity Distribution
              <ParamTooltip text={PARAMETER_TOOLTIPS.liquidityDistribution} />
            </label>
            <select
              value={config.liquidityDistribution}
              onChange={(e) => update('liquidityDistribution', e.target.value as LiquidityDistribution)}
              className="w-full px-3 py-1.5 text-xs bg-[#0B0E16] border border-[#25304A] rounded text-[#F1F5F9]"
            >
              <option value="uniform">Uniform Allocation</option>
              <option value="tiered_hub_spoke">Tiered Hub-and-Spoke (RTGS-like)</option>
              <option value="concentrated">Concentrated Core Clearing</option>
              <option value="stressed_tail">Stressed Peripheral Tail</option>
            </select>
          </div>
        </section>

        {/* Acknowledgement Uncertainty */}
        <section className="panel-surface rounded-md p-4 space-y-4">
          <h2 className="text-xs font-semibold text-[#F59E0B] border-b border-[#1E2538] pb-2">
            2. Acknowledgement Uncertainty
          </h2>

          <RangeField
            label="Acknowledgement Delay Probability"
            tooltip={PARAMETER_TOOLTIPS.ackDelayProbability}
            value={config.ackDelayProbability}
            min={0}
            max={0.95}
            step={0.01}
            display={`${Math.round(config.ackDelayProbability * 100)}%`}
            onChange={(v) => update('ackDelayProbability', v)}
          />
          <RangeField
            label="Mean Acknowledgement Delay"
            tooltip={PARAMETER_TOOLTIPS.meanAckDelayTicks}
            value={config.meanAckDelayTicks}
            min={1}
            max={20}
            step={1}
            display={`${config.meanAckDelayTicks} ticks`}
            onChange={(v) => update('meanAckDelayTicks', v)}
          />
          <RangeField
            label="Execution Uncertainty Probability"
            tooltip={PARAMETER_TOOLTIPS.executionUncertaintyProb}
            value={config.executionUncertaintyProb}
            min={0}
            max={0.95}
            step={0.01}
            display={`${Math.round(config.executionUncertaintyProb * 100)}%`}
            onChange={(v) => update('executionUncertaintyProb', v)}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="text-[11px] text-[#CBD5E1] flex items-center mb-1">
                Delay Distribution
                <ParamTooltip text={PARAMETER_TOOLTIPS.delayDistribution} />
              </label>
              <select
                value={config.delayDistribution}
                onChange={(e) => update('delayDistribution', e.target.value as DelayDistribution)}
                className="w-full px-3 py-1.5 text-xs bg-[#0B0E16] border border-[#25304A] rounded text-[#F1F5F9]"
              >
                <option value="fixed">Fixed Latency</option>
                <option value="exponential">Exponential</option>
                <option value="lognormal">Log-Normal</option>
                <option value="heavy_tail">Heavy-Tail (Pareto)</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] text-[#CBD5E1] flex items-center mb-1">
                Recovery Behaviour
                <ParamTooltip text={PARAMETER_TOOLTIPS.recoveryBehaviour} />
              </label>
              <select
                value={config.recoveryBehaviour}
                onChange={(e) => update('recoveryBehaviour', e.target.value as RecoveryBehaviour)}
                className="w-full px-3 py-1.5 text-xs bg-[#0B0E16] border border-[#25304A] rounded text-[#F1F5F9]"
              >
                <option value="eventual">Eventual Gradual</option>
                <option value="burst_recovery">Burst Recovery</option>
                <option value="persistent_loss">Persistent Ambiguity</option>
              </select>
            </div>
          </div>
        </section>

        {/* Agent Behaviour */}
        <section className="panel-surface rounded-md p-4 space-y-4">
          <h2 className="text-xs font-semibold text-[#7C5CFF] border-b border-[#1E2538] pb-2">
            3. Autonomous Agent Behaviour
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] text-[#CBD5E1] flex items-center mb-1">
                Retry Policy
                <ParamTooltip text={PARAMETER_TOOLTIPS.retryPolicy} />
              </label>
              <select
                value={config.retryPolicy}
                onChange={(e) => update('retryPolicy', e.target.value as RetryPolicy)}
                className="w-full px-3 py-1.5 text-xs bg-[#0B0E16] border border-[#25304A] rounded text-[#F1F5F9]"
              >
                <option value="none">None (Wait Only)</option>
                <option value="wait_timeout">Wait Then Timeout Retry</option>
                <option value="aggressive">Aggressive Retry</option>
                <option value="adaptive_backoff">Adaptive Backoff</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] text-[#CBD5E1] flex items-center mb-1">
                Liquidity Reservation
                <ParamTooltip text={PARAMETER_TOOLTIPS.reservationPolicy} />
              </label>
              <select
                value={config.reservationPolicy}
                onChange={(e) => update('reservationPolicy', e.target.value as ReservationPolicy)}
                className="w-full px-3 py-1.5 text-xs bg-[#0B0E16] border border-[#25304A] rounded text-[#F1F5F9]"
              >
                <option value="none">None</option>
                <option value="proportional">Proportional</option>
                <option value="conservative">Conservative Hoarding</option>
                <option value="dynamic_stress">Dynamic Stress-Based</option>
              </select>
            </div>
          </div>

          <RangeField
            label="Wait Timeout Threshold"
            tooltip={PARAMETER_TOOLTIPS.waitTimeoutTicks}
            value={config.waitTimeoutTicks}
            min={2}
            max={16}
            step={1}
            display={`${config.waitTimeoutTicks} ticks`}
            onChange={(v) => update('waitTimeoutTicks', v)}
          />
          <RangeField
            label="Reservation Ratio"
            tooltip={PARAMETER_TOOLTIPS.reservationRatio}
            value={config.reservationRatio}
            min={0}
            max={1.25}
            step={0.05}
            display={`${config.reservationRatio.toFixed(2)}x`}
            onChange={(v) => update('reservationRatio', v)}
          />
          <RangeField
            label="Decision Stress Threshold"
            tooltip={PARAMETER_TOOLTIPS.decisionThreshold}
            value={config.decisionThreshold}
            min={0.15}
            max={0.85}
            step={0.01}
            display={config.decisionThreshold.toFixed(2)}
            onChange={(v) => update('decisionThreshold', v)}
          />
          <RangeField
            label="Agent Decision Noise"
            tooltip={PARAMETER_TOOLTIPS.decisionNoise}
            value={config.decisionNoise}
            min={0}
            max={0.45}
            step={0.01}
            display={config.decisionNoise.toFixed(2)}
            onChange={(v) => update('decisionNoise', v)}
          />

          <label className="inline-flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={config.allowRerouting}
              onChange={(e) => update('allowRerouting', e.target.checked)}
              className="rounded border-[#25304A] accent-[#7C5CFF]"
            />
            Allow payment rerouting around congested corridors
          </label>
        </section>

        {/* Correlation Parameters */}
        <section className="panel-surface rounded-md p-4 space-y-4">
          <h2 className="text-xs font-semibold text-[#10B981] border-b border-[#1E2538] pb-2">
            4. Correlation &amp; Synchronization Parameters
          </h2>

          <RangeField
            label="Shared Information Correlation"
            tooltip={PARAMETER_TOOLTIPS.sharedInfoCorrelation}
            value={config.sharedInfoCorrelation}
            min={0}
            max={1}
            step={0.01}
            display={config.sharedInfoCorrelation.toFixed(2)}
            onChange={(v) => update('sharedInfoCorrelation', v)}
          />
          <RangeField
            label="Decision-Noise Correlation"
            tooltip={PARAMETER_TOOLTIPS.decisionNoiseCorrelation}
            value={config.decisionNoiseCorrelation}
            min={0}
            max={1}
            step={0.01}
            display={config.decisionNoiseCorrelation.toFixed(2)}
            onChange={(v) => update('decisionNoiseCorrelation', v)}
          />
          <RangeField
            label="Policy Similarity"
            tooltip={PARAMETER_TOOLTIPS.policySimilarity}
            value={config.policySimilarity}
            min={0}
            max={1}
            step={0.01}
            display={config.policySimilarity.toFixed(2)}
            onChange={(v) => update('policySimilarity', v)}
          />
          <RangeField
            label="Correlated Response Probability"
            tooltip={PARAMETER_TOOLTIPS.correlatedResponseProb}
            value={config.correlatedResponseProb}
            min={0}
            max={1}
            step={0.01}
            display={`${Math.round(config.correlatedResponseProb * 100)}%`}
            onChange={(v) => update('correlatedResponseProb', v)}
          />

          <div className="mt-3 p-3 bg-[#0B0E16] border border-[#1E2538] rounded text-[11px] leading-relaxed text-[#8B96AE]">
            <span className="text-[#CBD5E1] font-medium">Methodological Note:</span> High correlation parameters test synchronization hypotheses empirically—outcomes are not pre-assumed to amplify shortfall and depend on liquidity buffers and recovery mode.
          </div>
        </section>
      </div>
    </div>
  );
}

function RangeField({
  label,
  tooltip,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  tooltip: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (val: number) => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between text-[11px] mb-1">
        <span className="text-[#CBD5E1] flex items-center">
          {label}
          <ParamTooltip text={tooltip} />
        </span>
        <span className="font-mono tabular-nums text-[#22D3EE]">{display}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 bg-[#0B0E16] rounded-lg appearance-none cursor-pointer accent-[#7C5CFF]"
      />
    </div>
  );
}
