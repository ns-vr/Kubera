/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard,
  SlidersHorizontal,
  BarChart3,
  GitCompare,
  Database,
  History,
  BookOpen,
  Play,
  Pause,
  RotateCcw,
  Bell,
  User,
  LogOut,
  Menu,
  X,
  Download,
  Upload,
} from 'lucide-react';
import { KuberaLogo, ToastNotice, ToastStack } from './components/ui';
import { getBuiltInDatasets } from './engine/datasets';
import {
  WorkspaceBackup,
  exportDecisionsCsv,
  exportEventsCsv,
  exportInstitutionsCsv,
  exportLiveStateJson,
  exportTimeSeriesCsv,
  exportTransactionsCsv,
  exportWorkspaceBackup,
  extractConfigsFromJson,
  extractDatasetsFromJson,
  extractRunsFromJson,
  readJsonFile,
} from './engine/exporters';
import { DEFAULT_CONFIG, applyScenarioPreset, getScenarioLabel } from './engine/scenarios';
import {
  KuberaSimulationEngine,
  formatSimClock,
  runExperimentBatch,
} from './engine/simulation';
import { buildCorrelationMatrix, summarizeRepetitions } from './engine/statistics';
import {
  DatasetRecord,
  ExperimentConfig,
  ScenarioId,
  SimulationRun,
  SimulationState,
  UserSession,
} from './engine/types';
import { AboutPage } from './pages/AboutPage';
import { CompareRunsPage } from './pages/CompareRunsPage';
import { DashboardPage } from './pages/DashboardPage';
import { DatasetManagerPage } from './pages/DatasetManagerPage';
import { ExperimentStudioPage } from './pages/ExperimentStudioPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { ResearchAnalyticsPage } from './pages/ResearchAnalyticsPage';
import { ResearchHistoryPage } from './pages/ResearchHistoryPage';

type RouteView = 'landing' | 'login' | 'app';
type AppSection =
  | 'dashboard'
  | 'studio'
  | 'analytics'
  | 'compare'
  | 'datasets'
  | 'history'
  | 'about';

const STORAGE_KEYS = {
  session: 'kubera_session_v1',
  datasets: 'kubera_datasets_v1',
  runs: 'kubera_runs_v1',
  savedConfigs: 'kubera_configs_v1',
  onboardingDismissed: 'kubera_onboarding_done_v1',
};

