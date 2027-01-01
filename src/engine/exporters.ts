/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { getScenarioLabel } from './scenarios';
import { welchTTest } from './statistics';
import {
  AgentDecision,
  DatasetRecord,
  ExperimentConfig,
  Institution,
  Payment,
  SimulationEvent,
  SimulationRun,
  SimulationState,
  TimeSeriesPoint,
} from './types';

function escapeCsvCell(val: unknown): string {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportTransactionsCsv(name: string, payments: Payment[]) {
  downloadCsv(
    `kubera-transactions-${name}.csv`,
    [
      'reference',
      'sender_id',
      'receiver_id',
      'amount_m',
      'created_tick',
      'executed_tick',
      'ack_due_tick',
      'confirmed_tick',
      'execution_state',
      'resolution',
      'retry_attempts',
      'is_duplicate_execution',
      'defer_ticks',
    ],
    payments.map((p) => [
      p.ref,
      p.senderId,
      p.receiverId,
      p.amount.toFixed(2),
      p.createdTick,
      p.executedTick ?? '',
      p.ackDueTick ?? '',
      p.confirmedTick ?? '',
      p.executionState,
      p.resolution,
      p.retryAttempts,
      p.isDuplicateExecution ? 'true' : 'false',
      p.deferTicks,
    ])
  );
}

export function exportEventsCsv(name: string, events: SimulationEvent[]) {
  downloadCsv(
    `kubera-events-${name}.csv`,
    ['event_id', 'tick', 'timestamp', 'type', 'severity', 'institution', 'counterparty', 'payment_ref', 'amount_m', 'message'],
    events.map((e) => [
      e.id,
      e.tick,
      e.timestamp,
      e.type,
      e.severity,
      e.institutionCode,
      e.counterpartyCode ?? '',
      e.paymentRef,
      e.amount.toFixed(2),
      e.message,
    ])
  );
}

export function exportInstitutionsCsv(name: string, institutions: Institution[]) {
  downloadCsv(
    `kubera-institution-liquidity-${name}.csv`,
    [
      'id',
      'code',
      'name',
      'tier',
      'initial_liquidity_m',
      'available_liquidity_m',
      'reserved_liquidity_m',
      'unconfirmed_debit_m',
      'outgoing_queue_count',
      'outgoing_queue_value_m',
      'shortfall_accumulated_m',
      'retry_count',
      'defer_count',
      'reroute_count',
      'stress_level',
      'degree_centrality',
      'weighted_centrality',
    ],
    institutions.map((i) => [
      i.id,
      i.code,
      i.name,
      i.tier,
      i.initialLiquidity.toFixed(2),
      i.availableLiquidity.toFixed(2),
      i.reservedLiquidity.toFixed(2),
      i.unconfirmedDebit.toFixed(2),
      i.outgoingQueueCount,
      i.outgoingQueueValue.toFixed(2),
      i.shortfallAccumulated.toFixed(2),
      i.retryCount,
      i.deferCount,
      i.rerouteCount,
      i.stressLevel.toFixed(3),
      i.degreeCentrality.toFixed(3),
      i.weightedCentrality.toFixed(3),
    ])
  );
}

export function exportTimeSeriesCsv(name: string, ts: TimeSeriesPoint[]) {
  downloadCsv(
    `kubera-timeseries-${name}.csv`,
    [
      'tick',
      'available_liquidity_m',
      'reserved_liquidity_m',
      'unconfirmed_liquidity_m',
      'liquidity_utilization_pct',
      'cumulative_shortfall_m',
      'period_shortfall_m',
      'backlog_count',
      'backlog_value_m',
      'avg_queue_length',
      'max_queue_length',
      'ack_confirmed_count',
      'ack_delayed_count',
      'ack_uncertain_count',
      'avg_ack_delay_ticks',
      'completed_tx',
      'retried_tx',
      'duplicate_executions',
      'deferred_tx',
      'stressed_institutions',
      'congestion_index',
      'decision_correlation',
      'completion_rate_pct',
    ],
    ts.map((p) => [
      p.tick,
      p.availableLiquidity,
      p.reservedLiquidity,
      p.unconfirmedLiquidity,
      p.liquidityUtilization,
      p.cumulativeShortfall,
      p.periodShortfall,
      p.backlogCount,
      p.backlogValue,
      p.avgQueueLength,
      p.maxQueueLength,
      p.ackConfirmedCount,
      p.ackDelayedCount,
      p.ackUncertainCount,
      p.avgAckDelay,
      p.completedTransactions,
      p.retriedTransactions,
      p.duplicateExecutions,
      p.deferredTransactions,
      p.stressedInstitutions,
      p.congestionIndex,
      p.decisionCorrelation,
      p.completionRate,
    ])
  );
}

export function exportDecisionsCsv(name: string, decisions: AgentDecision[]) {
  downloadCsv(
    `kubera-agent-decisions-${name}.csv`,
    ['id', 'tick', 'institution', 'payment_ref', 'action', 'amount_affected_m', 'shared_signal_triggered', 'cohort_size', 'reason'],
    decisions.map((d) => [
      d.id,
      d.tick,
      d.institutionCode,
      d.paymentRef,
      d.action,
      d.amountAffected.toFixed(2),
      d.sharedSignalTriggered ? 'true' : 'false',
      d.correlatedCohortSize,
      d.reason,
    ])
  );
}

export function exportRunStatsCsv(run: SimulationRun) {
  downloadCsv(
    `kubera-statistics-${run.name.replace(/\s+/g, '-').toLowerCase()}.csv`,
    ['metric', 'unit', 'mean', 'median', 'std_dev', 'min', 'max', 'ci_95_low', 'ci_95_high', 'n_repetitions'],
    run.stats.map((s) => [
      s.metric,
      s.unit,
      s.mean.toFixed(3),
      s.median.toFixed(3),
      s.stdDev.toFixed(3),
      s.min.toFixed(3),
      s.max.toFixed(3),
      s.ci95Low.toFixed(3),
      s.ci95High.toFixed(3),
      s.n,
    ])
  );
}

export function exportComparisonCsv(runA: SimulationRun, runB: SimulationRun) {
  const metrics: Array<{ label: string; unit: string; fn: (r: SimulationRun['summary']) => number }> = [
    { label: 'Total Liquidity Shortfall', unit: '$M', fn: (s) => s.totalLiquidityShortfall },
    { label: 'Peak Backlog Value', unit: '$M', fn: (s) => s.peakBacklogValue },
    { label: 'Mean Backlog Value', unit: '$M', fn: (s) => s.meanBacklogValue },
    { label: 'Completion Rate', unit: '%', fn: (s) => s.completionRate },
    { label: 'Avg Ack Delay', unit: 'ticks', fn: (s) => s.avgAckDelay },
    { label: 'Retry Count', unit: 'tx', fn: (s) => s.retryCount },
    { label: 'Duplicate Debits', unit: 'tx', fn: (s) => s.duplicateDebitCount },
    { label: 'Peak Liquidity Utilisation', unit: '%', fn: (s) => s.peakLiquidityUtilization },
    { label: 'Avg Decision Correlation', unit: 'index', fn: (s) => s.avgDecisionCorrelation },
  ];

  const rows = metrics.map((m) => {
    const t = welchTTest(
      runA.repetitionSummaries.map(m.fn),
      runB.repetitionSummaries.map(m.fn)
    );
    return [
      m.label,
      m.unit,
      t.meanA.toFixed(3),
      t.meanB.toFixed(3),
      t.diff.toFixed(3),
      t.pctDiff !== null ? `${t.pctDiff.toFixed(2)}%` : 'N/A',
      t.tStat.toFixed(3),
      t.approxPValue.toFixed(4),
      t.significant05 ? 'Yes (p<0.05)' : 'No',
    ];
  });

  downloadCsv(
    `kubera-comparison-${runA.scenarioId}-vs-${runB.scenarioId}.csv`,
    ['metric', 'unit', `${runA.name} (mean)`, `${runB.name} (mean)`, 'delta', 'pct_delta', 't_stat', 'approx_p', 'significant_05'],
    rows
  );
}

/**
 * Draws a crisp vector mini time-series chart directly onto the jsPDF canvas.
 */
function drawPdfLineChart(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  series: Array<{ label: string; values: number[]; color: [number, number, number] }>,
  unit: string
) {
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(218, 224, 235);
  doc.rect(x, y, w, h, 'FD');

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(title, x + 3, y + 5.5);

  const plotX = x + 12;
  const plotY = y + 9;
  const plotW = w - 16;
  const plotH = h - 16;

  const allVals = series.flatMap((s) => s.values);
  const minV = allVals.length ? Math.min(0, ...allVals) : 0;
  const maxV = allVals.length ? Math.max(1, ...allVals) : 1;
  const range = Math.max(1e-6, maxV - minV);

  // Horizontal grid lines
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.15);
  for (let i = 0; i <= 3; i++) {
    const gy = plotY + (plotH * i) / 3;
    doc.line(plotX, gy, plotX + plotW, gy);
    const labelVal = maxV - (range * i) / 3;
    doc.setFontSize(6);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(labelVal >= 100 ? labelVal.toFixed(0) : labelVal.toFixed(1), x + 1.8, gy + 1.2);
  }

  for (const s of series) {
    if (s.values.length < 2) continue;
    doc.setDrawColor(...s.color);
    doc.setLineWidth(0.55);
    for (let i = 1; i < s.values.length; i++) {
      const x0 = plotX + ((i - 1) / (s.values.length - 1)) * plotW;
      const y0 = plotY + plotH - ((s.values[i - 1] - minV) / range) * plotH;
      const x1 = plotX + (i / (s.values.length - 1)) * plotW;
      const y1 = plotY + plotH - ((s.values[i] - minV) / range) * plotH;
      doc.line(x0, y0, x1, y1);
    }
  }

  // Legend
  let lx = plotX;
  doc.setFontSize(6.5);
  for (const s of series) {
    doc.setFillColor(...s.color);
    doc.rect(lx, y + h - 4.2, 2.8, 1.8, 'F');
    doc.setTextColor(51, 65, 85);
    doc.text(`${s.label} (${unit})`, lx + 4, y + h - 2.6);
    lx += 34;
  }
}

