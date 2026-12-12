import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Circle,
  Plus,
} from 'lucide-react';
import { formatDateShort, formatRand } from '../services/verificationService';
import {
  ActiveTab,
  MonthlyRun,
  VerificationResult,
} from '../types/nsfas';

interface OverviewPanelProps {
  runs: MonthlyRun[];
  activeRun: MonthlyRun;
  onSelectRun: (runId: string) => void;
  onCreateRun: (runMonth: string, dueDate: string) => void;
  results: VerificationResult[];
  studentCount: number;
  onNavigate: (tab: ActiveTab) => void;
  onRunVerification: () => void;
}

export const OverviewPanel: React.FC<OverviewPanelProps> = ({
  runs,
  activeRun,
  onSelectRun,
  onCreateRun,
  results,
  studentCount,
  onNavigate,
  onRunVerification,
}) => {
  const [showNewRunForm, setShowNewRunForm] = useState(false);
  const [newMonth, setNewMonth] = useState('April 2026');
  const [newDueDate, setNewDueDate] = useState('2026-04-07');

  const isHistorical = Boolean(activeRun.isHistoricalSummary);
  const checked = isHistorical
    ? activeRun.summaryStats.checked
    : results.length > 0
      ? results.length
      : studentCount;
  const eligible = isHistorical
    ? activeRun.summaryStats.eligible
    : results.filter((r) => r.status === 'ELIGIBLE').length;
  const flagged = isHistorical
    ? activeRun.summaryStats.flagged
    : results.filter((r) => r.status === 'FLAGGED').length;
  const totalRelease = isHistorical
    ? activeRun.summaryStats.totalToRelease
    : results.reduce((sum, r) => sum + (r.status === 'ELIGIBLE' ? r.amount : 0), 0);

  const livingResults = results.filter((r) => r.status === 'ELIGIBLE' && r.groupId === 'LIVING');
  const accomResults = results.filter((r) => r.status === 'ELIGIBLE' && r.groupId === 'ACCOM');
  const transportResults = results.filter((r) => r.status === 'ELIGIBLE' && r.groupId === 'TRANSPORT');

  const livingTotal = livingResults.reduce((s, r) => s + r.amount, 0);
  const accomTotal = accomResults.reduce((s, r) => s + r.amount, 0);
  const transportTotal = transportResults.reduce((s, r) => s + r.amount, 0);

  const hasList = (type: string) =>
    activeRun.sourceLists.some((l) => l.listType === type);

  const steps = [
    {
      step: 1,
      title: 'Latest registration received report (Ms Phiri)',
      done: hasList('REGISTRATION_RECEIVED') || isHistorical,
      target: 'data' as ActiveTab,
    },
    {
      step: 2,
      title: 'All registered students list (Mr Sphamandla)',
      done: hasList('ALL_REGISTERED') || isHistorical,
      target: 'data' as ActiveTab,
    },
    {
      step: 3,
      title: 'Double dipping & removed codes list (Ms Ellary)',
      done: hasList('DOUBLE_DIP_REMOVED') || isHistorical,
      target: 'data' as ActiveTab,
    },
    {
      step: 4,
      title: 'Deregistered student list (Ms Ngubelanga)',
      done: hasList('DEREGISTERED') || isHistorical,
      target: 'data' as ActiveTab,
    },
    {
      step: 5,
      title: 'Paid-to-date report & latest funded list (NSFAS)',
      done: (hasList('PAID_TO_DATE') && hasList('FUNDED_LIST')) || isHistorical,
      target: 'data' as ActiveTab,
    },
    {
      step: 6,
      title: 'Run automated verification & separate flagged records',
      done: results.length > 0 || isHistorical,
      target: 'verification' as ActiveTab,
    },
    {
      step: 7,
      title: 'Stage 1 verification sign-off (Verifier 1)',
      done: activeRun.signOffStage1?.decision === 'APPROVED',
      target: 'verification' as ActiveTab,
    },
    {
      step: 8,
      title: 'Stage 2 final approval (Senior Verifier 2)',
      done: activeRun.signOffStage2?.decision === 'APPROVED',
      target: 'verification' as ActiveTab,
    },
    {
      step: 9,
      title: 'Generate payment file & release allowances (by 7th)',
      done: activeRun.status === 'RELEASED',
      target: 'payment' as ActiveTab,
    },
  ];

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMonth.trim() || !newDueDate) return;
    onCreateRun(newMonth.trim(), newDueDate);
    setShowNewRunForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 text-balance">
            {activeRun.runMonth} Allowance Cycle
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>Academic Year {activeRun.academicYear}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              Disbursement Deadline: {formatDateShort(activeRun.dueDate)} (BR1)
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-slate-700">
              Status: {activeRun.status.replace(/_/g, ' ')}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Select Monthly Run"
            value={activeRun.runId}
            onChange={(e) => onSelectRun(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 focus:border-[#1B365D] focus:outline-none focus:ring-1 focus:ring-[#1B365D]"
          >
            {runs.map((r) => (
              <option key={r.runId} value={r.runId}>
                {r.runMonth} ({r.status === 'RELEASED' ? 'Released' : 'Active'})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => onNavigate('data')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <span>Add / Import Students</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('rates')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <span>Allowance Rates</span>
          </button>

          <button
            type="button"
            onClick={() => setShowNewRunForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>New Monthly Run</span>
          </button>

          {!isHistorical && (
            <button
              type="button"
              onClick={() => {
                onRunVerification();
                onNavigate('verification');
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1B365D] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#142947] whitespace-nowrap shrink-0"
            >
              <span>Run Verification</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {showNewRunForm && (
        <form
          onSubmit={handleCreateSubmit}
          className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-3 sm:items-end"
        >
          <div>
            <label htmlFor="run-month-input" className="block text-xs font-medium text-slate-600">
              Run Month Label
            </label>
            <input
              id="run-month-input"
              type="text"
              value={newMonth}
              onChange={(e) => setNewMonth(e.target.value)}
              placeholder="e.g. April 2026"
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#1B365D] focus:outline-none"
              required
            />
          </div>
          <div>
            <label htmlFor="run-due-input" className="block text-xs font-medium text-slate-600">
              Release Due Date (On or before 7th · BR1)
            </label>
            <input
              id="run-due-input"
              type="date"
              value={newDueDate}
              onChange={(e) => setNewDueDate(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#1B365D] focus:outline-none"
              required
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="rounded-lg bg-[#1B365D] px-4 py-2 text-sm font-medium text-white hover:bg-[#142947]"
            >
              Create Run
            </button>
            <button
              type="button"
              onClick={() => setShowNewRunForm(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Summary KPI Strip (FR9) */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Checked Students</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {checked.toLocaleString('en-ZA')}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {results.length > 0 || isHistorical ? 'Verification completed' : 'Ready in roster'}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Eligible for Payout</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#15803D] tabular-nums">
            {eligible.toLocaleString('en-ZA')}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {checked > 0 ? `${((eligible / checked) * 100).toFixed(1)}% pass rate` : 'Run checks to evaluate'}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Flagged / Held</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#B91C1C] tabular-nums">
            {flagged.toLocaleString('en-ZA')}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Deregistered, double-dip, or exception
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Total Monthly Release</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#1B365D] tabular-nums">
            {formatRand(totalRelease)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {activeRun.status === 'RELEASED' && activeRun.paymentBatch?.releasedDate
              ? `Released ${formatDateShort(activeRun.paymentBatch.releasedDate)}`
              : 'Pending dual sign-off & finance release'}
          </div>
        </div>
      </div>

      {/* Main 2-column workspace: Operational Checklist + Group Allocation */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Monthly Process Checklist
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Standard DUT & NSFAS verification sequence prior to the 7th release cutoff
              </p>
            </div>
            <span className="font-mono text-xs font-medium text-slate-600 tabular-nums">
              {steps.filter((s) => s.done).length} / {steps.length} complete
            </span>
          </div>

          <div className="mt-4 divide-y divide-slate-100">
            {steps.map((s) => (
              <div
                key={s.step}
                className="flex items-center justify-between gap-4 py-3 text-sm"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {s.done ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803D]" />
                  ) : (
                    <Circle className="h-4 w-4 shrink-0 text-slate-300" />
                  )}
                  <span
                    className={`truncate ${
                      s.done ? 'font-medium text-slate-900' : 'text-slate-600'
                    }`}
                  >
                    {String(s.step).padStart(2, '0')}. {s.title}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(s.target)}
                  className="text-xs font-medium text-[#1B365D] hover:underline whitespace-nowrap shrink-0"
                >
                  {s.done ? 'Review' : 'Open'}
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-6 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Allocation by Allowance Group
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Enforces BR2: transport and accommodation are mutually exclusive
            </p>

            {isHistorical ? (
              <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
                <div className="font-semibold text-slate-900">
                  February 2026 Launch Summary
                </div>
                <p className="mt-1 leading-relaxed">
                  20,400 eligible DUT students received the published living allowance of{' '}
                  <span className="font-mono font-medium text-slate-900">R 1,716.00</span>{' '}
                  on 6 February 2026, totalling{' '}
                  <span className="font-mono font-medium text-slate-900">R 35,006,400.00</span>.
                </p>
              </div>
            ) : results.length === 0 ? (
              <div className="mt-5 rounded-lg border border-dashed border-slate-200 p-5 text-center">
                <p className="text-sm text-slate-600">
                  No verification results calculated for {activeRun.runMonth} yet.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onRunVerification();
                    onNavigate('verification');
                  }}
                  className="mt-3 rounded-lg bg-[#1B365D] px-4 py-2 text-xs font-medium text-white hover:bg-[#142947]"
                >
                  Run Automated Verification
                </button>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                {[
                  {
                    label: 'Living Only',
                    count: livingResults.length,
                    total: livingTotal,
                    color: 'bg-[#1B365D]',
                  },
                  {
                    label: 'Living + Accommodation',
                    count: accomResults.length,
                    total: accomTotal,
                    color: 'bg-[#2E6B62]',
                  },
                  {
                    label: 'Living + Transport',
                    count: transportResults.length,
                    total: transportTotal,
                    color: 'bg-[#4B72B0]',
                  },
                ].map((grp) => {
                  const pct = eligible > 0 ? Math.round((grp.count / eligible) * 100) : 0;
                  return (
                    <div key={grp.label}>
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="font-medium text-slate-800">{grp.label}</span>
                        <span className="font-mono text-slate-600 tabular-nums">
                          {grp.count.toLocaleString('en-ZA')} students · {formatRand(grp.total)}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-sm bg-slate-100">
                        <div
                          className={`h-full ${grp.color}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Sign-Off Governance Gate
            </h2>
            <div className="mt-4 space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <span className="text-slate-600">Stage 1 · Verifier 1</span>
                {activeRun.signOffStage1 ? (
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#15803D]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {activeRun.signOffStage1.userName}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#B45309]">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Awaiting sign-off
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <span className="text-slate-600">Stage 2 · Verifier 2 (BR8)</span>
                {activeRun.signOffStage2 ? (
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#15803D]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {activeRun.signOffStage2.userName}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-500">
                    Pending Stage 1
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-600">Finance Disbursement (BR7)</span>
                {activeRun.status === 'RELEASED' ? (
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#15803D]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Released by {activeRun.paymentBatch?.releasedBy}
                  </span>
                ) : (
                  <span className="font-medium text-slate-500">Locked until Stage 2</span>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
