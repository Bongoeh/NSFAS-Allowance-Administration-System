import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileSpreadsheet,
  Lock,
  Send,
} from 'lucide-react';
import {
  buildPaymentCsvText,
  downloadPaymentExcel,
  downloadTextFile,
  formatDateShort,
  formatDateTime,
  formatRand,
  getGroupLabel,
} from '../services/verificationService';
import { MonthlyRun, SystemUser } from '../types/nsfas';

interface PaymentPanelProps {
  activeRun: MonthlyRun;
  currentUser: SystemUser;
  onGenerateBatch: () => void;
  onReleaseBatch: () => void;
}

const PAGE_SIZE = 20;

export const PaymentPanel: React.FC<PaymentPanelProps> = ({
  activeRun,
  currentUser,
  onGenerateBatch,
  onReleaseBatch,
}) => {
  const [page, setPage] = useState(1);
  const [copied, setCopied] = useState(false);

  const stage1Approved = activeRun.signOffStage1?.decision === 'APPROVED';
  const stage2Approved = activeRun.signOffStage2?.decision === 'APPROVED';
  const gateOpen = stage1Approved && stage2Approved;
  const batch = activeRun.paymentBatch;
  const isReleased = activeRun.status === 'RELEASED';

  const lines = batch?.lines ?? [];
  const totalPages = Math.max(1, Math.ceil(lines.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedLines = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return lines.slice(start, start + PAGE_SIZE);
  }, [lines, safePage]);

  const handleCopyCsv = async () => {
    if (!batch) return;
    const csv = buildPaymentCsvText(batch);
    try {
      await navigator.clipboard.writeText(csv);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      downloadTextFile(`DUT_NSFAS_Payment_${activeRun.runMonth.replace(/\s+/g, '_')}.csv`, csv);
    }
  };

  const handleDownloadCsv = () => {
    if (!batch) return;
    const csv = buildPaymentCsvText(batch);
    downloadTextFile(`DUT_NSFAS_Payment_${activeRun.runMonth.replace(/\s+/g, '_')}.csv`, csv);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Payment Batch & Finance Disbursement
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>{activeRun.runMonth}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Target Release: On or before {formatDateShort(activeRun.dueDate)} (BR1)
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {gateOpen && !isReleased && (
            <button
              type="button"
              onClick={onGenerateBatch}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#1B365D]" />
              <span>{batch ? 'Regenerate Payment File' : 'Generate Payment File'}</span>
            </button>
          )}

          {batch && lines.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleCopyCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#15803D]" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied CSV' : 'Copy Payment File'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download CSV</span>
              </button>
              <button
                type="button"
                onClick={() => downloadPaymentExcel(batch, activeRun.runMonth)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export Excel (.xlsx)</span>
              </button>
            </>
          )}

          {gateOpen && batch && !isReleased && (
            <button
              type="button"
              disabled={currentUser.role !== 'FINANCE_OFFICER'}
              onClick={onReleaseBatch}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B365D] px-4 py-2 text-xs font-medium text-white hover:bg-[#142947] disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Release Allowances</span>
            </button>
          )}
        </div>
      </div>

      {!gateOpen ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
            <Lock className="h-5 w-5" />
          </div>
          <h2 className="mt-4 font-display text-base font-semibold text-slate-900">
            Payment Generation Locked (BR7)
          </h2>
          <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-slate-600">
            Nothing can be submitted to Finance until both Stage 1 (Verifier 1) and Stage 2
            (Senior Verifier 2) approvals are complete.
          </p>
          <div className="mt-4 flex justify-center gap-6 text-xs">
            <span className={stage1Approved ? 'font-medium text-[#15803D]' : 'text-slate-500'}>
              Stage 1: {stage1Approved ? `Approved by ${activeRun.signOffStage1?.userName}` : 'Pending'}
            </span>
            <span className={stage2Approved ? 'font-medium text-[#15803D]' : 'text-slate-500'}>
              Stage 2: {stage2Approved ? `Approved by ${activeRun.signOffStage2?.userName}` : 'Pending'}
            </span>
          </div>
        </div>
      ) : (
        <>
          {!isReleased && currentUser.role !== 'FINANCE_OFFICER' && (
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
              Both verification stages are approved. Switch the active staff session to{' '}
              <strong className="text-slate-900">Finance Officer (Thabo Mokoena)</strong> in the sidebar to execute final disbursement release.
            </div>
          )}

          {isReleased && batch && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-5 py-4 text-xs text-[#15803D]">
              <div className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Batch {batch.batchId} released by {batch.releasedBy} on{' '}
                  {formatDateTime(batch.releasedDate ?? '')}. Run closed and archived to audit trail.
                </span>
              </div>
            </div>
          )}

          {batch && (
            <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
              <div className="p-5">
                <div className="text-xs font-medium text-slate-500">Batch Reference</div>
                <div className="mt-2 font-mono text-lg font-semibold text-slate-900">
                  {batch.batchId}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  Generated {formatDateShort(batch.generatedAt)}
                </div>
              </div>

              <div className="p-5">
                <div className="text-xs font-medium text-slate-500">Total Paid Students</div>
                <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                  {batch.totalStudents.toLocaleString('en-ZA')}
                </div>
                <div className="mt-1 text-xs text-slate-500">Eligible & dual-verified</div>
              </div>

              <div className="p-5">
                <div className="text-xs font-medium text-slate-500">Total Batch Amount</div>
                <div className="mt-2 font-mono text-2xl font-semibold text-[#1B365D] tabular-nums">
                  {formatRand(batch.totalAmount)}
                </div>
                <div className="mt-1 text-xs text-slate-500">Approved disbursement</div>
              </div>

              <div className="p-5">
                <div className="text-xs font-medium text-slate-500">Disbursement Status</div>
                <div
                  className={`mt-2 text-lg font-semibold ${
                    isReleased ? 'text-[#15803D]' : 'text-[#B45309]'
                  }`}
                >
                  {isReleased ? 'Released' : 'Ready for Finance'}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {isReleased ? `By ${batch.releasedBy}` : 'Awaiting Finance release'}
                </div>
              </div>
            </div>
          )}

          {batch && lines.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-6 py-4">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Payment Lines ({lines.length.toLocaleString('en-ZA')})
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Individual student payout breakdown submitted to Finance
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                      <th className="px-4 py-3 font-semibold">Student No</th>
                      <th className="px-4 py-3 font-semibold">Student Name</th>
                      <th className="px-4 py-3 font-semibold">Group</th>
                      <th className="px-4 py-3 text-right font-semibold">Living</th>
                      <th className="px-4 py-3 text-right font-semibold">Materials</th>
                      <th className="px-4 py-3 text-right font-semibold">Accomm.</th>
                      <th className="px-4 py-3 text-right font-semibold">Transport</th>
                      <th className="px-4 py-3 text-right font-semibold">Total Payout</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedLines.map((line) => (
                      <tr key={line.lineId} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-mono font-medium text-slate-900 tabular-nums">
                          {line.studentNo}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-900">
                          {line.studentName}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">
                          {getGroupLabel(line.groupId)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-600 tabular-nums">
                          {formatRand(line.livingAmount)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-600 tabular-nums">
                          {formatRand(line.learningMaterialsAmount)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-600 tabular-nums">
                          {formatRand(line.accommodationAmount)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-600 tabular-nums">
                          {formatRand(line.transportAmount)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                          {formatRand(line.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between border-t border-slate-200 px-6 py-3 text-xs text-slate-600">
                <span className="tabular-nums">
                  Showing {(safePage - 1) * PAGE_SIZE + 1}–
                  {(safePage - 1) * PAGE_SIZE + pagedLines.length} of{' '}
                  {lines.length.toLocaleString('en-ZA')}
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
            </section>
          )}
        </>
      )}
    </div>
  );
};