export function generateResearchPdfReport(
  run: SimulationRun,
  comparisonRun?: SimulationRun
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();

  // Header band
  doc.setFillColor(10, 14, 24);
  doc.rect(0, 0, pageW, 30, 'F');
  doc.setTextColor(241, 245, 249);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('KUBERA', 14, 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(148, 163, 184);
  doc.text('The Execution Paradox — Systemic Liquidity Risk Research Report', 14, 20);
  doc.setFontSize(8);
  doc.setTextColor(124, 92, 255);
  doc.text(`Generated ${new Date(run.createdAt).toLocaleString()}  |  Seed ${run.seed}`, 14, 25.5);

  // Title & Objective
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(run.name, 14, 41);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  const objText = `Scenario: ${getScenarioLabel(run.scenarioId)}  |  Dataset: ${run.datasetName} (${run.isSyntheticData ? 'Synthetic' : 'Uploaded CSV'})  |  Repetitions: ${run.repetitions}  |  Periods: ${run.config.totalPeriods}`;
  doc.text(objText, 14, 47);

  const wrappedDesc = doc.splitTextToSize(
    `Research Objective: ${run.config.description} This report isolates payment execution from acknowledgement receipt to evaluate liquidity shortfalls, retry-induced duplicate debits, precautionary reservations, and correlated agent responses.`,
    pageW - 28
  );
  doc.text(wrappedDesc, 14, 53);

  // Configuration Table
  autoTable(doc, {
    startY: 65,
    head: [['Parameter Group', 'Parameter', 'Value', 'Parameter Group', 'Parameter', 'Value']],
    body: [
      ['Network', 'Institutions', String(run.config.numInstitutions), 'Ack Model', 'Delay Probability', `${(run.config.ackDelayProbability * 100).toFixed(0)}%`],
      ['Network', 'Connectivity', run.config.connectivity.toFixed(2), 'Ack Model', 'Mean Delay / Dist.', `${run.config.meanAckDelayTicks}t (${run.config.delayDistribution})`],
      ['Network', 'Initial Liquidity', `$${run.config.initialLiquidityTotal}M`, 'Ack Model', 'Exec. Uncertainty', `${(run.config.executionUncertaintyProb * 100).toFixed(0)}%`],
      ['Network', 'Distribution', run.config.liquidityDistribution, 'Ack Model', 'Recovery Mode', run.config.recoveryBehaviour],
      ['Agents', 'Retry Policy', `${run.config.retryPolicy} (${run.config.waitTimeoutTicks}t)`, 'Correlation', 'Shared Info Corr.', run.config.sharedInfoCorrelation.toFixed(2)],
      ['Agents', 'Reservation Policy', `${run.config.reservationPolicy} (${run.config.reservationRatio.toFixed(2)}x)`, 'Correlation', 'Policy Similarity', run.config.policySimilarity.toFixed(2)],
      ['Agents', 'Decision Threshold', run.config.decisionThreshold.toFixed(2), 'Correlation', 'Noise Corr.', run.config.decisionNoiseCorrelation.toFixed(2)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [20, 24, 36], fontSize: 7.2, textColor: 240 },
    styles: { fontSize: 7.2, cellPadding: 1.8 },
    margin: { left: 14, right: 14 },
  });

  const afterConfigY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;

  // Embedded Vector Charts
  drawPdfLineChart(
    doc,
    14,
    afterConfigY,
    88,
    46,
    'Aggregate Liquidity & Reserved Capital',
    [
      { label: 'Available', values: run.timeSeries.map((p) => p.availableLiquidity), color: [16, 185, 129] },
      { label: 'Reserved', values: run.timeSeries.map((p) => p.reservedLiquidity), color: [124, 92, 255] },
    ],
    '$M'
  );

  drawPdfLineChart(
    doc,
    108,
    afterConfigY,
    88,
    46,
    'Payment Backlog & Unconfirmed Value',
    [
      { label: 'Backlog', values: run.timeSeries.map((p) => p.backlogValue), color: [225, 29, 72] },
      { label: 'Unconfirmed', values: run.timeSeries.map((p) => p.unconfirmedLiquidity), color: [245, 158, 11] },
    ],
    '$M'
  );

  // Statistical Summary Table
  autoTable(doc, {
    startY: afterConfigY + 53,
    head: [['Metric', 'Unit', 'Mean', 'Median', 'Std Dev', '95% CI Low', '95% CI High', 'n']],
    body: run.stats.map((s) => [
      s.metric,
      s.unit,
      s.mean.toFixed(2),
      s.median.toFixed(2),
      s.stdDev.toFixed(2),
      s.ci95Low.toFixed(2),
      s.ci95High.toFixed(2),
      String(s.n),
    ]),
    theme: 'striped',
    headStyles: { fillColor: [20, 24, 36], fontSize: 7.4, textColor: 240 },
    styles: { fontSize: 7.3, cellPadding: 2 },
    margin: { left: 14, right: 14 },
  });

  // Page 2: Comparison (if provided) + Observations & Limitations
  doc.addPage();
  doc.setFillColor(10, 14, 24);
  doc.rect(0, 0, pageW, 18, 'F');
  doc.setTextColor(241, 245, 249);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('KUBERA — Statistical Findings, Network Structure & Limitations', 14, 11.5);

  let cursorY = 26;

  if (comparisonRun) {
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(`Paired Scenario Comparison: ${run.name} vs ${comparisonRun.name}`, 14, cursorY);

    const compMetrics: Array<{ label: string; fn: (r: SimulationRun['summary']) => number }> = [
      { label: 'Total Liquidity Shortfall ($M)', fn: (s) => s.totalLiquidityShortfall },
      { label: 'Peak Backlog Value ($M)', fn: (s) => s.peakBacklogValue },
      { label: 'Completion Rate (%)', fn: (s) => s.completionRate },
      { label: 'Avg Ack Delay (ticks)', fn: (s) => s.avgAckDelay },
      { label: 'Retry Count (tx)', fn: (s) => s.retryCount },
      { label: 'Duplicate Debits (tx)', fn: (s) => s.duplicateDebitCount },
      { label: 'Decision Correlation', fn: (s) => s.avgDecisionCorrelation },
    ];

    autoTable(doc, {
      startY: cursorY + 4,
      head: [['Metric', run.name, comparisonRun.name, 'Delta', '% Change', 'Approx p', 'Note']],
      body: compMetrics.map((m) => {
        const res = welchTTest(run.repetitionSummaries.map(m.fn), comparisonRun.repetitionSummaries.map(m.fn));
        return [
          m.label,
          res.meanA.toFixed(2),
          res.meanB.toFixed(2),
          res.diff.toFixed(2),
          res.pctDiff !== null ? `${res.pctDiff.toFixed(1)}%` : 'N/A',
          res.approxPValue.toFixed(4),
          res.significant05 ? 'p < 0.05' : 'n.s.',
        ];
      }),
      theme: 'grid',
      headStyles: { fillColor: [20, 24, 36], fontSize: 7.4 },
      styles: { fontSize: 7.3, cellPadding: 2 },
      margin: { left: 14, right: 14 },
    });
    cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  }

  // Network Topology Summary
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Network Concentration & Key Observations', 14, cursorY);
  cursorY += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);

  const observations = [
    `• Network density measured ${run.networkDensity.toFixed(3)} with initial liquidity HHI concentration of ${run.hhiConcentration.toFixed(4)}.`,
    `• Across the primary trajectory (seed ${run.seed}), ${run.summary.completionRate.toFixed(1)}% of initiated payments reached confirmed acknowledgement.`,
    `• Cumulative liquidity shortfall reached $${run.summary.totalLiquidityShortfall.toFixed(2)}M; peak unsettled backlog reached $${run.summary.peakBacklogValue.toFixed(2)}M (${run.summary.peakBacklogCount} queued payments).`,
    `• Acknowledgement uncertainty resulted in ${run.summary.retryCount} retry submission(s) and ${run.summary.duplicateDebitCount} duplicate debit execution(s) on already-settled rail transfers.`,
    `• Peak precautionary liquidity reservation reached $${run.summary.totalReservedPeak.toFixed(2)}M, temporarily reducing circulating settlement capacity.`,
    `• Mean observed decision correlation index was ${run.summary.avgDecisionCorrelation.toFixed(3)} (descriptive alignment; does not establish causation).`,
  ];

  for (const obs of observations) {
    const lines = doc.splitTextToSize(obs, pageW - 28);
    doc.text(lines, 14, cursorY);
    cursorY += lines.length * 4.6 + 1.5;
  }

  cursorY += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Methodological Notes & Limitations', 14, cursorY);
  cursorY += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(71, 85, 105);
  const limitations = [
    '1. Synthetic vs. Empirical Data: Experimental trajectories generated by KUBERA use discrete-time multi-agent simulation rules calibrated either to built-in synthetic samples or user-mapped CSV summaries. They do not represent live regulatory capital adequacy assessments.',
    '2. Execution vs. Acknowledgement: A delayed or missing acknowledgement is modelled distinctly from payment failure. Sender retry behaviour intentionally reflects operational ambiguity and does not assume real-world idempotency protection is always absent.',
    '3. Correlation vs. Causation: Observed associations between shared-information signals, retries, and liquidity shortfalls are correlational within the parameterized model. Formal causal claims require controlled ablation across matched random seeds.',
    '4. Statistical Precision: Confidence intervals and Welch two-sample t-tests assume independent replications and approximate normality. When n < 10 repetitions, interpret p-values strictly as exploratory indicators.',
  ];

  for (const lim of limitations) {
    const lines = doc.splitTextToSize(lim, pageW - 28);
    doc.text(lines, 14, cursorY);
    cursorY += lines.length * 4.3 + 2;
  }

  doc.save(`kubera-report-${run.scenarioId}-${run.seed}.pdf`);
}

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'export';
}

