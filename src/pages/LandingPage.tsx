/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ArrowRight, BookOpen, GitBranch, Layers, Activity, ShieldAlert } from 'lucide-react';
import { HeroNetwork3D } from '../components/HeroNetwork3D';
import { KuberaLogo } from '../components/ui';
import { SCENARIO_PRESETS } from '../engine/scenarios';

interface LandingPageProps {
  onEnterSimulation: () => void;
  onExploreResearch: () => void;
  onOpenAbout: () => void;
  onSelectScenario: (scenarioId: string) => void;
}

export function LandingPage({
  onEnterSimulation,
  onExploreResearch,
  onOpenAbout,
  onSelectScenario,
}: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#07090E] text-[#F1F5F9] flex flex-col">
      {/* Top Bar Contract: 3 clean zones */}
      <header className="sticky top-0 z-40 h-16 border-b border-[#1E2538]/80 bg-[#07090E]/92">
        <div className="max-w-[1440px] mx-auto h-full px-6 flex items-center justify-between gap-8">
          <a href="#top" className="whitespace-nowrap shrink-0">
            <KuberaLogo size={24} showWordmark />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm text-[#8B96AE]">
            <a href="#paradox" className="hover:text-[#F1F5F9] transition-colors whitespace-nowrap shrink-0">
              Model
            </a>
            <a href="#scenarios" className="hover:text-[#F1F5F9] transition-colors whitespace-nowrap shrink-0">
              Scenarios
            </a>
            <button
              type="button"
              onClick={onExploreResearch}
              className="hover:text-[#F1F5F9] transition-colors whitespace-nowrap shrink-0"
            >
              Research
            </button>
            <button
              type="button"
              onClick={onOpenAbout}
              className="hover:text-[#F1F5F9] transition-colors whitespace-nowrap shrink-0"
            >
              Methodology
            </button>
          </nav>

          <button
            type="button"
            onClick={onEnterSimulation}
            className="px-4 py-2 text-xs font-medium text-white bg-[#7C5CFF] hover:bg-[#6B48FF] rounded transition-colors whitespace-nowrap shrink-0"
          >
            Enter Simulation
          </button>
        </div>
      </header>

      {/* Hero Section with full-bleed 3D financial network */}
      <section id="top" className="relative w-full min-h-[calc(100vh-4rem)] flex items-center overflow-hidden border-b border-[#1E2538]">
        <div className="absolute inset-0 z-0">
          <HeroNetwork3D />
        </div>
        {/* Measured scrim for crisp typography legibility */}
        <div
          className="absolute inset-0 z-10 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 68% 72% at 28% 50%, rgba(7,9,14,0.88) 0%, rgba(7,9,14,0.52) 55%, rgba(7,9,14,0.22) 100%)',
          }}
        />
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#07090E] to-transparent z-10 pointer-events-none" />

        <div className="relative z-20 max-w-[1440px] mx-auto w-full px-6 py-20">
          <div className="max-w-2xl">
            <div className="text-xs font-mono tracking-[0.16em] text-[#22D3EE] mb-4">
              Multi-Agent Systemic Risk Simulation Platform
            </div>
            <h1 className="text-[clamp(3rem,6.5vw,5.25rem)] font-bold tracking-[0.08em] leading-[1.02] text-[#F1F5F9]">
              KUBERA
            </h1>
            <p className="mt-3 text-[clamp(1.2rem,2.1vw,1.65rem)] font-normal italic text-[#CBD5E1] text-balance">
              Understanding the Fragility of Financial Systems.
            </p>
            <p className="mt-5 text-[15px] leading-relaxed text-[#8B96AE] max-w-xl">
              Simulating the hidden interactions between payment uncertainty, autonomous decisions and systemic liquidity risk.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={onEnterSimulation}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#7C5CFF] hover:bg-[#6B48FF] rounded transition-colors whitespace-nowrap shrink-0"
              >
                Enter Simulation
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onExploreResearch}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#E2E8F0] bg-[#141824] hover:bg-[#1C2233] border border-[#2B344D] rounded transition-colors whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-4 h-4 text-[#22D3EE]" />
                Explore Research
              </button>
              <button
                type="button"
                onClick={onOpenAbout}
                className="px-4 py-2.5 text-sm text-[#8B96AE] hover:text-[#F1F5F9] transition-colors whitespace-nowrap shrink-0"
              >
                About the Project
              </button>
            </div>

            <div className="mt-10 pt-6 border-t border-[#1E2538]/80 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#8B96AE]">
              <span>Three-State Settlement Model</span>
              <span aria-hidden="true" className="text-[#364261]">·</span>
              <span>Deterministic Seeded PRNG</span>
              <span aria-hidden="true" className="text-[#364261]">·</span>
              <span>Monte Carlo Confidence Intervals</span>
              <span aria-hidden="true" className="text-[#364261]">·</span>
              <span>CSV &amp; PDF Research Exports</span>
            </div>
          </div>
        </div>
      </section>

      {/* The Execution Paradox — Three-State Distinction */}
      <section id="paradox" className="py-20 border-b border-[#1E2538] bg-[#0A0D14]">
        <div className="max-w-[1440px] mx-auto px-6">
          <div className="max-w-2xl">
            <div className="text-xs font-mono text-[#7C5CFF] mb-2">Core Research Construct</div>
            <h2 className="text-2xl md:text-3xl font-semibold tracking-tight text-[#F1F5F9] text-balance">
              Separating payment execution from acknowledgement receipt
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#8B96AE]">
              Conventional simulators equate missing confirmation with payment failure. KUBERA explicitly separates three operational states so researchers can observe how autonomous institutions react to ambiguity.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="panel-surface rounded-md p-6">
              <div className="flex items-center justify-between text-xs font-mono text-[#8B96AE] mb-4">
                <span>State 01</span>
                <Activity className="w-4 h-4 text-[#8B96AE]" />
              </div>
              <h3 className="text-base font-semibold text-[#F1F5F9]">Not Executed</h3>
              <p className="mt-2 text-xs leading-relaxed text-[#8B96AE]">
                Payment obligation remains in the sender outgoing queue due to insufficient available liquidity or deliberate policy deferral. No funds have moved across the rail.
              </p>
            </div>

            <div className="panel-surface rounded-md p-6">
              <div className="flex items-center justify-between text-xs font-mono text-[#F59E0B] mb-4">
                <span>State 02</span>
                <ShieldAlert className="w-4 h-4 text-[#F59E0B]" />
              </div>
              <h3 className="text-base font-semibold text-[#F1F5F9]">Executed, Unconfirmed</h3>
              <p className="mt-2 text-xs leading-relaxed text-[#8B96AE]">
                Settlement funds have already been debited from the sender and transferred on the rail, yet the acknowledgement message is delayed or ambiguous. Retries here cause duplicate debits.
              </p>
            </div>

            <div className="panel-surface rounded-md p-6">
              <div className="flex items-center justify-between text-xs font-mono text-[#10B981] mb-4">
                <span>State 03</span>
                <Layers className="w-4 h-4 text-[#10B981]" />
              </div>
              <h3 className="text-base font-semibold text-[#F1F5F9]">Confirmed Final</h3>
              <p className="mt-2 text-xs leading-relaxed text-[#8B96AE]">
                Both execution and final acknowledgement have settled. Precautionary liquidity reservations tied to this obligation can safely release back into circulating capacity.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Predefined Scenarios Preview */}
      <section id="scenarios" className="py-20 bg-[#07090E]">
        <div className="max-w-[1440px] mx-auto px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <div className="text-xs font-mono text-[#22D3EE] mb-2">Experimental Design</div>
              <h2 className="text-2xl md:text-3xl font-semibold tracking-tight text-[#F1F5F9]">
                Seven reproducible stress scenarios
              </h2>
              <p className="mt-2 text-sm text-[#8B96AE]">
                Every preset changes live engine parameters across network connectivity, acknowledgement latency distributions, retry logic, precautionary reserves, and agent correlation.
              </p>
            </div>
            <button
              type="button"
              onClick={onEnterSimulation}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#22D3EE] hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Open Experiment Studio <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {SCENARIO_PRESETS.map((scenario, idx) => (
              <button
                key={scenario.id}
                type="button"
                onClick={() => onSelectScenario(scenario.id)}
                className="text-left panel-surface rounded-md p-5 flex flex-col justify-between transition-colors hover:border-[#7C5CFF]/60 group"
              >
                <div>
                  <div className="text-[11px] font-mono text-[#5C6780] mb-2">
                    0{idx + 1} · Preset
                  </div>
                  <h3 className="text-sm font-semibold text-[#F1F5F9] group-hover:text-[#22D3EE] transition-colors">
                    {scenario.name}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#8B96AE]">
                    {scenario.hypothesis}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-[#1E2538] flex items-center justify-between text-[11px] font-mono text-[#5C6780]">
                  <span>Delay {Math.round((scenario.configOverrides.ackDelayProbability ?? 0.08) * 100)}%</span>
                  <GitBranch className="w-3.5 h-3.5 group-hover:text-[#7C5CFF] transition-colors" />
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-[#1E2538] bg-[#0A0D14] py-8">
        <div className="max-w-[1440px] mx-auto px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#5C6780]">
          <div className="flex items-center gap-3">
            <KuberaLogo size={18} showWordmark />
            <span>·</span>
            <span>Research Simulation Environment</span>
          </div>
          <div className="flex items-center gap-6">
            <span>All built-in datasets are synthetic samples for experimental testing.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
