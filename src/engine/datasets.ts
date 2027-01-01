/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import Papa from 'papaparse';
import { SeededPRNG } from './prng';
import { ColumnMapping, DatasetRecord, DatasetValidationIssue } from './types';

function generateSyntheticRows(
  seed: number,
  rowCount: number,
  bankCodes: string[],
  delayRate: number,
  meanAmount: number,
  meanDelay: number
): Record<string, string | number>[] {
  const rng = new SeededPRNG(seed);
  const rows: Record<string, string | number>[] = [];
  const startMs = Date.UTC(2026, 0, 12, 9, 0, 0);

  for (let i = 0; i < rowCount; i++) {
    const sender = bankCodes[rng.int(0, bankCodes.length - 1)];
    let receiver = bankCodes[rng.int(0, bankCodes.length - 1)];
    if (receiver === sender) receiver = bankCodes[(bankCodes.indexOf(sender) + 1) % bankCodes.length];
    const amount = Number(Math.max(1.5, rng.lognormal(meanAmount, 0.55)).toFixed(2));
    const delayed = rng.next() < delayRate;
    const ackDelay = delayed ? Math.max(1, Math.round(rng.lognormal(meanDelay, 0.6))) : 0;
    const ackStatus = delayed
      ? rng.next() < 0.35
        ? 'UNCERTAIN'
        : 'DELAYED'
      : 'CONFIRMED';
    const ts = new Date(startMs + i * 240_000).toISOString();

    rows.push({
      tx_id: `SYN-${String(i + 1).padStart(5, '0')}`,
      timestamp: ts,
      sender_bank: sender,
      receiver_bank: receiver,
      amount_usd_m: amount,
      ack_status: ackStatus,
      ack_delay_ticks: ackDelay,
      sender_liquidity_m: Number((amount * rng.range(1.6, 8.5)).toFixed(2)),
    });
  }
  return rows;
}

export function getBuiltInDatasets(): DatasetRecord[] {
  const rtgsBanks = ['MRDN', 'VGRD', 'NSTR', 'HLXN', 'STRT', 'ALTC', 'PRSM', 'KRNV', 'BRDG', 'CLRS', 'ORBT', 'VECT', 'FNDN', 'AXON', 'SLTN', 'MTRX'];
  const stressBanks = ['MRDN', 'VGRD', 'NSTR', 'HLXN', 'STRT', 'ALTC', 'PRSM', 'KRNV', 'BRDG', 'CLRS', 'ORBT', 'VECT'];

  const rtgsRows = generateSyntheticRows(11021, 180, rtgsBanks, 0.14, 18.5, 3);
  const stressRows = generateSyntheticRows(22847, 160, stressBanks, 0.52, 26.0, 8);
  const railRows = generateSyntheticRows(33915, 140, rtgsBanks.slice(0, 10), 0.31, 14.0, 5);

  const buildBuiltIn = (
    id: string,
    name: string,
    description: string,
    rows: Record<string, string | number>[],
    uploadedAt: string
  ): DatasetRecord => {
    const columns = Object.keys(rows[0] ?? {});
    const mapping: ColumnMapping = {
      timestamp: 'timestamp',
      sender: 'sender_bank',
      receiver: 'receiver_bank',
      amount: 'amount_usd_m',
      ackStatus: 'ack_status',
      ackDelay: 'ack_delay_ticks',
      liquidity: 'sender_liquidity_m',
    };
    const size = new Blob([JSON.stringify(rows)]).size;
    return {
      id,
      name,
      sourceType: 'built_in_synthetic',
      description,
      uploadedAt,
      fileSizeBytes: size,
      recordCount: rows.length,
      columnCount: columns.length,
      columns,
      rows,
      mapping,
      status: 'validated',
      missingValueCount: 0,
      invalidTimestampCount: 0,
      issues: [],
      derivedStats: computeDerivedDatasetStats(rows, mapping),
    };
  };

  return [
    buildBuiltIn(
      'ds-synthetic-rtgs-16',
      'Synthetic RTGS 16-Bank Baseline',
      'Built-in synthetic interbank settlement sample representing 16 institutions under low acknowledgement latency.',
      rtgsRows,
      '2026-01-12T09:00:00Z'
    ),
    buildBuiltIn(
      'ds-synthetic-stress-12',
      'Synthetic High-Latency Clearing Burst',
      'Built-in synthetic stress sample with elevated message delays (52%) and uncertain post-execution confirmations.',
      stressRows,
      '2026-01-18T14:30:00Z'
    ),
    buildBuiltIn(
      'ds-synthetic-crossborder-10',
      'Synthetic Cross-Border Liquidity Corridor',
      'Built-in synthetic multi-hub corridor sample modelling asymmetric settlement timing across 10 core counterparties.',
      railRows,
      '2026-01-24T11:15:00Z'
    ),
  ];
}