export function downloadJson(filename: string, payload: unknown) {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.json') ? filename : `${filename}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function readJsonFile<T = unknown>(file: File): Promise<T> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? '')) as T;
        resolve(parsed);
      } catch {
        reject(new Error(`"${file.name}" is not valid JSON.`));
      }
    };
    reader.onerror = () => reject(new Error(`Failed to read "${file.name}".`));
    reader.readAsText(file);
  });
}

// --- Dataset Exports ---
export function exportDatasetCsv(dataset: DatasetRecord) {
  const headers = dataset.columns;
  const rows = dataset.rows.map((r) => headers.map((h) => r[h] ?? ''));
  downloadCsv(`kubera-dataset-${slugify(dataset.name)}.csv`, headers, rows);
}

export function exportDatasetJson(dataset: DatasetRecord) {
  downloadJson(`kubera-dataset-${slugify(dataset.name)}.json`, {
    schema: 'kubera-dataset-v1',
    exportedAt: new Date().toISOString(),
    dataset,
  });
}

export function exportAllDatasetsJson(datasets: DatasetRecord[]) {
  downloadJson(`kubera-datasets-library-${new Date().toISOString().slice(0, 10)}.json`, {
    schema: 'kubera-datasets-bundle-v1',
    exportedAt: new Date().toISOString(),
    count: datasets.length,
    datasets,
  });
}

