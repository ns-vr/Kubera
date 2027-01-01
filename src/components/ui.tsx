/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Info, X, AlertTriangle, CheckCircle2, AlertCircle } from 'lucide-react';

export function KuberaLogo({ size = 24, showWordmark = true }: { size?: number; showWordmark?: boolean }) {
  return (
    <div className="inline-flex items-center gap-2.5 shrink-0 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="kuberaGrad" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7C5CFF" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
        </defs>
        <polygon
          points="16,2 28,9 28,23 16,30 4,23 4,9"
          stroke="url(#kuberaGrad)"
          strokeWidth="1.75"
          fill="#0D111A"
        />
        <path
          d="M16 7.5L23.5 12V20L16 24.5L8.5 20V12L16 7.5Z"
          stroke="#7C5CFF"
          strokeOpacity="0.6"
          strokeWidth="1.1"
        />
        <circle cx="16" cy="16" r="2.75" fill="#22D3EE" />
        <line x1="16" y1="2" x2="16" y2="13" stroke="#22D3EE" strokeWidth="1" strokeOpacity="0.65" />
        <line x1="28" y1="23" x2="18.3" y2="17.4" stroke="#7C5CFF" strokeWidth="1" strokeOpacity="0.7" />
        <line x1="4" y1="23" x2="13.7" y2="17.4" stroke="#7C5CFF" strokeWidth="1" strokeOpacity="0.7" />
      </svg>
      {showWordmark && (
        <span className="text-[15px] font-semibold tracking-[0.14em] text-[#F1F5F9] whitespace-nowrap shrink-0">
          KUBERA
        </span>
      )}
    </div>
  );
}

export function ParamTooltip({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex items-center ml-1.5 align-middle">
      <button
        type="button"
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((v) => !v)}
        aria-label={text}
        className="text-[#5C6780] hover:text-[#22D3EE] transition-colors focus:outline-none"
      >
        <Info className="w-3.5 h-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2 w-60 px-2.5 py-2 text-[11px] leading-snug text-[#E2E8F0] bg-[#0B0E16] border border-[#2B344D] rounded-md shadow-xl pointer-events-none"
        >
          {text}
        </span>
      )}
    </span>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-md bg-[#121622] border border-[#2B344D] rounded-lg p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className={`w-5 h-5 shrink-0 mt-0.5 ${danger ? 'text-[#E11D48]' : 'text-[#F59E0B]'}`} />
            <div>
              <h3 className="text-sm font-semibold text-[#F1F5F9]">{title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#8B96AE]">{message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="text-[#5C6780] hover:text-[#F1F5F9] transition-colors"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-1.5 text-xs font-medium text-[#CBD5E1] bg-[#1A2030] border border-[#2B344D] rounded hover:bg-[#232B40] transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-3.5 py-1.5 text-xs font-medium text-white rounded transition-colors ${
              danger
                ? 'bg-[#E11D48] hover:bg-[#BE123C]'
                : 'bg-[#7C5CFF] hover:bg-[#6D4CFF]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export interface ToastNotice {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastNotice[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((t) => {
        const borderClass =
          t.type === 'success'
            ? 'border-[#10B981]/50'
            : t.type === 'error'
            ? 'border-[#E11D48]/50'
            : t.type === 'warning'
            ? 'border-[#F59E0B]/50'
            : 'border-[#7C5CFF]/50';
        const Icon =
          t.type === 'success'
            ? CheckCircle2
            : t.type === 'error'
            ? AlertCircle
            : t.type === 'warning'
            ? AlertTriangle
            : Info;
        const iconColor =
          t.type === 'success'
            ? 'text-[#10B981]'
            : t.type === 'error'
            ? 'text-[#E11D48]'
            : t.type === 'warning'
            ? 'text-[#F59E0B]'
            : 'text-[#22D3EE]';
        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-2.5 px-3.5 py-2.5 bg-[#10131B] border ${borderClass} rounded-md shadow-2xl text-xs text-[#E2E8F0]`}
          >
            <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} />
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="text-[#5C6780] hover:text-[#F1F5F9] shrink-0"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function formatMoneyM(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1000) return `${sign}$${(abs / 1000).toFixed(2)}B`;
  return `${sign}$${abs.toFixed(1)}M`;
}
