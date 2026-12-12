import React, { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import {
  downloadTextFile,
  formatDateShort,
  formatDateTime,
  formatRand,
} from '../services/verificationService';
import { AuditLog, MonthlyRun } from '../types/nsfas';

interface AuditReportsPanelProps {
  logs: AuditLog[];
  runs: MonthlyRun[];
}

export const AuditReportsPanel: React.FC<AuditReportsPanelProps> = ({ logs, runs }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');

  const uniqueActions = useMemo(
    () => Array.from(new Set(logs.map((l) => l.action))),
    [logs],
  );

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((l) => {
      if (actionFilter !== 'ALL' && l.action !== actionFilter) return false;
      if (!q) return true;
      return (
        l.userName.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q) ||
        l.runMonth.toLowerCase().includes(q)
      );
    });
  }, [logs, searchQuery, actionFilter]);

  const ytdDisbursed = useMemo(
    () =>
      runs.reduce(
        (sum, r) => sum + (r.status === 'RELEASED' ? r.summaryStats.totalToRelease : 0),
        0,
      ),
    [runs],
  );

  const handleExportAuditCsv = () => {
    const headers = ['LogID', 'Timestamp', 'User', 'Role', 'RunMonth', 'Action', 'Details'];
    const rows = filteredLogs.map((l) =>
      [
        l.logId,
        l.loggedAt,
        `"${l.userName}"`,
        `"${l.userRole}"`,
        `"${l.runMonth}"`,
        l.action,
        `"${l.details.replace(/"/g, '""')}"`,
      ].join(','),
    );
    downloadTextFile('DUT_NSFAS_Audit_Trail.csv', [headers.join(','), ...rows].join('\n'));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Audit Trail & Year-to-Date Reports
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Immutable operational history (FR10, BR9) and monthly disbursement ledger
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportAuditCsv}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export Audit Log CSV</span>
        </button>
      </div>

      {/* Monthly & Year-to-Date Summary Report */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-2 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Monthly & Year-to-Date Disbursement Summary
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              2026 academic cycle run history and compliance tracking
            </p>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-slate-500">YTD Released Total</div>
            <div className="font-mono text-base font-bold text-[#1B365D] tabular-nums">
              {formatRand(ytdDisbursed)}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                <th className="px-4 py-3 font-semibold">Monthly Run</th>
                <th className="px-4 py-3 font-semibold">Due Date (BR1)</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Checked</th>
                <th className="px-4 py-3 text-right font-semibold">Eligible</th>
                <th className="px-4 py-3 text-right font-semibold">Flagged</th>
                <th className="px-4 py-3 text-right font-semibold">Total Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {runs.map((r) => (
                <tr key={r.runId} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-semibold text-slate-900">{r.runMonth}</td>
                  <td className="px-4 py-3 font-mono text-slate-600 tabular-nums">
                    {formatDateShort(r.dueDate)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`font-medium ${
                        r.status === 'RELEASED' ? 'text-[#15803D]' : 'text-[#1B365D]'
                      }`}
                    >
                      {r.status.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-slate-700 tabular-nums">
                    {r.summaryStats.checked.toLocaleString('en-ZA')}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-medium text-[#15803D] tabular-nums">
                    {r.summaryStats.eligible.toLocaleString('en-ZA')}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-[#B91C1C] tabular-nums">
                    {r.summaryStats.flagged.toLocaleString('en-ZA')}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                    {formatRand(r.summaryStats.totalToRelease)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Immutable Audit Trail Table */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              System Audit Log ({filteredLogs.length})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Every import, clearance, verification run, rate edit, sign-off, and release is recorded
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search user, action, or details..."
                className="w-56 rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-[#1B365D] focus:outline-none"
              />
            </div>
            <select
              aria-label="Filter by audit action"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-[#1B365D] focus:outline-none"
            >
              <option value="ALL">All Actions</option>
              {uniqueActions.map((act) => (
                <option key={act} value={act}>
                  {act}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                <th className="px-4 py-3 font-semibold">Timestamp</th>
                <th className="px-4 py-3 font-semibold">Staff Member</th>
                <th className="px-4 py-3 font-semibold">Run</th>
                <th className="px-4 py-3 font-semibold">Action</th>
                <th className="px-4 py-3 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.map((log) => (
                <tr key={log.logId} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 font-mono text-slate-500 whitespace-nowrap tabular-nums">
                    {formatDateTime(log.loggedAt)}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <div className="font-medium text-slate-900">{log.userName}</div>
                    <div className="text-[11px] text-slate-500">{log.userRole}</div>
                  </td>
                  <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">
                    {log.runMonth}
                  </td>
                  <td className="px-4 py-2.5 font-mono font-medium text-[#1B365D] whitespace-nowrap">
                    {log.action}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