// --- Experiment Configuration Exports ---
export function exportConfigJson(config: ExperimentConfig) {
  downloadJson(`kubera-config-${slugify(config.name)}.json`, {
    schema: 'kubera-config-v1',
    exportedAt: new Date().toISOString(),
    config,
  });
}

export function exportAllConfigsJson(configs: ExperimentConfig[]) {
  downloadJson(`kubera-configs-bundle-${new Date().toISOString().slice(0, 10)}.json`, {
    schema: 'kubera-configs-bundle-v1',
    exportedAt: new Date().toISOString(),
    count: configs.length,
    configs,
  });
}

// --- Simulation Run & History Exports ---
export function exportRunJson(run: SimulationRun) {
  downloadJson(`kubera-run-${slugify(run.name)}-s${run.seed}.json`, {
    schema: 'kubera-run-v1',
    exportedAt: new Date().toISOString(),
    run,
  });
}

export function exportAllRunsJson(runs: SimulationRun[]) {
  downloadJson(`kubera-research-history-${new Date().toISOString().slice(0, 10)}.json`, {
    schema: 'kubera-runs-bundle-v1',
    exportedAt: new Date().toISOString(),
    count: runs.length,
    runs,
  });
}

export function exportComparisonJson(runA: SimulationRun, runB: SimulationRun) {
  const metrics: Array<{ key: keyof SimulationRun['summary']; label: string; unit: string }> = [
    { key: 'totalLiquidityShortfall', label: 'Total Liquidity Shortfall', unit: '$M' },
    { key: 'peakBacklogValue', label: 'Peak Backlog Value', unit: '$M' },
    { key: 'meanBacklogValue', label: 'Mean Backlog Value', unit: '$M' },
    { key: 'completionRate', label: 'Completion Rate', unit: '%' },
    { key: 'avgAckDelay', label: 'Avg Ack Delay', unit: 'ticks' },
    { key: 'retryCount', label: 'Retry Count', unit: 'tx' },
    { key: 'duplicateDebitCount', label: 'Duplicate Debits', unit: 'tx' },
    { key: 'peakLiquidityUtilization', label: 'Peak Liquidity Utilisation', unit: '%' },
    { key: 'avgDecisionCorrelation', label: 'Avg Decision Correlation', unit: 'index' },
  ];
  const comparisons = metrics.map((m) => ({
    metric: m.label,
    unit: m.unit,
    ...welchTTest(
      runA.repetitionSummaries.map((r) => Number(r[m.key])),
      runB.repetitionSummaries.map((r) => Number(r[m.key]))
    ),
  }));
  downloadJson(`kubera-comparison-${runA.scenarioId}-vs-${runB.scenarioId}.json`, {
    schema: 'kubera-comparison-v1',
    exportedAt: new Date().toISOString(),
    runA: { id: runA.id, name: runA.name, scenarioId: runA.scenarioId, seed: runA.seed, repetitions: runA.repetitions, summary: runA.summary },
    runB: { id: runB.id, name: runB.name, scenarioId: runB.scenarioId, seed: runB.seed, repetitions: runB.repetitions, summary: runB.summary },
    comparisons,
  });
}

