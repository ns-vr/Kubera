/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import {
  Upload,
  Download,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Trash2,
  Edit3,
  Check,
  Database,
  ArrowRight,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ui';
import {
  formatBytes,
  parseCsvFile,
  validateDatasetWithMapping,
} from '../engine/datasets';
import {
  exportAllDatasetsJson,
  exportDatasetCsv,
  exportDatasetJson,
  extractDatasetsFromJson,
  readJsonFile,
} from '../engine/exporters';
import { ColumnMapping, DatasetRecord } from '../engine/types';

interface DatasetManagerPageProps {
  datasets: DatasetRecord[];
  activeDatasetId: string;
  onAddDataset: (ds: DatasetRecord) => void;
  onUpdateDataset: (ds: DatasetRecord) => void;
  onDeleteDataset: (id: string) => void;
  onDuplicateDataset: (id: string) => void;
  onSelectForExperiment: (id: string) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', msg: string) => void;
}

export function DatasetManagerPage({
  datasets,
  activeDatasetId,
  onAddDataset,
  onUpdateDataset,
  onDeleteDataset,
  onDuplicateDataset,
  onSelectForExperiment,
  onNotify,
}: DatasetManagerPageProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedId, setSelectedId] = useState<string>(activeDatasetId || datasets[0]?.id || '');
  const [compareId, setCompareId] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<DatasetRecord | null>(null);

  const [draftMapping, setDraftMapping] = useState<Partial<ColumnMapping>>({});

  const selected = datasets.find((d) => d.id === selectedId) ?? datasets[0] ?? null;
  const compareDs = datasets.find((d) => d.id === compareId) ?? null;

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    for (const file of Array.from(fileList)) {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.json')) {
        try {
          const raw = await readJsonFile(file);
          const imported = extractDatasetsFromJson(raw);
          imported.forEach((ds) => onAddDataset(ds));
          setSelectedId(imported[0].id);
          setDraftMapping(imported[0].mapping ?? {});
          onNotify('success', `Imported ${imported.length} dataset(s) from "${file.name}".`);
        } catch (err) {
          onNotify('error', err instanceof Error ? err.message : 'Failed to import JSON dataset.');
        }
        continue;
      }
      if (!lower.endsWith('.csv')) {
        onNotify('error', `Rejected "${file.name}": only .csv and .json files are supported.`);
        continue;
      }
      try {
        const parsed = await parseCsvFile(file);
        onAddDataset(parsed);
        setSelectedId(parsed.id);
        setDraftMapping(parsed.mapping ?? {});
        onNotify('info', `Parsed "${parsed.name}" (${parsed.recordCount} rows). Review and confirm column mapping.`);
      } catch (err) {
        onNotify('error', err instanceof Error ? err.message : 'Failed to parse CSV file.');
      }
    }
  };

  const openDataset = (ds: DatasetRecord) => {
    setSelectedId(ds.id);
    setDraftMapping(ds.mapping ?? {});
  };

  const handleApplyMapping = () => {
    if (!selected) return;
    if (!draftMapping.timestamp || !draftMapping.sender || !draftMapping.receiver || !draftMapping.amount) {
      onNotify('warning', 'Map all four required columns: Timestamp, Sender, Receiver, and Amount.');
      return;
    }
    const mapping = draftMapping as ColumnMapping;
    const result = validateDatasetWithMapping(selected.rows, mapping);
    const updated: DatasetRecord = {
      ...selected,
      mapping,
      status: result.status,
      missingValueCount: result.missingValueCount,
      invalidTimestampCount: result.invalidTimestampCount,
      issues: result.issues,
      derivedStats: result.derivedStats,
    };
    onUpdateDataset(updated);
    onNotify(
      result.status === 'validated' ? 'success' : 'warning',
      result.status === 'validated'
        ? `Validated "${selected.name}" with zero schema issues.`
        : `Mapped "${selected.name}" — found ${result.missingValueCount} missing values and ${result.invalidTimestampCount} invalid timestamps.`
    );
  };

  const handleRenameSave = (ds: DatasetRecord) => {
    const trimmed = renameText.trim();
    if (!trimmed) return;
    onUpdateDataset({ ...ds, name: trimmed });
    setRenamingId(null);
    onNotify('success', `Renamed dataset to "${trimmed}".`);
  };

  return (
    <div className="space-y-4 pb-10">
      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`panel-surface rounded-md p-6 border-dashed transition-colors ${
          isDragging ? 'border-[#22D3EE] bg-[#22D3EE]/5' : 'border-[#2B344D]'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Upload className="w-5 h-5 text-[#7C5CFF] shrink-0 mt-0.5" />
            <div>
              <h1 className="text-sm font-semibold text-[#F1F5F9]">Dataset Manager &amp; Schema Validation</h1>
              <p className="text-xs text-[#8B96AE] mt-1 max-w-xl">
                Drag and drop one or more CSV transaction datasets here. Uploaded files are never silently assumed valid—explicit column mapping, missing-value scanning, and timestamp checks are required.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.json"
              multiple
              onChange={(e) => {
                handleFiles(e.target.files);
                e.target.value = '';
              }}
              className="hidden"
            />
            <input
              ref={jsonInputRef}
              type="file"
              accept=".json"
              onChange={(e) => {
                handleFiles(e.target.files);
                e.target.value = '';
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#7C5CFF] hover:bg-[#6B48FF] rounded whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" /> Import CSV
            </button>
            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#CBD5E1] bg-[#141824] border border-[#2B344D] hover:border-[#22D3EE]/60 rounded whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 text-[#22D3EE]" /> Import JSON
            </button>
            <button
              type="button"
              onClick={() => {
                exportAllDatasetsJson(datasets);
                onNotify('success', `Exported ${datasets.length} dataset(s) as JSON library.`);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#CBD5E1] bg-[#141824] border border-[#2B344D] hover:border-[#10B981]/60 rounded whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#10B981]" /> Export Library
            </button>
          </div>
        </div>
      </div>

      {/* Main Split: Dataset List | Inspector, Mapping & Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left List */}
        <div className="xl:col-span-4 panel-surface rounded-md p-3 space-y-2">
          <div className="flex items-center justify-between px-1 pb-1 border-b border-[#1E2538]">
            <span className="text-xs font-semibold text-[#F1F5F9]">Datasets ({datasets.length})</span>
            <span className="text-[10px] font-mono text-[#5C6780]">Persisted locally</span>
          </div>

          <div className="space-y-1.5 max-h-[560px] overflow-y-auto">
            {datasets.map((ds) => {
              const isSelected = selected?.id === ds.id;
              const isActive = ds.id === activeDatasetId;
              const statusColor =
                ds.status === 'validated'
                  ? 'text-[#10B981]'
                  : ds.status === 'needs_mapping'
                  ? 'text-[#F59E0B]'
                  : 'text-[#F43F5E]';
              return (
                <div
                  key={ds.id}
                  onClick={() => openDataset(ds)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && openDataset(ds)}
                  className={`p-3 rounded border cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#1A2030] border-[#7C5CFF]'
                      : 'bg-[#0C1019] border-[#1E2538] hover:border-[#2B344D]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    {renamingId === ds.id ? (
                      <div className="flex items-center gap-1 flex-1" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          value={renameText}
                          onChange={(e) => setRenameText(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleRenameSave(ds)}
                          className="flex-1 px-2 py-0.5 text-xs bg-[#07090E] border border-[#22D3EE] rounded text-[#F1F5F9]"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleRenameSave(ds)}
                          className="p-1 text-[#10B981]"
                          aria-label="Confirm rename"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="text-xs font-medium text-[#F1F5F9] truncate">{ds.name}</div>
                    )}
                    {isActive && (
                      <span className="text-[10px] font-mono text-[#22D3EE] shrink-0">Active</span>
                    )}
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-mono text-[#8B96AE]">
                    <span>{ds.recordCount} rows</span>
                    <span>·</span>
                    <span>{ds.columnCount} cols</span>
                    <span>·</span>
                    <span>{formatBytes(ds.fileSizeBytes)}</span>
                  </div>

                  <div className="mt-1.5 flex items-center justify-between text-[10px]">
                    <span className={statusColor}>
                      {ds.status === 'validated'
                        ? 'Validated'
                        : ds.status === 'needs_mapping'
                        ? 'Mapping required'
                        : 'Issues detected'}
                      {' · '}
                      {ds.sourceType === 'built_in_synthetic' ? 'Synthetic' : 'Uploaded CSV'}
                    </span>

                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingId(ds.id);
                          setRenameText(ds.name);
                        }}
                        className="p-1 text-[#5C6780] hover:text-[#CBD5E1]"
                        aria-label="Rename dataset"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          exportDatasetCsv(ds);
                          onNotify('success', `Exported "${ds.name}" as CSV.`);
                        }}
                        className="p-1 text-[#5C6780] hover:text-[#22D3EE]"
                        aria-label="Export dataset CSV"
                        title="Export CSV"
                      >
                        <Download className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicateDataset(ds.id)}
                        className="p-1 text-[#5C6780] hover:text-[#CBD5E1]"
                        aria-label="Duplicate dataset"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      {datasets.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(ds)}
                          className="p-1 text-[#5C6780] hover:text-[#F43F5E]"
                          aria-label="Delete dataset"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Details */}
        {selected && (
          <div className="xl:col-span-8 space-y-4">
            <div className="panel-surface rounded-md p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#1E2538] pb-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-mono text-[#8B96AE]">
                    <Database className="w-3.5 h-3.5 text-[#22D3EE]" />
                    <span>{selected.sourceType === 'built_in_synthetic' ? 'Built-in Synthetic Sample' : 'Uploaded CSV Dataset'}</span>
                    <span>·</span>
                    <span>{new Date(selected.uploadedAt).toLocaleDateString()}</span>
                  </div>
                  <h2 className="text-base font-semibold text-[#F1F5F9] mt-0.5">{selected.name}</h2>
                  <p className="text-xs text-[#8B96AE] mt-1">{selected.description}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      exportDatasetCsv(selected);
                      onNotify('success', `Exported "${selected.name}" as CSV.`);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#CBD5E1] bg-[#141824] border border-[#25304A] hover:border-[#22D3EE]/50 rounded whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 text-[#22D3EE]" /> Export CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportDatasetJson(selected);
                      onNotify('success', `Exported "${selected.name}" as JSON.`);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#CBD5E1] bg-[#141824] border border-[#25304A] hover:border-[#10B981]/50 rounded whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 text-[#10B981]" /> Export JSON
                  </button>
                  <button
                    type="button"
                    disabled={selected.status === 'needs_mapping'}
                    onClick={() => onSelectForExperiment(selected.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#7C5CFF] hover:bg-[#6B48FF] disabled:opacity-45 rounded whitespace-nowrap shrink-0"
                  >
                    Use in Experiment <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Schema Column Mapping */}
              <div className="mt-4">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-semibold text-[#F1F5F9]">Schema Column Mapping</h3>
                  <button
                    type="button"
                    onClick={handleApplyMapping}
                    className="px-3 py-1 text-[11px] font-medium text-[#22D3EE] bg-[#22D3EE]/10 border border-[#22D3EE]/40 hover:bg-[#22D3EE]/20 rounded"
                  >
                    Validate &amp; Apply Mapping
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  {([
                    { key: 'timestamp', label: 'Timestamp *' },
                    { key: 'sender', label: 'Sender Bank *' },
                    { key: 'receiver', label: 'Receiver Bank *' },
                    { key: 'amount', label: 'Amount *' },
                    { key: 'ackStatus', label: 'Ack Status (opt)' },
                    { key: 'ackDelay', label: 'Ack Delay (opt)' },
                    { key: 'liquidity', label: 'Liquidity (opt)' },
                  ] as const).map((field) => (
                    <div key={field.key}>
                      <label className="block text-[10px] text-[#8B96AE] mb-1">{field.label}</label>
                      <select
                        value={(draftMapping[field.key] ?? selected.mapping?.[field.key] ?? '')}
                        onChange={(e) =>
                          setDraftMapping((prev) => ({
                            ...selected.mapping,
                            ...prev,
                            [field.key]: e.target.value || undefined,
                          }))
                        }
                        className="w-full px-2.5 py-1.5 text-[11px] font-mono bg-[#0B0E16] border border-[#25304A] rounded text-[#F1F5F9]"
                      >
                        <option value="">— Unmapped —</option>
                        {selected.columns.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {/* Validation Status */}
              <div className="mt-4 pt-3 border-t border-[#1E2538] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
                <span className="inline-flex items-center gap-1.5">
                  {selected.status === 'validated' ? (
                    <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-[#F59E0B]" />
                  )}
                  <span className="text-[#CBD5E1]">
                    Missing values: <strong className="font-mono tabular-nums">{selected.missingValueCount}</strong>
                  </span>
                </span>
                <span className="text-[#CBD5E1]">
                  Invalid timestamps: <strong className="font-mono tabular-nums">{selected.invalidTimestampCount}</strong>
                </span>
                {selected.derivedStats && (
                  <>
                    <span className="text-[#8B96AE]">
                      Institutions: <strong className="font-mono text-[#F1F5F9] tabular-nums">{selected.derivedStats.uniqueInstitutions}</strong>
                    </span>
                    <span className="text-[#8B96AE]">
                      Delay rate: <strong className="font-mono text-[#F59E0B] tabular-nums">{(selected.derivedStats.observedDelayRate * 100).toFixed(1)}%</strong>
                    </span>
                  </>
                )}
              </div>

              {selected.issues.length > 0 && (
                <div className="mt-3 p-2.5 bg-[#0B0E16] border border-[#F59E0B]/30 rounded max-h-28 overflow-y-auto text-[11px] font-mono space-y-1">
                  {selected.issues.map((iss, idx) => (
                    <div key={idx} className={iss.severity === 'error' ? 'text-[#F43F5E]' : 'text-[#F59E0B]'}>
                      Row {iss.row} [{iss.column}]: {iss.message}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Dataset Comparison Strip */}
            <div className="panel-surface rounded-md p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="text-xs font-semibold text-[#F1F5F9]">Quick Dataset Comparison</h3>
                <select
                  value={compareId}
                  onChange={(e) => setCompareId(e.target.value)}
                  className="px-2.5 py-1 text-[11px] bg-[#0B0E16] border border-[#25304A] rounded text-[#CBD5E1]"
                >
                  <option value="">Select dataset to compare…</option>
                  {datasets
                    .filter((d) => d.id !== selected.id)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                </select>
              </div>
              {compareDs && compareDs.derivedStats && selected.derivedStats ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
                  <CompareCell label="Records" a={String(selected.recordCount)} b={String(compareDs.recordCount)} />
                  <CompareCell label="Unique Banks" a={String(selected.derivedStats.uniqueInstitutions)} b={String(compareDs.derivedStats.uniqueInstitutions)} />
                  <CompareCell label="Avg Size ($M)" a={selected.derivedStats.avgTransactionSize.toFixed(1)} b={compareDs.derivedStats.avgTransactionSize.toFixed(1)} />
                  <CompareCell label="Delay Rate" a={`${(selected.derivedStats.observedDelayRate * 100).toFixed(1)}%`} b={`${(compareDs.derivedStats.observedDelayRate * 100).toFixed(1)}%`} />
                </div>
              ) : (
                <div className="text-xs text-[#5C6780]">
                  Choose a second validated dataset above to compare row count, institution breadth, average transaction size, and observed delay rate.
                </div>
              )}
            </div>

            {/* Data Preview Table */}
            <div className="panel-surface rounded-md p-4 overflow-x-auto">
              <h3 className="text-xs font-semibold text-[#F1F5F9] mb-2.5">
                Preview (First 10 of {selected.recordCount} rows)
              </h3>
              <table className="w-full text-[11px] font-mono text-left">
                <thead className="border-b border-[#1E2538] text-[#8B96AE]">
                  <tr>
                    {selected.columns.map((c) => (
                      <th key={c} className="py-1.5 pr-3 font-medium whitespace-nowrap">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2538]/60 tabular-nums">
                  {selected.rows.slice(0, 10).map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-[#1A2030]/40">
                      {selected.columns.map((c) => (
                        <td key={c} className="py-1.5 pr-3 text-[#CBD5E1] whitespace-nowrap">
                          {String(row[c] ?? '')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete dataset?"
        message={`This permanently removes "${deleteTarget?.name ?? ''}" from your local research library. Existing experiment runs referencing its summary remain preserved.`}
        confirmLabel="Delete Dataset"
        danger
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteDataset(deleteTarget.id);
            if (selectedId === deleteTarget.id) {
              setSelectedId(datasets.find((d) => d.id !== deleteTarget.id)?.id ?? '');
            }
          }
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function CompareCell({ label, a, b }: { label: string; a: string; b: string }) {
  return (
    <div className="p-2.5 bg-[#0C1019] border border-[#1E2538] rounded">
      <div className="text-[10px] text-[#8B96AE] font-sans mb-1">{label}</div>
      <div className="text-[#22D3EE]">{a}</div>
      <div className="text-[#A78BFA] text-[10px] mt-0.5">vs {b}</div>
    </div>
  );
}
