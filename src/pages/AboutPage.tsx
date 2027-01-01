/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ArrowRight, BookOpen, ShieldCheck, AlertTriangle } from 'lucide-react';
import { SCENARIO_PRESETS } from '../engine/scenarios';

interface AboutPageProps {
  onLaunchDashboard: () => void;
  onLoadScenario: (id: string) => void;
}

export function AboutPage({ onLaunchDashboard, onLoadScenario }: AboutPageProps) {
  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-12">
      <div className="panel-surface rounded-md p-6">
        <div className="text-[11px] font-mono text-[#22D3EE] mb-2">Research Documentation</div>
        <h1 className="text-2xl font-semibold text-[#F1F5F9]">
          KUBERA — The Execution Paradox
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#8B96AE] max-w-3xl">
          KUBERA is a multi-agent experimental platform designed to investigate how payment acknowledgement latency, ambiguous post-execution states, and correlated autonomous responses interact with interbank liquidity and settlement backlogs.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onLaunchDashboard}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#7C5CFF] hover:bg-[#6B48FF] rounded transition-colors"
          >
            Open Live Dashboard <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* State Transition Model */}
      <section className="panel-surface rounded-md p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#F1F5F9]">
          <BookOpen className="w-4 h-4 text-[#7C5CFF]" />
          The Three-State Settlement Model
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 bg-[#0B0E16] border border-[#1E2538] rounded">
            <div className="font-mono text-[#8B96AE] mb-1">01 · NOT_EXECUTED</div>
            <p className="text-[#CBD5E1] leading-relaxed">
              Queued at sender pending sufficient unencumbered funds or deferred due to defensive policy signals. Contributes directly to payment backlog count and value.
            </p>
          </div>
          <div className="p-4 bg-[#0B0E16] border border-[#F59E0B]/35 rounded">
            <div className="font-mono text-[#F59E0B] mb-1">02 · EXECUTED_UNCONFIRMED</div>
            <p className="text-[#CBD5E1] leading-relaxed">
              Real liquidity has already moved on the settlement rail, yet the sender has not received an acknowledgement. Treating this state as failed induces duplicate debit risk.
            </p>
          </div>
          <div className="p-4 bg-[#0B0E16] border border-[#10B981]/35 rounded">
            <div className="font-mono text-[#10B981] mb-1">03 · CONFIRMED</div>
            <p className="text-[#CBD5E1] leading-relaxed">
              Acknowledgement arrived and final settlement is reconciled. Associated precautionary liquidity reserves are released back to freely usable liquidity.
            </p>
          </div>
        </div>
      </section>

      {/* Scientific Integrity Principles */}
      <section className="panel-surface rounded-md p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#F1F5F9]">
          <ShieldCheck className="w-4 h-4 text-[#10B981]" />
          Scientific Integrity &amp; Reproducibility Guarantees
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-[#8B96AE] leading-relaxed">
          <div className="p-4 bg-[#0B0E16] border border-[#1E2538] rounded">
            <div className="text-[#F1F5F9] font-medium mb-1">Deterministic Seeded PRNG</div>
            Every experiment uses the Mulberry32 generator initialized from a recorded integer seed. Re-running the same configuration and seed yields the exact same sequence of arrivals, delays, decisions, and liquidity totals.
          </div>
          <div className="p-4 bg-[#0B0E16] border border-[#1E2538] rounded">
            <div className="text-[#F1F5F9] font-medium mb-1">Single Simulation State</div>
            The 3D network visualization, real-time charts, institution inspector, event stream, and CSV/PDF exporters read directly from the same live simulation state—zero fabricated or disconnected animations.
          </div>
          <div className="p-4 bg-[#0B0E16] border border-[#1E2538] rounded">
            <div className="text-[#F1F5F9] font-medium mb-1">Correlation vs. Causation</div>
            Observing high decision correlation alongside liquidity shortfall does not prove causation. Researchers should run matched-seed comparisons across isolated scenario presets and inspect Welch&apos;s t-test intervals.
          </div>
          <div className="p-4 bg-[#0B0E16] border border-[#1E2538] rounded">
            <div className="text-[#F1F5F9] font-medium mb-1">Synthetic vs. Uploaded Data</div>
            Built-in sample datasets are clearly labelled synthetic benchmarks. Uploaded CSV files undergo explicit schema column mapping, missing-value scanning, and timestamp validation before use.
          </div>
        </div>
      </section>

      {/* Scenario Index */}
      <section className="panel-surface rounded-md p-6 space-y-4">
        <h2 className="text-sm font-semibold text-[#F1F5F9]">Experimental Scenario Index</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-[#1E2538] text-[#8B96AE] font-mono text-[11px]">
              <tr>
                <th className="py-2 pr-4 font-medium">Scenario</th>
                <th className="py-2 pr-4 font-medium">Testable Hypothesis</th>
                <th className="py-2 pr-4 font-medium text-right">Ack Delay</th>
                <th className="py-2 pr-4 font-medium">Retry / Reserve</th>
                <th className="py-2 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2538]/70">
              {SCENARIO_PRESETS.map((sc) => (
                <tr key={sc.id} className="hover:bg-[#1A2030]/40">
                  <td className="py-2.5 pr-4 font-medium text-[#F1F5F9] whitespace-nowrap">{sc.name}</td>
                  <td className="py-2.5 pr-4 text-[#8B96AE]">{sc.hypothesis}</td>
                  <td className="py-2.5 pr-4 font-mono tabular-nums text-right text-[#CBD5E1]">
                    {Math.round((sc.configOverrides.ackDelayProbability ?? 0.08) * 100)}%
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-[#8B96AE] whitespace-nowrap">
                    {sc.configOverrides.retryPolicy ?? 'none'} / {sc.configOverrides.reservationPolicy ?? 'none'}
                  </td>
                  <td className="py-2.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onLoadScenario(sc.id)}
                      className="text-[#22D3EE] hover:underline"
                    >
                      Load
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="p-4 bg-[#10131B] border border-[#F59E0B]/30 rounded-md flex items-start gap-3 text-xs text-[#CBD5E1]">
        <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <span className="font-semibold text-[#F59E0B]">Research Limitations:</span> KUBERA indicators are experimental research metrics designed for hypothesis exploration. They are not regulatory stress-test scores, credit ratings, or definitive financial risk assessments.
        </p>
      </div>
    </div>
  );
}