// --- Live State Export ---
export function exportLiveStateJson(
  state: SimulationState,
  fullLogs: { payments: Payment[]; events: SimulationEvent[]; decisions: AgentDecision[] }
) {
  downloadJson(`kubera-live-${state.config.scenarioId}-t${state.tick}-s${state.seed}.json`, {
    schema: 'kubera-live-state-v1',
    exportedAt: new Date().toISOString(),
    tick: state.tick,
    seed: state.seed,
    config: state.config,
    institutions: state.institutions,
    edges: state.edges,
    timeSeries: state.timeSeries,
    payments: fullLogs.payments,
    events: fullLogs.events,
    decisions: fullLogs.decisions,
  });
}

// --- Complete Workspace Backup ---
export interface WorkspaceBackup {
  schema: 'kubera-workspace-v1';
  exportedAt: string;
  datasets: DatasetRecord[];
  savedConfigs: ExperimentConfig[];
  runs: SimulationRun[];
  activeConfig?: ExperimentConfig;
}

export function exportWorkspaceBackup(payload: {
  datasets: DatasetRecord[];
  savedConfigs: ExperimentConfig[];
  runs: SimulationRun[];
  activeConfig: ExperimentConfig;
}) {
  const backup: WorkspaceBackup = {
    schema: 'kubera-workspace-v1',
    exportedAt: new Date().toISOString(),
    datasets: payload.datasets,
    savedConfigs: payload.savedConfigs,
    runs: payload.runs,
    activeConfig: payload.activeConfig,
  };
  downloadJson(`kubera-workspace-backup-${new Date().toISOString().slice(0, 10)}.json`, backup);
}