export function computeDerivedDatasetStats(
  rows: Record<string, string | number>[],
  mapping: ColumnMapping
) {
  const institutions = new Set<string>();
  let totalVolume = 0;
  let validCount = 0;
  let delayedCount = 0;
  let delaySum = 0;
  let delaySamples = 0;

  for (const row of rows) {
    const s = String(row[mapping.sender] ?? '').trim();
    const r = String(row[mapping.receiver] ?? '').trim();
    if (s) institutions.add(s);
    if (r) institutions.add(r);

    const amt = Number(row[mapping.amount]);
    if (!Number.isNaN(amt) && amt >= 0) {
      totalVolume += amt;
      validCount++;
    }

    if (mapping.ackStatus) {
      const status = String(row[mapping.ackStatus] ?? '').toUpperCase();
      if (status.includes('DELAY') || status.includes('UNCERT') || status.includes('PEND')) {
        delayedCount++;
      }
    }

    if (mapping.ackDelay) {
      const d = Number(row[mapping.ackDelay]);
      if (!Number.isNaN(d) && d >= 0) {
        delaySum += d;
        delaySamples++;
        if (!mapping.ackStatus && d > 0) delayedCount++;
      }
    }
  }

  return {
    uniqueInstitutions: institutions.size,
    totalVolume: Number(totalVolume.toFixed(2)),
    avgTransactionSize: validCount > 0 ? Number((totalVolume / validCount).toFixed(2)) : 0,
    observedDelayRate: rows.length > 0 ? Number((delayedCount / rows.length).toFixed(3)) : 0,
    meanObservedDelay: delaySamples > 0 ? Number((delaySum / delaySamples).toFixed(2)) : 0,
  };
}

