/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Eye, EyeOff, ArrowLeft, ArrowRight, CheckCircle2, Info } from 'lucide-react';
import { KuberaLogo } from '../components/ui';
import { UserSession } from '../engine/types';

interface LoginPageProps {
  onSuccess: (session: UserSession) => void;
  onBack: () => void;
}

export function LoginPage({ onSuccess, onBack }: LoginPageProps) {
  const [email, setEmail] = useState('researcher@kubera-lab.org');
  const [password, setPassword] = useState('kubera-sim-2026');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [forgotMode, setForgotMode] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !email.includes('@')) {
      setError('Enter a valid researcher email address.');
      return;
    }
    if (!password || password.length < 4) {
      setError('Password must contain at least 4 characters in prototype mode.');
      return;
    }
    const localName = email.split('@')[0].replace(/[._-]/g, ' ');
    const displayName = localName.charAt(0).toUpperCase() + localName.slice(1);
    onSuccess({
      email: email.trim(),
      name: displayName || 'Quantitative Researcher',
      role: 'Quantitative Researcher',
      mode: 'prototype_local',
      signedInAt: new Date().toISOString(),
      rememberMe,
    });
  };

  const handleDemoAccess = () => {
    onSuccess({
      email: 'demo@kubera-lab.org',
      name: 'Demo Researcher',
      role: 'Prototype Guest',
      mode: 'demo_local',
      signedInAt: new Date().toISOString(),
      rememberMe: true,
    });
  };

  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      setError('Provide a valid email to generate a local reset confirmation.');
      return;
    }
    setError(null);
    setResetSent(true);
  };

  return (
    <div className="min-h-screen bg-[#07090E] terminal-grid flex flex-col">
      <header className="h-16 border-b border-[#1E2538]/80 px-6 flex items-center justify-between max-w-[1440px] w-full mx-auto">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs text-[#8B96AE] hover:text-[#F1F5F9] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to KUBERA
        </button>
        <KuberaLogo size={22} showWordmark />
        <span className="text-[11px] font-mono text-[#5C6780] hidden sm:inline">
          Prototype Access
        </span>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-[440px] panel-surface rounded-lg p-7 shadow-2xl">
          <div className="mb-6">
            <div className="text-[11px] font-mono text-[#22D3EE] mb-1.5">
              Research Terminal Access
            </div>
            <h1 className="text-xl font-semibold text-[#F1F5F9]">
              {forgotMode ? 'Reset local access' : 'Sign in to KUBERA'}
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-[#8B96AE]">
              {forgotMode
                ? 'Prototype mode does not dispatch external email. Confirming below unlocks immediate demo recovery.'
                : 'Enter the multi-agent systemic risk simulation environment.'}
            </p>
          </div>

          {/* Explicit Prototype vs Production Distinction */}
          <div className="mb-5 p-3 bg-[#10131B] border border-[#2B344D] rounded text-[11px] leading-relaxed text-[#8B96AE] flex items-start gap-2.5">
            <Info className="w-4 h-4 text-[#7C5CFF] shrink-0 mt-0.5" />
            <div>
              <span className="text-[#CBD5E1] font-medium">Prototype Authentication Mode.</span>{' '}
              Sessions, experiment configurations, datasets, and history persist locally in your browser. Production deployments connect institutional SSO and authenticated backend APIs.
            </div>
          </div>

          {error && (
            <div className="mb-4 px-3 py-2 bg-[#E11D48]/12 border border-[#E11D48]/40 rounded text-xs text-[#FDA4AF]">
              {error}
            </div>
          )}

          {forgotMode ? (
            resetSent ? (
              <div className="space-y-4">
                <div className="p-3.5 bg-[#10B981]/10 border border-[#10B981]/35 rounded text-xs text-[#A7F3D0] flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Local recovery simulated for <strong className="font-mono">{email}</strong>. You may now return to sign in or launch Demo Access directly.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(false);
                    setResetSent(false);
                  }}
                  className="w-full py-2.5 text-xs font-medium text-white bg-[#7C5CFF] hover:bg-[#6B48FF] rounded transition-colors"
                >
                  Return to Sign In
                </button>
              </div>
            ) : (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <div>
                  <label htmlFor="reset-email" className="block text-xs text-[#CBD5E1] mb-1.5">
                    Researcher email
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#0B0E16] border border-[#25304A] focus:border-[#7C5CFF] rounded text-[#F1F5F9] outline-none font-mono"
                    placeholder="researcher@institution.org"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 text-xs font-medium text-white bg-[#7C5CFF] hover:bg-[#6B48FF] rounded transition-colors"
                >
                  Send Recovery Notice
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(false);
                    setError(null);
                  }}
                  className="w-full py-2 text-xs text-[#8B96AE] hover:text-[#F1F5F9] transition-colors"
                >
                  Cancel
                </button>
              </form>
            )
          ) : (
            <>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-xs text-[#CBD5E1] mb-1.5">
                    Email address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    className="w-full px-3 py-2 text-xs bg-[#0B0E16] border border-[#25304A] focus:border-[#7C5CFF] rounded text-[#F1F5F9] outline-none font-mono"
                    placeholder="researcher@institution.org"
                  />
                </div>

                <div>
                  <label htmlFor="login-password" className="block text-xs text-[#CBD5E1] mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                      className="w-full pl-3 pr-10 py-2 text-xs bg-[#0B0E16] border border-[#25304A] focus:border-[#7C5CFF] rounded text-[#F1F5F9] outline-none font-mono"
                      placeholder="Enter password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5C6780] hover:text-[#CBD5E1]"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <label className="inline-flex items-center gap-2 text-[#8B96AE] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="rounded border-[#25304A] bg-[#0B0E16] accent-[#7C5CFF]"
                    />
                    Remember me
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotMode(true);
                      setError(null);
                    }}
                    className="text-[#22D3EE] hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-medium text-white bg-[#7C5CFF] hover:bg-[#6B48FF] rounded transition-colors"
                >
                  Sign In to Research Terminal
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </form>

              <div className="my-5 flex items-center gap-3 text-[11px] text-[#5C6780]">
                <span className="h-px flex-1 bg-[#1E2538]" />
                <span>or</span>
                <span className="h-px flex-1 bg-[#1E2538]" />
              </div>

              <button
                type="button"
                onClick={handleDemoAccess}
                className="w-full py-2.5 text-xs font-medium text-[#E2E8F0] bg-[#141824] hover:bg-[#1E2538] border border-[#2B344D] rounded transition-colors"
              >
                Continue with Demo Access (Local Research Session)
              </button>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