// --- Lightweight Validators for Imported JSON ---
export function extractDatasetsFromJson(raw: unknown): DatasetRecord[] {
  const obj = raw as Record<string, unknown>;
  const candidates: unknown[] = [];
  if (Array.isArray(raw)) candidates.push(...raw);
  else if (obj && Array.isArray(obj.datasets)) candidates.push(...obj.datasets);
  else if (obj && obj.dataset && typeof obj.dataset === 'object') candidates.push(obj.dataset);
  else if (obj && Array.isArray(obj.rows) && Array.isArray(obj.columns)) candidates.push(obj);

  const valid = candidates.filter((d): d is DatasetRecord => {
    const item = d as Partial<DatasetRecord>;
    return (
      typeof item === 'object' &&
      item !== null &&
      typeof item.name === 'string' &&
      Array.isArray(item.columns) &&
      Array.isArray(item.rows)
    );
  });

  if (valid.length === 0) {
    throw new Error('No valid KUBERA dataset records found in JSON file.');
  }

  return valid.map((d) => ({
    ...d,
    id: `ds-imp-${Date.now().toString(36)}-${Math.floor(Math.random() * 9999)}`,
    recordCount: d.recordCount ?? d.rows.length,
    columnCount: d.columnCount ?? d.columns.length,
    fileSizeBytes: d.fileSizeBytes ?? new Blob([JSON.stringify(d.rows)]).size,
    uploadedAt: d.uploadedAt ?? new Date().toISOString(),
    sourceType: d.sourceType ?? 'uploaded_csv',
    status: d.mapping ? (d.status ?? 'validated') : 'needs_mapping',
    missingValueCount: d.missingValueCount ?? 0,
    invalidTimestampCount: d.invalidTimestampCount ?? 0,
    issues: Array.isArray(d.issues) ? d.issues : [],
  }));
}