export function validateDatasetWithMapping(
  rows: Record<string, string | number>[],
  mapping: ColumnMapping
): {
  status: DatasetRecord['status'];
  missingValueCount: number;
  invalidTimestampCount: number;
  issues: DatasetValidationIssue[];
  derivedStats: DatasetRecord['derivedStats'];
} {
  const issues: DatasetValidationIssue[] = [];
  let missingValueCount = 0;
  let invalidTimestampCount = 0;

  const requiredCols: Array<{ key: keyof ColumnMapping; label: string }> = [
    { key: 'timestamp', label: 'Timestamp' },
    { key: 'sender', label: 'Sender' },
    { key: 'receiver', label: 'Receiver' },
    { key: 'amount', label: 'Amount' },
  ];

  rows.forEach((row, idx) => {
    for (const req of requiredCols) {
      const colName = mapping[req.key];
      if (!colName) continue;
      const val = row[colName];
      if (val === undefined || val === null || String(val).trim() === '') {
        missingValueCount++;
        if (issues.length < 25) {
          issues.push({
            row: idx + 1,
            column: colName,
            severity: 'warning',
            message: `Missing ${req.label.toLowerCase()} value`,
          });
        }
      }
    }

    const tsRaw = row[mapping.timestamp];
    if (tsRaw !== undefined && String(tsRaw).trim() !== '') {
      const parsed = Date.parse(String(tsRaw));
      if (Number.isNaN(parsed)) {
        invalidTimestampCount++;
        if (issues.length < 25) {
          issues.push({
            row: idx + 1,
            column: mapping.timestamp,
            severity: 'error',
            message: `Unparseable timestamp "${String(tsRaw)}"`,
          });
        }
      }
    }

    const amtRaw = row[mapping.amount];
    if (amtRaw !== undefined && String(amtRaw).trim() !== '') {
      const num = Number(amtRaw);
      if (Number.isNaN(num) || num < 0) {
        if (issues.length < 25) {
          issues.push({
            row: idx + 1,
            column: mapping.amount,
            severity: 'error',
            message: `Invalid non-negative numeric amount "${String(amtRaw)}"`,
          });
        }
      }
    }
  });

  const hasErrors = issues.some((i) => i.severity === 'error');
  const status: DatasetRecord['status'] =
    hasErrors || missingValueCount > 0 || invalidTimestampCount > 0
      ? 'issues_found'
      : 'validated';

  return {
    status,
    missingValueCount,
    invalidTimestampCount,
    issues,
    derivedStats: computeDerivedDatasetStats(rows, mapping),
  };
}

export function guessColumnMapping(columns: string[]): Partial<ColumnMapping> {
  const lower = columns.map((c) => ({ raw: c, norm: c.toLowerCase() }));
  const find = (patterns: string[]) =>
    lower.find((c) => patterns.some((p) => c.norm.includes(p)))?.raw;

  return {
    timestamp: find(['time', 'date', 'ts', 'period']),
    sender: find(['sender', 'from', 'origin', 'source', 'payer']),
    receiver: find(['receiver', 'to', 'dest', 'target', 'payee']),
    amount: find(['amount', 'value', 'amt', 'size', 'volume', 'notional']),
    ackStatus: find(['ack_status', 'status', 'state', 'confirm']),
    ackDelay: find(['delay', 'latency', 'lag']),
    liquidity: find(['liquidity', 'balance', 'reserve']),
  };
}

export function parseCsvFile(file: File): Promise<DatasetRecord> {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, string | number>>(file, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: true,
      complete: (results) => {
        if (!results.data || results.data.length === 0) {
          reject(new Error('CSV file contains no readable data rows.'));
          return;
        }
        const columns =
          results.meta.fields?.filter(Boolean) ?? Object.keys(results.data[0] ?? {});
        if (columns.length < 2) {
          reject(new Error('CSV file must include at least 2 named columns.'));
          return;
        }

        const rows = results.data.slice(0, 2000);
        const guessed = guessColumnMapping(columns);
        const allRequiredGuessed =
          Boolean(guessed.timestamp) &&
          Boolean(guessed.sender) &&
          Boolean(guessed.receiver) &&
          Boolean(guessed.amount);

        const baseRecord: DatasetRecord = {
          id: `ds-csv-${Date.now().toString(36)}-${Math.floor(Math.random() * 999)}`,
          name: file.name.replace(/\.csv$/i, ''),
          sourceType: 'uploaded_csv',
          description: `Uploaded CSV file (${file.name}) — requires explicit schema mapping confirmation before experiment use.`,
          uploadedAt: new Date().toISOString(),
          fileSizeBytes: file.size,
          recordCount: results.data.length,
          columnCount: columns.length,
          columns,
          rows,
          mapping: allRequiredGuessed ? (guessed as ColumnMapping) : null,
          status: 'needs_mapping', // Always require user review on uploaded CSV
          missingValueCount: 0,
          invalidTimestampCount: 0,
          issues: [],
        };

        resolve(baseRecord);
      },
      error: (err) => {
        reject(new Error(`CSV parse error: ${err.message}`));
      },
    });
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
