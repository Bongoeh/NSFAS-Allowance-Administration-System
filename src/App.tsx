import { useEffect, useMemo, useState } from 'react';
import { Menu, RotateCcw } from 'lucide-react';
import { AuditReportsPanel } from './components/AuditReportsPanel';
import { OverviewPanel } from './components/OverviewPanel';
import { PaymentPanel } from './components/PaymentPanel';
import { RatesPanel } from './components/RatesPanel';
import { Sidebar } from './components/Sidebar';
import { SourceListsPanel } from './components/SourceListsPanel';
import { VerificationPanel } from './components/VerificationPanel';
import {
  generateLargeRunStudents,
  INITIAL_ALLOWANCE_RATES,
  INITIAL_AUDIT_LOGS,
  INITIAL_RUNS,
  SAMPLE_STUDENTS,
  SYSTEM_USERS,
} from './data/seedData';
import { VerificationService } from './services/verificationService';
import {
  ActiveTab,
  AllowanceGroupCode,
  AllowanceRate,
  AuditLog,
  MonthlyRun,
  SourceList,
  Student,
  VerificationResult,
} from './types/nsfas';

const STORAGE_KEY = 'dut_nsfas_admin_state_v1';

const TAB_TITLES: Record<ActiveTab, string> = {
  overview: 'Overview & Process',
  data: 'Source Lists & Data',
  verification: 'Verification & Sign-Off',
  payment: 'Payment Batch',
  rates: 'Allowance Rates',
  audit: 'Audit & Reports',
};

interface PersistedState {
  runs: MonthlyRun[];
  activeRunId: string;
  students: Student[];
  rates: AllowanceRate[];
  logs: AuditLog[];
  currentUserId: string;
  resultsByRun: Record<string, VerificationResult[]>;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedState;
      if (parsed && Array.isArray(parsed.runs) && parsed.runs.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fallback to clean seed state
  }
  return {
    runs: INITIAL_RUNS,
    activeRunId: INITIAL_RUNS[0].runId,
    students: SAMPLE_STUDENTS,
    rates: INITIAL_ALLOWANCE_RATES,
    logs: INITIAL_AUDIT_LOGS,
    currentUserId: SYSTEM_USERS[0].userId,
    resultsByRun: {},
  };
}