export function extractConfigsFromJson(raw: unknown): ExperimentConfig[] {
  const obj = raw as Record<string, unknown>;
  const candidates: unknown[] = [];
  if (Array.isArray(raw)) candidates.push(...raw);
  else if (obj && Array.isArray(obj.configs)) candidates.push(...obj.configs);
  else if (obj && obj.config && typeof obj.config === 'object') candidates.push(obj.config);
  else if (obj && Array.isArray(obj.savedConfigs)) candidates.push(...obj.savedConfigs);
  else if (obj && typeof obj.numInstitutions === 'number' && typeof obj.ackDelayProbability === 'number') {
    candidates.push(obj);
  }

  const valid = candidates.filter((c): c is ExperimentConfig => {
    const item = c as Partial<ExperimentConfig>;
    return (
      typeof item === 'object' &&
      item !== null &&
      typeof item.name === 'string' &&
      typeof item.numInstitutions === 'number' &&
      typeof item.ackDelayProbability === 'number'
    );
  });

  if (valid.length === 0) {
    throw new Error('No valid KUBERA experiment configuration found in JSON file.');
  }

  return valid.map((c) => ({
    ...c,
    id: `cfg-imp-${Date.now().toString(36)}-${Math.floor(Math.random() * 9999)}`,
    createdAt: c.createdAt ?? new Date().toISOString(),
  }));
}

export function extractRunsFromJson(raw: unknown): SimulationRun[] {
  const obj = raw as Record<string, unknown>;
  const candidates: unknown[] = [];
  if (Array.isArray(raw)) candidates.push(...raw);
  else if (obj && Array.isArray(obj.runs)) candidates.push(...obj.runs);
  else if (obj && obj.run && typeof obj.run === 'object') candidates.push(obj.run);
  else if (obj && obj.summary && Array.isArray(obj.timeSeries) && obj.config) candidates.push(obj);

  const valid = candidates.filter((r): r is SimulationRun => {
    const item = r as Partial<SimulationRun>;
    return (
      typeof item === 'object' &&
      item !== null &&
      typeof item.name === 'string' &&
      typeof item.summary === 'object' &&
      Array.isArray(item.timeSeries) &&
      typeof item.config === 'object'
    );
  });

  if (valid.length === 0) {
    throw new Error('No valid KUBERA simulation runs found in JSON file.');
  }

  return valid.map((r) => ({
    ...r,
    id: `run-imp-${Date.now().toString(36)}-${Math.floor(Math.random() * 9999)}`,
    createdAt: r.createdAt ?? new Date().toISOString(),
  }));
}

