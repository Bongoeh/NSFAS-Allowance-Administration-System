import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  Play,
  Search,
  ShieldCheck,
} from 'lucide-react';
import {
  formatDateTime,
  formatRand,
  getGroupLabel,
} from '../services/verificationService';
import {
  MonthlyRun,
  SystemUser,
  VerificationResult,
} from '../types/nsfas';

interface VerificationPanelProps {
  activeRun: MonthlyRun;
  results: VerificationResult[];
  currentUser: SystemUser;
  lastDurationMs: number | null;
  onRunVerification: () => void;
  onClearStudentException: (studentNo: string, reason: string) => void;
  onRevokeClearance: (studentNo: string) => void;
  onStage1SignOff: (decision: 'APPROVED' | 'REJECTED', notes: string) => void;
  onStage2SignOff: (decision: 'APPROVED' | 'REJECTED', notes: string) => void;
  onGoToPayment: () => void;
}

const PAGE_SIZE = 20;

export const VerificationPanel: React.FC<VerificationPanelProps> = ({
  activeRun,
  results,
  currentUser,
  lastDurationMs,
  onRunVerification,
  onClearStudentException,
  onRevokeClearance,
  onStage1SignOff,
  onStage2SignOff,
  onGoToPayment,
}) => {
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ELIGIBLE' | 'FLAGGED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [clearingStudent, setClearingStudent] = useState<VerificationResult | null>(null);
  const [clearReason, setClearReason] = useState('');
  const [stage1Notes, setStage1Notes] = useState('Checked flagged records and verified registration status.');
  const [stage2Notes, setStage2Notes] = useState('Secondary verification completed. Approved for Finance release.');

  const isHistorical = Boolean(activeRun.isHistoricalSummary);
  const isReleased = activeRun.status === 'RELEASED';

  const eligibleCount = useMemo(
    () => results.filter((r) => r.status === 'ELIGIBLE').length,
    [results],
  );
  const flaggedCount = useMemo(
    () => results.filter((r) => r.status === 'FLAGGED').length,
    [results],
  );
  const totalEligibleAmount = useMemo(
    () => results.reduce((sum, r) => sum + (r.status === 'ELIGIBLE' ? r.amount : 0), 0),
    [results],
  );

  const filteredResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return results.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.studentNo.toLowerCase().includes(q) ||
        r.studentName.toLowerCase().includes(q) ||
        r.issues.some((i) => i.toLowerCase().includes(q))
      );
    });
  }, [results, statusFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredResults.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedResults = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredResults.slice(start, start + PAGE_SIZE);
  }, [filteredResults, safePage]);

  const stage1Approved = activeRun.signOffStage1?.decision === 'APPROVED';
  const stage2Approved = activeRun.signOffStage2?.decision === 'APPROVED';

  const canSignStage1 =
    !isHistorical &&
    !isReleased &&
    results.length > 0 &&
    currentUser.role === 'VERIFIER_1';

  const isSameAsVerifier1 =
    Boolean(activeRun.signOffStage1) &&
    activeRun.signOffStage1?.userId === currentUser.userId;

  const canSignStage2 =
    !isHistorical &&
    !isReleased &&
    stage1Approved &&
    currentUser.role === 'VERIFIER_2' &&
    !isSameAsVerifier1;

  const handleConfirmClear = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clearingStudent || !clearReason.trim()) return;
    onClearStudentException(clearingStudent.studentNo, clearReason.trim());
    setClearingStudent(null);
    setClearReason('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Automated Verification & Two-Stage Sign-Off
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>{activeRun.runMonth}</span>
            <span aria-hidden="true">·</span>
            <span>7 NSFAS policy & source-list checks (FR4, FR5, BR2–BR8)</span>
            {lastDurationMs !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-slate-700 tabular-nums">
                  Evaluated in {lastDurationMs.toFixed(1)} ms
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!isHistorical && !isReleased && (
            <button
              type="button"
              onClick={onRunVerification}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1B365D] px-4 py-2 text-sm font-medium text-white hover:bg-[#142947] whitespace-nowrap shrink-0"
            >
              <Play className="h-4 w-4" />
              <span>{results.length > 0 ? 'Re-Run Verification' : 'Run Verification'}</span>
            </button>
          )}
          {stage2Approved && (
            <button
              type="button"
              onClick={onGoToPayment}
              className="inline-flex items-center gap-2 rounded-lg border border-[#15803D] bg-[#F0FDF4] px-4 py-2 text-sm font-medium text-[#15803D] hover:bg-[#DCFCE7] whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Proceed to Payment Run</span>
            </button>
          )}
        </div>
      </div>

      {/* Two-Stage Governance Console (FR7, BR7, BR8) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Stage 1 · Verifier 1 Sign-Off
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Funding team member reviews flagged records and certifies first verification
              </p>
            </div>
            {activeRun.signOffStage1 ? (
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  stage1Approved ? 'text-[#15803D]' : 'text-[#B91C1C]'
                }`}
              >
                {stage1Approved ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <AlertTriangle className="h-4 w-4" />
                )}
                {activeRun.signOffStage1.decision}
              </span>
            ) : (
              <span className="text-xs font-medium text-[#B45309]">Pending</span>
            )}
          </div>

          {activeRun.signOffStage1 && (
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
              <div className="font-medium text-slate-900">
                Signed by {activeRun.signOffStage1.userName} ·{' '}
                <span className="font-mono text-slate-500">
                  {formatDateTime(activeRun.signOffStage1.signedAt)}
                </span>
              </div>
              <p className="mt-1 text-slate-600">{activeRun.signOffStage1.notes}</p>
            </div>
          )}

          {!isHistorical && !isReleased && (
            <div className="mt-4 space-y-3">
              <textarea
                rows={2}
                value={stage1Notes}
                onChange={(e) => setStage1Notes(e.target.value)}
                disabled={!canSignStage1}
                placeholder="Stage 1 verification notes..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-[#1B365D] focus:outline-none disabled:bg-slate-50"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                {currentUser.role !== 'VERIFIER_1' ? (
                  <span className="text-xs text-slate-500">
                    Switch active staff session to <strong>Verifier 1 (Lindani Nkosi)</strong> to sign off Stage 1.
                  </span>
                ) : results.length === 0 ? (
                  <span className="text-xs text-slate-500">
                    Run automated verification before signing off.
                  </span>
                ) : (
                  <span className="text-xs text-slate-500">
                    Signed-in as {currentUser.name}
                  </span>
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!canSignStage1}
                    onClick={() => onStage1SignOff('REJECTED', stage1Notes)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-40"
                  >
                    Return for Review
                  </button>
                  <button
                    type="button"
                    disabled={!canSignStage1}
                    onClick={() => onStage1SignOff('APPROVED', stage1Notes)}
                    className="rounded-lg bg-[#1B365D] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#142947] disabled:opacity-40"
                  >
                    Approve Stage 1
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Stage 2 · Senior Verifier Approval (BR8)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Independent second verifier required before Finance payment generation (BR7, BR8)
              </p>
            </div>
            {activeRun.signOffStage2 ? (
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  stage2Approved ? 'text-[#15803D]' : 'text-[#B91C1C]'
                }`}
              >
                {stage2Approved ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <AlertTriangle className="h-4 w-4" />
                )}
                {activeRun.signOffStage2.decision}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                {!stage1Approved && <Lock className="h-3.5 w-3.5" />}
                {stage1Approved ? 'Ready for Stage 2' : 'Locked'}
              </span>
            )}
          </div>

          {activeRun.signOffStage2 && (
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
              <div className="font-medium text-slate-900">
                Signed by {activeRun.signOffStage2.userName} ·{' '}
                <span className="font-mono text-slate-500">
                  {formatDateTime(activeRun.signOffStage2.signedAt)}
                </span>
              </div>
              <p className="mt-1 text-slate-600">{activeRun.signOffStage2.notes}</p>
            </div>
          )}

          {!isHistorical && !isReleased && (
            <div className="mt-4 space-y-3">
              <textarea
                rows={2}
                value={stage2Notes}
                onChange={(e) => setStage2Notes(e.target.value)}
                disabled={!canSignStage2}
                placeholder="Stage 2 final approval notes..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-[#1B365D] focus:outline-none disabled:bg-slate-50"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                {!stage1Approved ? (
                  <span className="text-xs text-slate-500">
                    Waiting for Stage 1 approval first.
                  </span>
                ) : isSameAsVerifier1 ? (
                  <span className="text-xs font-medium text-[#B91C1C]">
                    BR8 enforced: Stage 2 cannot be signed by the same person as Stage 1.
                  </span>
                ) : currentUser.role !== 'VERIFIER_2' ? (
                  <span className="text-xs text-slate-500">
                    Switch active staff session to <strong>Senior Verifier (Nomsa Khumalo)</strong> to approve Stage 2.
                  </span>
                ) : (
                  <span className="text-xs text-slate-500">
                    Independent reviewer: {currentUser.name}
                  </span>
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!canSignStage2}
                    onClick={() => onStage2SignOff('REJECTED', stage2Notes)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-40"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    disabled={!canSignStage2}
                    onClick={() => onStage2SignOff('APPROVED', stage2Notes)}
                    className="rounded-lg bg-[#1B365D] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#142947] disabled:opacity-40"
                  >
                    Approve Stage 2
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Verification Results Table */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-4 border-b border-slate-200 px-6 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(
                [
                  { id: 'ALL', label: `All (${results.length.toLocaleString('en-ZA')})` },
                  { id: 'ELIGIBLE', label: `Eligible (${eligibleCount.toLocaleString('en-ZA')})` },
                  { id: 'FLAGGED', label: `Flagged (${flaggedCount.toLocaleString('en-ZA')})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setStatusFilter(tab.id);
                    setPage(1);
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    statusFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {results.length > 0 && (
              <span className="font-mono text-xs font-medium text-[#1B365D] tabular-nums">
                Eligible Total: {formatRand(totalEligibleAmount)}
              </span>
            )}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search student or failure reason..."
              className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-[#1B365D] focus:outline-none sm:w-64"
            />
          </div>
        </div>

        {isHistorical ? (
          <div className="p-8 text-center text-sm text-slate-600">
            {activeRun.runMonth} is an archived historical run ({activeRun.summaryStats.eligible.toLocaleString('en-ZA')} eligible students ·{' '}
            {formatRand(activeRun.summaryStats.totalToRelease)} released on 6 February 2026).
          </div>
        ) : results.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-600">
              No verification checks have been run for {activeRun.runMonth} yet.
            </p>
            <button
              type="button"
              onClick={onRunVerification}
              className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#1B365D] px-4 py-2 text-xs font-medium text-white hover:bg-[#142947]"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Run Verification Now</span>
            </button>
          </div>
        ) : pagedResults.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No verification records match this filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                  <th className="px-4 py-3 font-semibold">Student No</th>
                  <th className="px-4 py-3 font-semibold">Student Name</th>
                  <th className="px-4 py-3 font-semibold">Group</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Check Findings (FR5)</th>
                  <th className="px-4 py-3 text-right font-semibold">Monthly Amount</th>
                  <th className="px-4 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedResults.map((r) => (
                  <tr key={r.resultId} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-mono font-medium text-slate-900 tabular-nums">
                      {r.studentNo}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">
                      {r.studentName}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {getGroupLabel(r.groupId)}
                    </td>
                    <td className="px-4 py-2.5">
                      {r.status === 'ELIGIBLE' ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#15803D]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Eligible</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#B91C1C]">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span>Flagged</span>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      {r.issues.length === 0 ? (
                        <span className="text-slate-500">Passed all 7 checks</span>
                      ) : (
                        <div className="space-y-0.5">
                          <div className="text-[#B91C1C]">{r.issues.join(' · ')}</div>
                          {r.clearedOverride && (
                            <div className="text-[11px] font-medium text-[#15803D]">
                              Cleared by {r.clearedOverride.clearedBy}: {r.clearedOverride.reason}
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-medium text-slate-900 tabular-nums">
                      {formatRand(r.amount)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {!isReleased && r.status === 'FLAGGED' && r.groupId !== 'INVALID_BOTH' && (
                        <button
                          type="button"
                          onClick={() => {
                            setClearingStudent(r);
                            setClearReason('');
                          }}
                          className="font-medium text-[#1B365D] hover:underline whitespace-nowrap"
                        >
                          Clear Hold
                        </button>
                      )}
                      {!isReleased && r.clearedOverride && (
                        <button
                          type="button"
                          onClick={() => onRevokeClearance(r.studentNo)}
                          className="font-medium text-slate-500 hover:text-[#B91C1C] hover:underline whitespace-nowrap"
                        >
                          Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {results.length > 0 && !isHistorical && (
          <div className="flex items-center justify-between border-t border-slate-200 px-6 py-3 text-xs text-slate-600">
            <span className="tabular-nums">
              Showing {(safePage - 1) * PAGE_SIZE + (pagedResults.length > 0 ? 1 : 0)}–
              {(safePage - 1) * PAGE_SIZE + pagedResults.length} of{' '}
              {filteredResults.length.toLocaleString('en-ZA')}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Prev</span>
              </button>
              <span className="font-mono tabular-nums">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 hover:bg-slate-50 disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      {clearingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <form
            onSubmit={handleConfirmClear}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg"
          >
            <h3 className="font-display text-base font-semibold text-slate-900">
              Clear Verification Hold (BR4)
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Student: <strong className="font-mono">{clearingStudent.studentNo}</strong> ·{' '}
              {clearingStudent.studentName}
            </p>
            <div className="mt-3 rounded-lg bg-[#FEF2F2] p-3 text-xs text-[#B91C1C]">
              {clearingStudent.issues.join(' · ')}
            </div>
            <div className="mt-4">
              <label htmlFor="clear-reason" className="block text-xs font-medium text-slate-700">
                Mandatory Audit Justification
              </label>
              <textarea
                id="clear-reason"
                required
                rows={3}
                value={clearReason}
                onChange={(e) => setClearReason(e.target.value)}
                placeholder="e.g. Confirmed updated registration clearance memo from Ms Ngubelanga..."
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-[#1B365D] focus:outline-none"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setClearingStudent(null)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1B365D] px-4 py-2 text-xs font-medium text-white hover:bg-[#142947]"
              >
                Confirm Clearance
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