function safeLoad<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [session, setSession] = useState<UserSession | null>(() =>
    safeLoad<UserSession | null>(STORAGE_KEYS.session, null)
  );
  const [route, setRoute] = useState<RouteView>('landing');
  const [section, setSection] = useState<AppSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Persistent Datasets (built-in synthetic defaults + user CSVs)
  const [datasets, setDatasets] = useState<DatasetRecord[]>(() => {
    const saved = safeLoad<DatasetRecord[] | null>(STORAGE_KEYS.datasets, null);
    return saved && saved.length > 0 ? saved : getBuiltInDatasets();
  });

  // Saved Configurations
  const [savedConfigs, setSavedConfigs] = useState<ExperimentConfig[]>(() =>
    safeLoad<ExperimentConfig[]>(STORAGE_KEYS.savedConfigs, [])
  );

  // Historical Simulation Runs — seed first launch with real computed Baseline vs Combined Stress pair
  const [runs, setRuns] = useState<SimulationRun[]>(() => {
    const saved = safeLoad<SimulationRun[] | null>(STORAGE_KEYS.runs, null);
    if (saved && saved.length > 0) return saved;
    const baseCfg = { ...DEFAULT_CONFIG, totalPeriods: 90, repetitions: 3, seed: 42019 };
    const stressCfg = {
      ...applyScenarioPreset(baseCfg, 'combined_stress'),
      totalPeriods: 90,
      repetitions: 3,
      seed: 42019,
    };
    return [
      runExperimentBatch(baseCfg, 'Synthetic RTGS 16-Bank Baseline', true),
      runExperimentBatch(stressCfg, 'Synthetic RTGS 16-Bank Baseline', true),
    ];
  });

  const [activeConfig, setActiveConfig] = useState<ExperimentConfig>({ ...DEFAULT_CONFIG });
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [selectedBankId, setSelectedBankId] = useState<string | null>(null);
  const [simSpeedMs, setSimSpeedMs] = useState<number>(480);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(
    () => !safeLoad<boolean>(STORAGE_KEYS.onboardingDismissed, false)
  );

  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  // Live deterministic simulation engine instance
  const engineRef = useRef<KuberaSimulationEngine>(new KuberaSimulationEngine(DEFAULT_CONFIG));
  const [simState, setSimState] = useState<SimulationState>(() => {
    // Advance 6 initial ticks so the dashboard opens with genuine live network state
    const eng = engineRef.current;
    for (let i = 0; i < 6; i++) eng.step();
    return { ...eng.state };
  });

  // Persist changes to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.datasets, JSON.stringify(datasets));
    } catch {
      // ignore quota limits for large CSVs
    }
  }, [datasets]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.savedConfigs, JSON.stringify(savedConfigs));
    } catch {
      // ignore
    }
  }, [savedConfigs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.runs, JSON.stringify(runs.slice(0, 24)));
    } catch {
      // ignore
    }
  }, [runs]);

  const notify = useCallback((type: ToastNotice['type'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  // Live simulation loop
  useEffect(() => {
    if (simState.status !== 'running') return;
    const timer = window.setInterval(() => {
      const eng = engineRef.current;
      const next = eng.step();
      setSimState({
        ...next,
        institutions: next.institutions.map((i) => ({ ...i })),
        edges: next.edges.map((e) => ({ ...e })),
        payments: [...next.payments],
        events: [...next.events],
        decisions: [...next.decisions],
        timeSeries: [...next.timeSeries],
      });
      if (next.status === 'completed') {
        notify('info', `Simulation reached final period (${next.totalPeriods}). Save run to compare.`);
      }
    }, simSpeedMs);
    return () => window.clearInterval(timer);
  }, [simState.status, simSpeedMs, notify]);

  const activeDataset = useMemo(
    () => datasets.find((d) => d.id === activeConfig.datasetId) ?? datasets[0],
    [datasets, activeConfig.datasetId]
  );

  const criticalAlerts = useMemo(
    () => simState.events.filter((e) => e.severity === 'critical').slice(0, 6),
    [simState.events]
  );

  const reinitEngine = useCallback((cfg: ExperimentConfig, autoWarmup = true, autoStart = false) => {
    const eng = new KuberaSimulationEngine(cfg);
    if (autoWarmup) {
      for (let i = 0; i < 4; i++) eng.step();
    }
    eng.state.status = autoStart ? 'running' : 'paused';
    engineRef.current = eng;
    setActiveConfig(cfg);
    setSelectedBankId(null);
    setSimState({ ...eng.state });
  }, []);

  const handleStart = () => {
    const eng = engineRef.current;
    if (eng.state.tick >= eng.state.totalPeriods) {
      reinitEngine(activeConfig, false, true);
      return;
    }
    eng.state.status = 'running';
    setSimState({ ...eng.state });
  };

  const handlePause = () => {
    engineRef.current.state.status = 'paused';
    setSimState({ ...engineRef.current.state });
  };

  const handleReset = () => {
    reinitEngine(activeConfig, true, false);
    notify('info', `Reset simulation to seed ${activeConfig.seed}.`);
  };

  const handleQuickScenario = (scenarioId: ScenarioId) => {
    const nextCfg = applyScenarioPreset(activeConfig, scenarioId);
    reinitEngine(nextCfg, true, simState.status === 'running');
    notify('info', `Loaded scenario: ${getScenarioLabel(scenarioId)}.`);
  };

  const handleSaveSnapshot = () => {
    const eng = engineRef.current;
    const summary = eng.computeSummary();
    const logs = eng.getFullLogs();
    const ds = datasets.find((d) => d.id === eng.state.config.datasetId) ?? datasets[0];
    const snapshot: SimulationRun = {
      id: `run-${Date.now().toString(36)}`,
      name: `${eng.state.config.name} (Tick ${eng.state.tick})`,
      scenarioId: eng.state.config.scenarioId,
      datasetId: ds?.id ?? 'unknown',
      datasetName: ds?.name ?? 'Synthetic Baseline',
      isSyntheticData: ds ? ds.sourceType === 'built_in_synthetic' : true,
      createdAt: new Date().toISOString(),
      seed: eng.state.seed,
      repetitions: 1,
      config: { ...eng.state.config },
      summary,
      timeSeries: [...eng.state.timeSeries],
      repetitionSummaries: [summary],
      stats: summarizeRepetitions([summary]),
      notes: `Live snapshot captured at period ${eng.state.tick} of ${eng.state.totalPeriods}.`,
      finalInstitutions: eng.state.institutions.map((i) => ({ ...i })),
      networkDensity: eng.state.networkDensity,
      hhiConcentration: eng.state.hhiConcentration,
      correlationMatrix: buildCorrelationMatrix(eng.state.timeSeries),
      sampleTransactions: logs.payments.slice(-250),
      sampleEvents: logs.events.slice(-200),
      sampleDecisions: logs.decisions.slice(-200),
    };
    setRuns((prev) => [snapshot, ...prev]);
    setActiveRunId(snapshot.id);
    notify('success', `Saved snapshot "${snapshot.name}" to Research History.`);
  };

  const handleRunBatch = (cfg: ExperimentConfig) => {
    const ds = datasets.find((d) => d.id === cfg.datasetId) ?? datasets[0];
    const run = runExperimentBatch(
      cfg,
      ds?.name ?? 'Synthetic Baseline',
      ds ? ds.sourceType === 'built_in_synthetic' : true
    );
    setRuns((prev) => [run, ...prev]);
    setActiveRunId(run.id);
    setActiveConfig(cfg);
    setSection('analytics');
    notify('success', `Completed batch "${run.name}" (n=${run.repetitions}, seed ${run.seed}).`);
  };

  const workspaceImportRef = useRef<HTMLInputElement | null>(null);

  const handleExportData = (
    kind: 'transactions' | 'events' | 'institutions' | 'timeseries' | 'decisions' | 'live_json'
  ) => {
    const eng = engineRef.current;
    const logs = eng.getFullLogs();
    const slug = `${eng.state.config.scenarioId}-s${eng.state.seed}`;
    if (kind === 'transactions') exportTransactionsCsv(slug, logs.payments);
    else if (kind === 'events') exportEventsCsv(slug, logs.events);
    else if (kind === 'institutions') exportInstitutionsCsv(slug, eng.state.institutions);
    else if (kind === 'decisions') exportDecisionsCsv(slug, logs.decisions);
    else if (kind === 'live_json') exportLiveStateJson(eng.state, logs);
    else exportTimeSeriesCsv(slug, eng.state.timeSeries);
    notify('success', `Exported ${kind === 'live_json' ? 'full live state JSON' : `${kind} CSV`}.`);
  };

  const handleWorkspaceImport = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    try {
      const raw = await readJsonFile<Partial<WorkspaceBackup>>(file);
      let importedCount = 0;

      if (raw && typeof raw === 'object') {
        if (Array.isArray(raw.datasets) && raw.datasets.length > 0) {
          const validDs = extractDatasetsFromJson({ datasets: raw.datasets });
          setDatasets((prev) => [...validDs, ...prev]);
          importedCount += validDs.length;
        }
        if (Array.isArray(raw.savedConfigs) && raw.savedConfigs.length > 0) {
          const validCfg = extractConfigsFromJson({ configs: raw.savedConfigs });
          setSavedConfigs((prev) => [...validCfg, ...prev]);
          importedCount += validCfg.length;
        }
        if (Array.isArray(raw.runs) && raw.runs.length > 0) {
          const validRuns = extractRunsFromJson({ runs: raw.runs });
          setRuns((prev) => [...validRuns, ...prev]);
          setActiveRunId(validRuns[0].id);
          importedCount += validRuns.length;
        }
        if (raw.activeConfig && typeof raw.activeConfig.numInstitutions === 'number') {
          setActiveConfig(raw.activeConfig);
        }
      }

      if (importedCount === 0) {
        // Fallback: try importing as single dataset, config, or run JSON
        try {
          const ds = extractDatasetsFromJson(raw);
          setDatasets((prev) => [...ds, ...prev]);
          notify('success', `Imported ${ds.length} dataset(s) from "${file.name}".`);
          return;
        } catch {
          // continue
        }
        try {
          const cfgs = extractConfigsFromJson(raw);
          setSavedConfigs((prev) => [...cfgs, ...prev]);
          setActiveConfig(cfgs[0]);
          notify('success', `Imported ${cfgs.length} config(s) from "${file.name}".`);
          return;
        } catch {
          // continue
        }
        try {
          const r = extractRunsFromJson(raw);
          setRuns((prev) => [...r, ...prev]);
          setActiveRunId(r[0].id);
          notify('success', `Imported ${r.length} run(s) from "${file.name}".`);
          return;
        } catch {
          throw new Error('JSON file did not match a KUBERA workspace, dataset, config, or run schema.');
        }
      }

      notify('success', `Restored workspace items (${importedCount} records) from "${file.name}".`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Workspace import failed.');
    }
  };

  const handleLogin = (newSession: UserSession) => {
    setSession(newSession);
    if (newSession.rememberMe) {
      localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(newSession));
    }
    setRoute('app');
    notify('success', `Signed in as ${newSession.name} (local prototype mode).`);
  };

  const handleLogout = () => {
    setSession(null);
    localStorage.removeItem(STORAGE_KEYS.session);
    setProfileOpen(false);
    setRoute('landing');
  };

  const enterAppTo = (target: AppSection, presetId?: string) => {
    if (presetId) {
      const nextCfg = applyScenarioPreset(activeConfig, presetId as ScenarioId);
      reinitEngine(nextCfg, true, false);
    }
    setSection(target);
    if (session) setRoute('app');
    else setRoute('login');
  };

  // --- Routing ---
  if (route === 'landing') {
    return (
      <>
        <LandingPage
          onEnterSimulation={() => enterAppTo('dashboard')}
          onExploreResearch={() => enterAppTo('analytics')}
          onOpenAbout={() => enterAppTo('about')}
          onSelectScenario={(id) => enterAppTo('dashboard', id)}
        />
        <ToastStack toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />
      </>
    );
  }

  if (route === 'login') {
    return (
      <>
        <LoginPage onSuccess={handleLogin} onBack={() => setRoute('landing')} />
        <ToastStack toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />
      </>
    );
  }

  const navItems: Array<{ id: AppSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: 'Live Terminal', icon: LayoutDashboard },
    { id: 'studio', label: 'Experiment Studio', icon: SlidersHorizontal },
    { id: 'analytics', label: 'Research Analytics', icon: BarChart3 },
    { id: 'compare', label: 'Compare Runs', icon: GitCompare },
    { id: 'datasets', label: 'Dataset Manager', icon: Database },
    { id: 'history', label: 'Research History', icon: History },
    { id: 'about', label: 'Methodology', icon: BookOpen },
  ];

  const simStatusText =
    simState.status === 'running'
      ? 'Running'
      : simState.status === 'paused'
      ? 'Paused'
      : simState.status === 'completed'
      ? 'Completed'
      : 'Ready';

  const simStatusColor =
    simState.status === 'running'
      ? 'text-[#10B981]'
      : simState.status === 'completed'
      ? 'text-[#22D3EE]'
      : 'text-[#F59E0B]';

  return (
    <div className="min-h-screen bg-[#07090E] text-[#F1F5F9] flex flex-col">
      {/* Top Terminal Navigation Bar */}
      <header className="sticky top-0 z-40 h-14 bg-[#0A0D15] border-b border-[#1E2538] px-3 sm:px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden p-1.5 text-[#8B96AE] hover:text-[#F1F5F9]"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={() => setRoute('landing')}
            className="shrink-0"
            title="Return to KUBERA homepage"
          >
            <KuberaLogo size={22} showWordmark />
          </button>

          <div className="hidden xl:flex items-center gap-2 text-[11px] font-mono text-[#8B96AE] pl-3 border-l border-[#1E2538] min-w-0">
            <span className={simStatusColor}>{simStatusText}</span>
            <span className="text-[#364261]">·</span>
            <span className="text-[#CBD5E1] truncate max-w-[160px]">
              {getScenarioLabel(simState.config.scenarioId)}
            </span>
            <span className="text-[#364261]">·</span>
            <span className="truncate max-w-[160px] text-[#5C6780]">
              {activeDataset?.name ?? 'Synthetic'}
            </span>
          </div>
        </div>

        {/* Global Simulation Controls & Clock */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 bg-[#10131B] border border-[#1E2538] rounded text-[11px] font-mono tabular-nums">
            <span className="text-[#22D3EE]">{formatSimClock(simState.tick)}</span>
            <span className="text-[#5C6780]">
              T{simState.tick}/{simState.totalPeriods}
            </span>
          </div>

          <div className="flex items-center gap-1 p-0.5 bg-[#10131B] border border-[#1E2538] rounded">
            {simState.status === 'running' ? (
              <button
                type="button"
                onClick={handlePause}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#F59E0B] hover:bg-[#1E2538] rounded whitespace-nowrap"
              >
                <Pause className="w-3.5 h-3.5" /> Pause
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStart}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-[#7C5CFF] hover:bg-[#6B48FF] rounded whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                {simState.tick > 6 && simState.status === 'paused' ? 'Resume' : 'Start'}
              </button>
            )}
            <button
              type="button"
              onClick={handleReset}
              className="p-1.5 text-[#8B96AE] hover:text-[#F1F5F9] rounded"
              title="Reset simulation"
              aria-label="Reset simulation"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <select
              value={simSpeedMs}
              onChange={(e) => setSimSpeedMs(Number(e.target.value))}
              aria-label="Simulation speed"
              className="hidden md:block px-1.5 py-1 text-[10px] font-mono bg-transparent text-[#8B96AE] focus:outline-none cursor-pointer"
            >
              <option value={900} className="bg-[#0B0E16]">0.5x</option>
              <option value={480} className="bg-[#0B0E16]">1x</option>
              <option value={220} className="bg-[#0B0E16]">2x</option>
              <option value={95} className="bg-[#0B0E16]">4x</option>
            </select>
          </div>

          {/* Alerts Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setNotifOpen((v) => !v);
                setProfileOpen(false);
              }}
              className="relative p-1.5 text-[#8B96AE] hover:text-[#F1F5F9] rounded"
              aria-label="View simulation alerts"
            >
              <Bell className="w-4 h-4" />
              {criticalAlerts.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] px-1 flex items-center justify-center rounded-full bg-[#E11D48] text-[9px] font-mono text-white">
                  {criticalAlerts.length}
                </span>
              )}
            </button>
            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-[#0F131D] border border-[#2B344D] rounded-md shadow-2xl z-50 overflow-hidden">
                <div className="px-3 py-2 border-b border-[#1E2538] flex items-center justify-between text-xs font-semibold">
                  <span>Recent Critical Events</span>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="text-[#5C6780] hover:text-[#F1F5F9]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="max-h-64 overflow-y-auto divide-y divide-[#1E2538]/70 text-[11px]">
                  {criticalAlerts.length === 0 ? (
                    <div className="p-4 text-[#5C6780] text-center">No critical liquidity shortfall or duplicate-debit alerts yet.</div>
                  ) : (
                    criticalAlerts.map((a) => (
                      <div key={a.id} className="p-2.5">
                        <div className="font-mono text-[10px] text-[#F43F5E]">
                          {a.timestamp} · {a.institutionCode} · {a.paymentRef}
                        </div>
                        <div className="text-[#CBD5E1] mt-0.5">{a.message}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Profile Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen((v) => !v);
                setNotifOpen(false);
              }}
              className="inline-flex items-center gap-1.5 px-2 py-1 text-xs text-[#CBD5E1] bg-[#10131B] border border-[#1E2538] hover:border-[#2B344D] rounded"
            >
              <User className="w-3.5 h-3.5 text-[#22D3EE]" />
              <span className="hidden md:inline max-w-[110px] truncate">{session?.name ?? 'Researcher'}</span>
            </button>
            {profileOpen && (
              <div className="absolute right-0 mt-2 w-60 bg-[#0F131D] border border-[#2B344D] rounded-md shadow-2xl z-50 p-3 text-xs space-y-2.5">
                <div>
                  <div className="font-semibold text-[#F1F5F9] truncate">{session?.name}</div>
                  <div className="text-[11px] font-mono text-[#8B96AE] truncate">{session?.email}</div>
                  <div className="text-[10px] text-[#7C5CFF] mt-1">
                    {session?.mode === 'demo_local' ? 'Demo Access (Local Storage)' : 'Prototype Local Session'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs text-[#FDA4AF] bg-[#E11D48]/10 hover:bg-[#E11D48]/20 border border-[#E11D48]/30 rounded"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Workspace Shell */}
      <div className="flex-1 flex min-h-0 relative">
        {/* Left Navigation Sidebar */}
        <aside
          className={`${
            mobileMenuOpen ? 'fixed inset-y-14 left-0 z-30 flex' : 'hidden lg:flex'
          } w-[212px] shrink-0 flex-col bg-[#0B0E16] border-r border-[#1E2538] p-2.5 justify-between`}
        >
          <nav className="space-y-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs rounded transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#7C5CFF]/18 text-[#F1F5F9] font-medium'
                      : 'text-[#8B96AE] hover:text-[#F1F5F9] hover:bg-[#141824]'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#22D3EE]' : 'text-[#5C6780]'}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="pt-3 border-t border-[#1E2538] px-1.5 space-y-2 text-[10px] font-mono text-[#5C6780]">
            <input
              ref={workspaceImportRef}
              type="file"
              accept=".json"
              onChange={(e) => {
                handleWorkspaceImport(e.target.files);
                e.target.value = '';
              }}
              className="hidden"
            />
            <div className="grid grid-cols-2 gap-1.5 pb-1">
              <button
                type="button"
                onClick={() => {
                  exportWorkspaceBackup({ datasets, savedConfigs, runs, activeConfig });
                  notify('success', 'Exported complete workspace backup (JSON).');
                }}
                className="inline-flex items-center justify-center gap-1 py-1.5 px-1.5 text-[10px] font-sans text-[#CBD5E1] bg-[#141824] border border-[#25304A] hover:border-[#10B981]/60 rounded transition-colors"
                title="Export all datasets, configs, and runs as JSON"
              >
                <Download className="w-3 h-3 text-[#10B981]" /> Export All
              </button>
              <button
                type="button"
                onClick={() => workspaceImportRef.current?.click()}
                className="inline-flex items-center justify-center gap-1 py-1.5 px-1.5 text-[10px] font-sans text-[#CBD5E1] bg-[#141824] border border-[#25304A] hover:border-[#22D3EE]/60 rounded transition-colors"
                title="Import workspace backup, dataset, config, or run JSON"
              >
                <Upload className="w-3 h-3 text-[#22D3EE]" /> Import All
              </button>
            </div>
            <div className="flex justify-between px-0.5">
              <span>Saved Runs</span>
              <span className="text-[#CBD5E1] tabular-nums">{runs.length}</span>
            </div>
            <div className="flex justify-between px-0.5">
              <span>Datasets</span>
              <span className="text-[#CBD5E1] tabular-nums">{datasets.length}</span>
            </div>
            <div className="flex justify-between px-0.5">
              <span>Seed</span>
              <span className="text-[#22D3EE] tabular-nums">{simState.seed}</span>
            </div>
            <div className="pt-0.5 px-0.5 text-[10px] font-sans text-[#5C6780] leading-snug">
              Local prototype session. Synthetic built-in data labelled explicitly.
            </div>
          </div>
        </aside>

        {/* Main Scrollable Viewport */}
        <main className="flex-1 min-w-0 p-3 sm:p-4 overflow-y-auto terminal-grid">
          {section === 'dashboard' && (
            <DashboardPage
              simState={simState}
              selectedBankId={selectedBankId}
              onSelectBank={setSelectedBankId}
              onQuickScenario={handleQuickScenario}
              onSaveSnapshot={handleSaveSnapshot}
              onExportData={handleExportData}
              onOpenDatasets={() => setSection('datasets')}
              onStartSim={handleStart}
              onOpenStudio={() => setSection('studio')}
              showOnboarding={showOnboarding}
              onDismissOnboarding={() => {
                setShowOnboarding(false);
                localStorage.setItem(STORAGE_KEYS.onboardingDismissed, JSON.stringify(true));
              }}
            />
          )}

          {section === 'studio' && (
            <ExperimentStudioPage
              config={activeConfig}
              datasets={datasets}
              savedConfigs={savedConfigs}
              onChangeConfig={setActiveConfig}
              onApplyLive={(cfg) => {
                reinitEngine(cfg, true, false);
                setSection('dashboard');
                notify('success', `Loaded "${cfg.name}" in live 3D terminal.`);
              }}
              onRunBatch={handleRunBatch}
              onSaveConfig={(cfg) => {
                const entry = { ...cfg, id: `cfg-${Date.now().toString(36)}` };
                setSavedConfigs((prev) => [entry, ...prev]);
                notify('success', `Saved configuration "${cfg.name}".`);
              }}
              onDuplicateConfig={(cfg) => {
                const dup: ExperimentConfig = {
                  ...cfg,
                  id: `cfg-${Date.now().toString(36)}`,
                  name: `${cfg.name} (Copy)`,
                  seed: cfg.seed + 101,
                  createdAt: new Date().toISOString(),
                };
                setActiveConfig(dup);
                setSavedConfigs((prev) => [dup, ...prev]);
                notify('info', `Duplicated configuration with new seed ${dup.seed}.`);
              }}
              onImportConfigs={(cfgs) => setSavedConfigs((prev) => [...cfgs, ...prev])}
              onNotify={notify}
            />
          )}

          {section === 'analytics' && (
            <ResearchAnalyticsPage
              runs={runs}
              activeRunId={activeRunId}
              onSelectRun={setActiveRunId}
              onRunDefaultExperiment={() => handleRunBatch(activeConfig)}
            />
          )}

          {section === 'compare' && (
            <CompareRunsPage
              runs={runs}
              onGenerateBaselinePair={() => {
                const base = { ...DEFAULT_CONFIG, totalPeriods: 90, repetitions: 3, seed: 42019 };
                const stress = { ...applyScenarioPreset(base, 'combined_stress'), totalPeriods: 90, repetitions: 3, seed: 42019 };
                const r1 = runExperimentBatch(base, activeDataset?.name ?? 'Synthetic RTGS 16-Bank Baseline', true);
                const r2 = runExperimentBatch(stress, activeDataset?.name ?? 'Synthetic RTGS 16-Bank Baseline', true);
                setRuns((prev) => [r1, r2, ...prev]);
                notify('success', 'Generated matched-seed Baseline vs. Combined Stress comparison pair.');
              }}
            />
          )}

          {section === 'datasets' && (
            <DatasetManagerPage
              datasets={datasets}
              activeDatasetId={activeConfig.datasetId}
              onAddDataset={(ds) => setDatasets((prev) => [ds, ...prev])}
              onUpdateDataset={(ds) => setDatasets((prev) => prev.map((d) => (d.id === ds.id ? ds : d)))}
              onDeleteDataset={(id) => {
                setDatasets((prev) => prev.filter((d) => d.id !== id));
                notify('info', 'Dataset deleted from local library.');
              }}
              onDuplicateDataset={(id) => {
                const src = datasets.find((d) => d.id === id);
                if (!src) return;
                const copy: DatasetRecord = {
                  ...src,
                  id: `ds-copy-${Date.now().toString(36)}`,
                  name: `${src.name} (Copy)`,
                  uploadedAt: new Date().toISOString(),
                };
                setDatasets((prev) => [copy, ...prev]);
                notify('success', `Duplicated "${src.name}".`);
              }}
              onSelectForExperiment={(id) => {
                setActiveConfig((prev) => ({ ...prev, datasetId: id }));
                const ds = datasets.find((d) => d.id === id);
                notify('success', `Selected "${ds?.name ?? 'Dataset'}" for experiments.`);
              }}
              onNotify={notify}
            />
          )}

          {section === 'history' && (
            <ResearchHistoryPage
              runs={runs}
              onOpenAnalytics={(id) => {
                setActiveRunId(id);
                setSection('analytics');
              }}
              onDuplicateConfig={(run) => {
                setActiveConfig({
                  ...run.config,
                  id: `cfg-${Date.now().toString(36)}`,
                  name: `${run.config.name} (Replica)`,
                });
                setSection('studio');
                notify('info', `Loaded "${run.name}" parameters into Experiment Studio.`);
              }}
              onCompare={() => setSection('compare')}
              onDeleteRun={(id) => {
                setRuns((prev) => prev.filter((r) => r.id !== id));
                notify('info', 'Removed experiment run from history.');
              }}
              onImportRuns={(imported) => {
                setRuns((prev) => [...imported, ...prev]);
                if (imported[0]) setActiveRunId(imported[0].id);
              }}
              onNotify={notify}
            />
          )}

          {section === 'about' && (
            <AboutPage
              onLaunchDashboard={() => setSection('dashboard')}
              onLoadScenario={(id) => {
                handleQuickScenario(id as ScenarioId);
                setSection('dashboard');
              }}
            />
          )}
        </main>
      </div>

      <ToastStack toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />
    </div>
  );
}