export default function App() {
  const initial = useMemo(() => loadInitialState(), []);

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [mobileOpen, setMobileOpen] = useState(false);

  const [runs, setRuns] = useState<MonthlyRun[]>(initial.runs);
  const [activeRunId, setActiveRunId] = useState<string>(initial.activeRunId);
  const [students, setStudents] = useState<Student[]>(initial.students);
  const [rates, setRates] = useState<AllowanceRate[]>(initial.rates);
  const [logs, setLogs] = useState<AuditLog[]>(initial.logs);
  const [currentUserId, setCurrentUserId] = useState<string>(initial.currentUserId);
  const [resultsByRun, setResultsByRun] = useState<Record<string, VerificationResult[]>>(
    initial.resultsByRun,
  );
  const [lastDurationMs, setLastDurationMs] = useState<number | null>(null);

  useEffect(() => {
    try {
      // Avoid blowing localStorage 5MB quota if user loaded the 20,400-student benchmark
      const shouldPersistFullStudents = students.length <= 1000;
      const payload: PersistedState = {
        runs: runs.map((r) => ({
          ...r,
          paymentBatch:
            r.paymentBatch && r.paymentBatch.lines.length > 1000
              ? { ...r.paymentBatch, lines: [] }
              : r.paymentBatch,
        })),
        activeRunId,
        students: shouldPersistFullStudents ? students : SAMPLE_STUDENTS,
        rates,
        logs: logs.slice(0, 250),
        currentUserId,
        resultsByRun: shouldPersistFullStudents ? resultsByRun : {},
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [runs, activeRunId, students, rates, logs, currentUserId, resultsByRun]);

  const currentUser =
    SYSTEM_USERS.find((u) => u.userId === currentUserId) ?? SYSTEM_USERS[0];
  const activeRun = runs.find((r) => r.runId === activeRunId) ?? runs[0];
  const activeResults = resultsByRun[activeRun.runId] ?? [];

  const appendAudit = (action: string, details: string, targetRun = activeRun) => {
    const entry: AuditLog = {
      logId: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId: currentUser.userId,
      userName: currentUser.name,
      userRole:
        currentUser.role === 'VERIFIER_1'
          ? 'Verifier 1'
          : currentUser.role === 'VERIFIER_2'
            ? 'Verifier 2'
            : currentUser.role === 'FINANCE_OFFICER'
              ? 'Finance Officer'
              : 'System Admin',
      runId: targetRun.runId,
      runMonth: targetRun.runMonth,
      action,
      details,
      loggedAt: new Date().toISOString(),
    };
    setLogs((prev) => [entry, ...prev]);
  };

  const updateActiveRun = (updater: (run: MonthlyRun) => MonthlyRun) => {
    setRuns((prev) =>
      prev.map((r) => (r.runId === activeRun.runId ? updater(r) : r)),
    );
  };

  const handleCreateRun = (runMonth: string, dueDate: string) => {
    const newRun: MonthlyRun = {
      runId: `run-${Date.now()}`,
      runMonth,
      academicYear: Number(dueDate.slice(0, 4)) || 2026,
      dueDate,
      status: 'DRAFT',
      summaryStats: {
        checked: 0,
        eligible: 0,
        flagged: 0,
        totalToRelease: 0,
      },
      sourceLists: [],
    };
    setRuns((prev) => [newRun, ...prev]);
    setActiveRunId(newRun.runId);
    appendAudit(
      'MONTHLY_RUN_CREATED',
      `Created monthly allowance run for ${runMonth} (due ${dueDate}).`,
      newRun,
    );
  };

  const runVerificationForStudents = (
    studentList: Student[],
    activeRates = rates,
    reason = 'Executed automated 7-point NSFAS verification checks.',
  ) => {
    if (activeRun.isHistoricalSummary || activeRun.status === 'RELEASED') return;
    const t0 = performance.now();
    const computed = VerificationService.runChecks(
      studentList,
      activeRates,
      activeRun.runId,
    );
    const t1 = performance.now();
    setLastDurationMs(t1 - t0);

    const eligible = computed.filter((r) => r.status === 'ELIGIBLE');
    const flagged = computed.filter((r) => r.status === 'FLAGGED');
    const totalToRelease = eligible.reduce((s, r) => s + r.amount, 0);

    setResultsByRun((prev) => ({ ...prev, [activeRun.runId]: computed }));
    updateActiveRun((run) => ({
      ...run,
      status: 'VERIFIED',
      verificationTimestamp: new Date().toISOString(),
      signOffStage1: undefined,
      signOffStage2: undefined,
      paymentBatch: undefined,
      summaryStats: {
        checked: computed.length,
        eligible: eligible.length,
        flagged: flagged.length,
        totalToRelease,
      },
    }));

    appendAudit(
      'VERIFICATION_RUN',
      `${reason} Checked ${computed.length.toLocaleString('en-ZA')} students: ${eligible.length.toLocaleString('en-ZA')} eligible, ${flagged.length.toLocaleString('en-ZA')} flagged.`,
    );
  };

  const handleUpdateStudents = (
    nextStudents: Student[],
    logAction: string,
    logDetails: string,
  ) => {
    setStudents(nextStudents);
    appendAudit(logAction, logDetails);
    if (resultsByRun[activeRun.runId]?.length) {
      runVerificationForStudents(
        nextStudents,
        rates,
        'Re-ran verification automatically after roster update.',
      );
    }
  };

  const handleRecordSourceList = (list: SourceList) => {
    updateActiveRun((run) => ({
      ...run,
      sourceLists: [...run.sourceLists, list],
    }));
  };

  const handleLoadSampleData = () => {
    setStudents(SAMPLE_STUDENTS);
    appendAudit(
      'SAMPLE_DATA_LOADED',
      `Loaded standard DUT sample dataset (${SAMPLE_STUDENTS.length} student records).`,
    );
    setResultsByRun((prev) => ({ ...prev, [activeRun.runId]: [] }));
    updateActiveRun((run) => ({
      ...run,
      status: 'DRAFT',
      signOffStage1: undefined,
      signOffStage2: undefined,
      paymentBatch: undefined,
      summaryStats: { checked: 0, eligible: 0, flagged: 0, totalToRelease: 0 },
    }));
  };

  const handleLoadBenchmarkData = () => {
    const benchmark = generateLargeRunStudents(20400);
    setStudents(benchmark);
    appendAudit(
      'BENCHMARK_20400_LOADED',
      'Loaded 20,400-student performance benchmark dataset matching DUT scale.',
    );
    runVerificationForStudents(
      benchmark,
      rates,
      'Executed 20,400-student benchmark verification.',
    );
  };

  const handleChangeStudentGroup = (studentNo: string, newGroup: AllowanceGroupCode) => {
    const next = students.map((s) =>
      s.studentNo === studentNo ? { ...s, groupId: newGroup } : s,
    );
    setStudents(next);
    appendAudit(
      'GROUP_UPDATED',
      `Updated allowance group for student ${studentNo} to ${newGroup}.`,
    );
    if (resultsByRun[activeRun.runId]?.length) {
      runVerificationForStudents(
        next,
        rates,
        `Re-verified after group change for student ${studentNo}.`,
      );
    }
  };

  const handleAddStudent = (newStudent: Student): string | null => {
    const trimmedNo = newStudent.studentNo.trim();
    if (!trimmedNo) return 'Student number is required.';
    if (students.some((s) => s.studentNo.toLowerCase() === trimmedNo.toLowerCase())) {
      return `Student number ${trimmedNo} already exists in the roster.`;
    }
    const sanitized: Student = {
      ...newStudent,
      studentNo: trimmedNo,
      name: newStudent.name.trim(),
    };
    const next = [sanitized, ...students];
    setStudents(next);
    appendAudit(
      'STUDENT_ADDED',
      `Added student ${sanitized.studentNo} (${sanitized.name}) to group ${sanitized.groupId}.`,
    );
    if (resultsByRun[activeRun.runId]?.length) {
      runVerificationForStudents(
        next,
        rates,
        `Re-verified run after adding student ${sanitized.studentNo}.`,
      );
    }
    return null;
  };

  const handleClearStudentException = (studentNo: string, reason: string) => {
    const now = new Date().toISOString();
    const next = students.map((s) =>
      s.studentNo === studentNo
        ? {
            ...s,
            clearedOverride: {
              clearedBy: currentUser.name,
              clearedAt: now,
              reason,
            },
          }
        : s,
    );
    setStudents(next);
    appendAudit(
      'EXCEPTION_CLEARED',
      `Cleared verification hold for student ${studentNo}: "${reason}".`,
    );
    runVerificationForStudents(
      next,
      rates,
      `Re-evaluated run after exception clearance for student ${studentNo}.`,
    );
  };

  const handleRevokeClearance = (studentNo: string) => {
    const next = students.map((s) => {
      if (s.studentNo !== studentNo) return s;
      const copy = { ...s };
      delete copy.clearedOverride;
      return copy;
    });
    setStudents(next);
    appendAudit(
      'CLEARANCE_REVOKED',
      `Revoked manual exception clearance for student ${studentNo}.`,
    );
    runVerificationForStudents(
      next,
      rates,
      `Re-evaluated run after revoking clearance for student ${studentNo}.`,
    );
  };

  const handleStage1SignOff = (decision: 'APPROVED' | 'REJECTED', notes: string) => {
    const now = new Date().toISOString();
    updateActiveRun((run) => ({
      ...run,
      status: decision === 'APPROVED' ? 'STAGE_1_APPROVED' : 'VERIFIED',
      signOffStage1: {
        signOffId: `so1-${Date.now()}`,
        runId: run.runId,
        userId: currentUser.userId,
        userName: currentUser.name,
        stage: 1,
        decision,
        notes,
        signedAt: now,
      },
      signOffStage2: undefined,
      paymentBatch: undefined,
    }));
    appendAudit(
      `STAGE_1_${decision}`,
      `Stage 1 sign-off ${decision.toLowerCase()} by ${currentUser.name}. Notes: ${notes}`,
    );
  };

  const handleStage2SignOff = (decision: 'APPROVED' | 'REJECTED', notes: string) => {
    if (activeRun.signOffStage1?.userId === currentUser.userId) return;
    const now = new Date().toISOString();

    const batch =
      decision === 'APPROVED'
        ? VerificationService.generatePaymentBatch(
            activeRun.runId,
            activeResults,
            currentUser.name,
          )
        : undefined;

    updateActiveRun((run) => ({
      ...run,
      status: decision === 'APPROVED' ? 'STAGE_2_APPROVED' : 'VERIFIED',
      signOffStage2: {
        signOffId: `so2-${Date.now()}`,
        runId: run.runId,
        userId: currentUser.userId,
        userName: currentUser.name,
        stage: 2,
        decision,
        notes,
        signedAt: now,
      },
      paymentBatch: batch,
    }));

    appendAudit(
      `STAGE_2_${decision}`,
      `Stage 2 approval ${decision.toLowerCase()} by ${currentUser.name}. ${
        batch
          ? `Generated payment batch ${batch.batchId} (${batch.totalStudents.toLocaleString('en-ZA')} students).`
          : ''
      }`,
    );
  };

  const handleGenerateBatch = () => {
    const batch = VerificationService.generatePaymentBatch(
      activeRun.runId,
      activeResults,
      currentUser.name,
    );
    updateActiveRun((run) => ({ ...run, paymentBatch: batch }));
    appendAudit(
      'PAYMENT_BATCH_GENERATED',
      `Generated payment file ${batch.batchId} for ${batch.totalStudents.toLocaleString('en-ZA')} students.`,
    );
  };

  const handleReleaseBatch = () => {
    if (
      !activeRun.paymentBatch ||
      activeRun.signOffStage1?.decision !== 'APPROVED' ||
      activeRun.signOffStage2?.decision !== 'APPROVED'
    ) {
      return;
    }
    const now = new Date().toISOString();
    updateActiveRun((run) => ({
      ...run,
      status: 'RELEASED',
      paymentBatch: run.paymentBatch
        ? {
            ...run.paymentBatch,
            releasedDate: now,
            releasedBy: currentUser.name,
          }
        : undefined,
    }));
    appendAudit(
      'PAYMENT_RELEASED',
      `Finance Officer ${currentUser.name} released ${activeRun.paymentBatch.batchId} (${activeRun.paymentBatch.totalStudents.toLocaleString('en-ZA')} students · R ${activeRun.paymentBatch.totalAmount.toLocaleString('en-ZA', { minimumFractionDigits: 2 })}).`,
    );
  };

  const handleUpdateRates = (nextRates: AllowanceRate[]) => {
    setRates(nextRates);
    appendAudit(
      'ALLOWANCE_RATES_UPDATED',
      `Updated 2026 published NSFAS rates (Living: R${nextRates.find((r) => r.typeId === 'LIVING')?.monthlyAmount ?? 0}, Accom: R${nextRates.find((r) => r.typeId === 'ACCOMMODATION')?.monthlyAmount ?? 0}, Transport: R${nextRates.find((r) => r.typeId === 'TRANSPORT')?.monthlyAmount ?? 0}).`,
    );
    if (!activeRun.isHistoricalSummary && activeRun.status !== 'RELEASED' && activeResults.length > 0) {
      runVerificationForStudents(
        students,
        nextRates,
        'Recalculated eligibility amounts after rate update.',
      );
    }
  };

  const handleResetDemo = () => {
    localStorage.removeItem(STORAGE_KEY);
    setRuns(INITIAL_RUNS);
    setActiveRunId(INITIAL_RUNS[0].runId);
    setStudents(SAMPLE_STUDENTS);
    setRates(INITIAL_ALLOWANCE_RATES);
    setLogs(INITIAL_AUDIT_LOGS);
    setCurrentUserId(SYSTEM_USERS[0].userId);
    setResultsByRun({});
    setLastDurationMs(null);
    setActiveTab('overview');
  };

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        currentUser={currentUser}
        users={SYSTEM_USERS}
        onSwitchUser={setCurrentUserId}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-3.5 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>

            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-xs text-slate-500 truncate"
            >
              <span className="font-medium text-slate-700 whitespace-nowrap">
                DUT Financial Aid
              </span>
              <span aria-hidden="true">/</span>
              <span className="whitespace-nowrap">{activeRun.runMonth}</span>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 truncate">
                {TAB_TITLES[activeTab]}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="hidden text-right text-xs sm:block">
              <span className="font-medium text-slate-800">{currentUser.name}</span>
              <span className="mx-1.5 text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="text-slate-500">
                {currentUser.role === 'VERIFIER_1'
                  ? 'Verifier 1'
                  : currentUser.role === 'VERIFIER_2'
                    ? 'Verifier 2'
                    : currentUser.role === 'FINANCE_OFFICER'
                      ? 'Finance Officer'
                      : 'System Admin'}
              </span>
            </div>

            <button
              type="button"
              onClick={handleResetDemo}
              title="Reset workspace to initial state"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Data</span>
            </button>
          </div>
        </header>

        <nav
          aria-label="Workspace sections"
          className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2 lg:hidden"
        >
          {(Object.keys(TAB_TITLES) as ActiveTab[]).map((tabKey) => {
            const isActive = activeTab === tabKey;
            return (
              <button
                key={tabKey}
                type="button"
                onClick={() => setActiveTab(tabKey)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#1B365D] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {TAB_TITLES[tabKey]}
              </button>
            );
          })}
        </nav>

        <main className="mx-auto w-full max-w-[1280px] flex-1 p-5 lg:p-8">
          {activeTab === 'overview' && (
            <OverviewPanel
              runs={runs}
              activeRun={activeRun}
              onSelectRun={setActiveRunId}
              onCreateRun={handleCreateRun}
              results={activeResults}
              studentCount={students.length}
              onNavigate={setActiveTab}
              onRunVerification={() => runVerificationForStudents(students)}
            />
          )}

          {activeTab === 'data' && (
            <SourceListsPanel
              activeRun={activeRun}
              students={students}
              currentUser={currentUser}
              onUpdateStudents={handleUpdateStudents}
              onRecordSourceList={handleRecordSourceList}
              onLoadSampleData={handleLoadSampleData}
              onLoadBenchmarkData={handleLoadBenchmarkData}
              onChangeStudentGroup={handleChangeStudentGroup}
              onAddStudent={handleAddStudent}
            />
          )}

          {activeTab === 'verification' && (
            <VerificationPanel
              activeRun={activeRun}
              results={activeResults}
              currentUser={currentUser}
              lastDurationMs={lastDurationMs}
              onRunVerification={() => runVerificationForStudents(students)}
              onClearStudentException={handleClearStudentException}
              onRevokeClearance={handleRevokeClearance}
              onStage1SignOff={handleStage1SignOff}
              onStage2SignOff={handleStage2SignOff}
              onGoToPayment={() => setActiveTab('payment')}
            />
          )}

          {activeTab === 'payment' && (
            <PaymentPanel
              activeRun={activeRun}
              currentUser={currentUser}
              onGenerateBatch={handleGenerateBatch}
              onReleaseBatch={handleReleaseBatch}
            />
          )}

          {activeTab === 'rates' && (
            <RatesPanel
              rates={rates}
              currentUser={currentUser}
              onUpdateRates={handleUpdateRates}
              onSwitchToAdmin={() => setCurrentUserId('usr-siyabonga')}
            />
          )}

          {activeTab === 'audit' && (
            <AuditReportsPanel logs={logs} runs={runs} />
          )}
        </main>
      </div>
    </div>
  );
}
