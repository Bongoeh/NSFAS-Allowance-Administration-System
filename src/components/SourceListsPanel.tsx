import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Plus,
  Search,
  Upload,
  Users,
} from 'lucide-react';
import { SOURCE_LIST_SLOTS } from '../data/seedData';
import {
  applySourceListToStudents,
  downloadTextFile,
  formatDateTime,
  getGroupLabel,
  parseConsolidatedRosterRows,
  parseSpreadsheetFile,
} from '../services/verificationService';
import {
  AllowanceGroupCode,
  MonthlyRun,
  SourceList,
  SourceListType,
  Student,
  SystemUser,
} from '../types/nsfas';

interface SourceListsPanelProps {
  activeRun: MonthlyRun;
  students: Student[];
  currentUser: SystemUser;
  onUpdateStudents: (students: Student[], logAction: string, logDetails: string) => void;
  onRecordSourceList: (list: SourceList) => void;
  onLoadSampleData: () => void;
  onLoadBenchmarkData: () => void;
  onChangeStudentGroup: (studentNo: string, newGroup: AllowanceGroupCode) => void;
  onAddStudent: (student: Student) => string | null;
}

const PAGE_SIZE = 20;

export const SourceListsPanel: React.FC<SourceListsPanelProps> = ({
  activeRun,
  students,
  currentUser,
  onUpdateStudents,
  onRecordSourceList,
  onLoadSampleData,
  onLoadBenchmarkData,
  onChangeStudentGroup,
  onAddStudent,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const consolidatedInputRef = useRef<HTMLInputElement | null>(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [newStudentNo, setNewStudentNo] = useState('');
  const [newName, setNewName] = useState('');
  const [newFaculty, setNewFaculty] = useState('Engineering & Built Environment');
  const [newGroup, setNewGroup] = useState<AllowanceGroupCode>('LIVING');
  const [newFunded, setNewFunded] = useState(true);
  const [newRegistered, setNewRegistered] = useState(true);
  const [addError, setAddError] = useState<string | null>(null);

  const handleAddStudentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const err = onAddStudent({
      studentNo: newStudentNo,
      name: newName,
      faculty: newFaculty,
      groupId: newGroup,
      fundedStatus: newFunded,
      registeredAllStatus: newRegistered,
      registrationReceivedStatus: newRegistered,
      deregisteredStatus: false,
      doubleDipOrRemovedCode: false,
      exceptionStatus: false,
      alreadyPaidStatus: false,
    });
    if (err) {
      setAddError(err);
      return;
    }
    setUploadStatus(`Added student ${newStudentNo.trim()} (${newName.trim()}) to the roster.`);
    setNewStudentNo('');
    setNewName('');
    setNewGroup('LIVING');
    setNewFunded(true);
    setNewRegistered(true);
    setAddError(null);
    setShowAddModal(false);
    setPage(1);
  };

  const isLocked = activeRun.status === 'RELEASED' || Boolean(activeRun.isHistoricalSummary);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (groupFilter !== 'ALL' && s.groupId !== groupFilter) return false;
      if (!q) return true;
      return (
        s.studentNo.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.faculty.toLowerCase().includes(q)
      );
    });
  }, [students, searchQuery, groupFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedStudents = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredStudents.slice(start, start + PAGE_SIZE);
  }, [filteredStudents, safePage]);

  const handleConsolidatedUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await parseSpreadsheetFile(file);
      const parsed = parseConsolidatedRosterRows(rows);
      if (parsed.length === 0) {
        setUploadStatus('No valid student rows found. Ensure columns include studentNo and name.');
        return;
      }
      onUpdateStudents(
        parsed,
        'CONSOLIDATED_ROSTER_IMPORTED',
        `Imported ${parsed.length} student records from ${file.name}.`,
      );
      onRecordSourceList({
        listId: `src-${Date.now()}`,
        runId: activeRun.runId,
        listType: 'CONSOLIDATED_ROSTER',
        sourceOwner: currentUser.name,
        fileName: file.name,
        receivedDate: new Date().toISOString(),
        recordCount: parsed.length,
        uploadedBy: currentUser.name,
      });
      setPage(1);
      setUploadStatus(`Imported ${parsed.length} students from ${file.name}.`);
    } catch {
      setUploadStatus('Failed to parse file. Please upload a valid CSV or Excel (.xlsx/.xls) file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSlotUpload = async (
    slotType: SourceListType,
    sourceOwner: string,
    file: File | undefined,
  ) => {
    if (!file) return;
    try {
      const rows = await parseSpreadsheetFile(file);
      const { updatedStudents, matchedCount, createdCount } = applySourceListToStudents(
        students,
        slotType,
        rows,
      );
      onUpdateStudents(
        updatedStudents,
        'SOURCE_LIST_IMPORTED',
        `Uploaded ${slotType} (${file.name}) from ${sourceOwner}: ${matchedCount} matched, ${createdCount} added.`,
      );
      onRecordSourceList({
        listId: `src-${Date.now()}`,
        runId: activeRun.runId,
        listType: slotType,
        sourceOwner,
        fileName: file.name,
        receivedDate: new Date().toISOString(),
        recordCount: rows.length,
        uploadedBy: currentUser.name,
      });
      setUploadStatus(
        `${file.name} (${sourceOwner}) imported: ${rows.length} rows (${matchedCount} matched, ${createdCount} new).`,
      );
    } catch {
      setUploadStatus(`Could not parse ${file.name}. Ensure it is a valid CSV or Excel spreadsheet.`);
    }
  };

  const handleDownloadConsolidatedTemplate = () => {
    const csv = [
      'studentNo,name,faculty,group,funded,registered,dereg,doubleDip,exception,paid',
      '22401845,Ayanda Sithole,Engineering & Built Environment,ACCOM,yes,yes,no,no,no,no',
      '22402910,Sipho Dlamini,Accounting & Informatics,LIVING,yes,yes,no,no,no,no',
      '22503418,Zanele Mthembu,Management Sciences,TRANSPORT,yes,yes,no,no,no,no',
      '22308712,Bongani Ndlovu,Health Sciences,ACCOM,yes,yes,yes,no,no,no',
    ].join('\n');
    downloadTextFile('DUT_NSFAS_Consolidated_Template.csv', csv);
  };

  const handleDownloadSlotTemplate = (slotType: SourceListType) => {
    const header =
      slotType === 'FUNDED_LIST'
        ? 'studentNo,name,faculty,group\n22401845,Ayanda Sithole,Engineering & Built Environment,ACCOM\n22402910,Sipho Dlamini,Accounting & Informatics,LIVING'
        : 'studentNo,name\n22401845,Ayanda Sithole\n22402910,Sipho Dlamini';
    downloadTextFile(`DUT_${slotType}_Template.csv`, header);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Source Lists & Student Data
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Import CSV or Excel reports from DUT and NSFAS data providers (FR1), matched by student number
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isLocked}
            onClick={() => {
              setAddError(null);
              setShowAddModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1B365D] bg-white px-3.5 py-2 text-xs font-medium text-[#1B365D] hover:bg-[#EEF2F7] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Student</span>
          </button>

          <button
            type="button"
            disabled={isLocked}
            onClick={onLoadSampleData}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Users className="h-3.5 w-3.5" />
            <span>Load Sample Data (18)</span>
          </button>

          <button
            type="button"
            disabled={isLocked}
            onClick={onLoadBenchmarkData}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Simulate 20,400 Students</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadConsolidatedTemplate}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>CSV Template</span>
          </button>

          <input
            ref={consolidatedInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleConsolidatedUpload}
            className="hidden"
          />
          <button
            type="button"
            disabled={isLocked}
            onClick={() => consolidatedInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B365D] px-4 py-2 text-xs font-medium text-white hover:bg-[#142947] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Upload Consolidated CSV / Excel</span>
          </button>
        </div>
      </div>

      {uploadStatus && (
        <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs text-slate-700">
          <span>{uploadStatus}</span>
          <button
            type="button"
            onClick={() => setUploadStatus(null)}
            className="font-medium text-[#1B365D] hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 7 Separate Source List Upload Slots (Recommended Next Step #1 + FR1) */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Monthly Source List Slots ({activeRun.runMonth})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Each upload logs the data provider owner, filename, and date received to the audit trail
          </p>
        </div>

        <div className="divide-y divide-slate-100">
          {SOURCE_LIST_SLOTS.map((slot) => {
            const latest = [...activeRun.sourceLists]
              .reverse()
              .find((l) => l.listType === slot.listType);

            return (
              <div
                key={slot.listType}
                className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-slate-400 tabular-nums">
                      0{slot.stepNumber}
                    </span>
                    <span className="text-sm font-semibold text-slate-900">
                      {slot.title}
                    </span>
                    <span className="text-xs text-slate-500">
                      · Owner: <strong className="font-medium text-slate-700">{slot.sourceOwner}</strong>
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">{slot.description}</p>
                  {latest && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#15803D]">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span className="font-mono">{latest.fileName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{latest.recordCount.toLocaleString('en-ZA')} records</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-500">{formatDateTime(latest.receivedDate)}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleDownloadSlotTemplate(slot.listType)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                  >
                    Template
                  </button>
                  <label
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap ${
                      isLocked ? 'pointer-events-none opacity-50' : ''
                    }`}
                  >
                    <Upload className="h-3.5 w-3.5 text-[#1B365D]" />
                    <span>{latest ? 'Replace File' : 'Upload File'}</span>
                    <input
                      type="file"
                      accept=".csv,.xlsx,.xls"
                      disabled={isLocked}
                      className="hidden"
                      onChange={(e) => {
                        handleSlotUpload(slot.listType, slot.sourceOwner, e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Student Roster & Group Assignment Table (FR3) */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Student Allowance Roster ({students.length.toLocaleString('en-ZA')} students)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Assign or update each student's allowance group (Living Only, Living + Accommodation, Living + Transport)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search student no. or name..."
                className="w-56 rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-[#1B365D] focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter by allowance group"
              value={groupFilter}
              onChange={(e) => {
                setGroupFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-[#1B365D] focus:outline-none"
            >
              <option value="ALL">All Groups</option>
              <option value="LIVING">Living Only</option>
              <option value="ACCOM">Living + Accommodation</option>
              <option value="TRANSPORT">Living + Transport</option>
              <option value="INVALID_BOTH">Invalid Dual Group</option>
            </select>
          </div>
        </div>

        {pagedStudents.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No students match the current search or filter criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                  <th className="px-4 py-3 font-semibold">Student No</th>
                  <th className="px-4 py-3 font-semibold">Full Name</th>
                  <th className="px-4 py-3 font-semibold">Faculty</th>
                  <th className="px-4 py-3 font-semibold">Allowance Group</th>
                  <th className="px-4 py-3 font-semibold">Funded</th>
                  <th className="px-4 py-3 font-semibold">Registered</th>
                  <th className="px-4 py-3 font-semibold">Source Flags</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedStudents.map((s) => {
                  const flags: string[] = [];
                  if (s.deregisteredStatus) flags.push('Deregistered');
                  if (s.doubleDipOrRemovedCode) flags.push('Double Dip / Removed');
                  if (s.exceptionStatus) flags.push('Exception');
                  if (s.alreadyPaidStatus) flags.push('Already Paid');
                  if (!s.registrationReceivedStatus) flags.push('No Reg Received');
                  if (s.groupId === 'INVALID_BOTH') flags.push('Accom + Transport');

                  return (
                    <tr key={s.studentNo} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-mono font-medium text-slate-900 tabular-nums">
                        {s.studentNo}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-900">{s.name}</td>
                      <td className="px-4 py-2.5 text-slate-600">{s.faculty}</td>
                      <td className="px-4 py-2.5">
                        <select
                          aria-label={`Allowance group for ${s.name}`}
                          disabled={isLocked}
                          value={s.groupId}
                          onChange={(e) =>
                            onChangeStudentGroup(s.studentNo, e.target.value as AllowanceGroupCode)
                          }
                          className={`rounded border px-2 py-1 text-xs font-medium focus:border-[#1B365D] focus:outline-none ${
                            s.groupId === 'INVALID_BOTH'
                              ? 'border-[#DC2626] bg-[#FEF2F2] text-[#B91C1C]'
                              : 'border-slate-200 bg-white text-slate-800'
                          }`}
                        >
                          <option value="LIVING">Living Only</option>
                          <option value="ACCOM">Living + Accommodation</option>
                          <option value="TRANSPORT">Living + Transport</option>
                          {s.groupId === 'INVALID_BOTH' && (
                            <option value="INVALID_BOTH">
                              {getGroupLabel('INVALID_BOTH')}
                            </option>
                          )}
                        </select>
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={
                            s.fundedStatus ? 'font-medium text-[#15803D]' : 'font-medium text-[#B91C1C]'
                          }
                        >
                          {s.fundedStatus ? 'Yes' : 'No'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={
                            s.registeredAllStatus
                              ? 'font-medium text-[#15803D]'
                              : 'font-medium text-[#B91C1C]'
                          }
                        >
                          {s.registeredAllStatus ? 'Yes' : 'No'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        {flags.length === 0 ? (
                          <span className="text-slate-400">Clear</span>
                        ) : (
                          <span className="font-medium text-[#B91C1C]">
                            {flags.join(' · ')}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-200 px-6 py-3 text-xs text-slate-600">
          <span className="tabular-nums">
            Showing {(safePage - 1) * PAGE_SIZE + (pagedStudents.length > 0 ? 1 : 0)}–
            {(safePage - 1) * PAGE_SIZE + pagedStudents.length} of{' '}
            {filteredStudents.length.toLocaleString('en-ZA')}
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

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <form
            onSubmit={handleAddStudentSubmit}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg"
          >
            <h3 className="font-display text-base font-semibold text-slate-900">
              Add Student to {activeRun.runMonth} Roster
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Enter DUT student details and assign an allowance group
            </p>

            {addError && (
              <div className="mt-3 rounded-lg bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C]">
                {addError}
              </div>
            )}

            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="add-student-no" className="block text-xs font-medium text-slate-700">
                  Student Number
                </label>
                <input
                  id="add-student-no"
                  type="text"
                  required
                  value={newStudentNo}
                  onChange={(e) => setNewStudentNo(e.target.value)}
                  placeholder="e.g. 22610455"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#1B365D] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="add-student-name" className="block text-xs font-medium text-slate-700">
                  Full Name
                </label>
                <input
                  id="add-student-name"
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Siyanda Mkhize"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-[#1B365D] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="add-student-faculty" className="block text-xs font-medium text-slate-700">
                  Faculty
                </label>
                <select
                  id="add-student-faculty"
                  value={newFaculty}
                  onChange={(e) => setNewFaculty(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1B365D] focus:outline-none"
                >
                  <option value="Engineering & Built Environment">Engineering & Built Environment</option>
                  <option value="Accounting & Informatics">Accounting & Informatics</option>
                  <option value="Management Sciences">Management Sciences</option>
                  <option value="Health Sciences">Health Sciences</option>
                  <option value="Applied Sciences">Applied Sciences</option>
                  <option value="Arts & Design">Arts & Design</option>
                </select>
              </div>

              <div>
                <label htmlFor="add-student-group" className="block text-xs font-medium text-slate-700">
                  Allowance Group
                </label>
                <select
                  id="add-student-group"
                  value={newGroup}
                  onChange={(e) => setNewGroup(e.target.value as AllowanceGroupCode)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1B365D] focus:outline-none"
                >
                  <option value="LIVING">Living Only</option>
                  <option value="ACCOM">Living + Accommodation</option>
                  <option value="TRANSPORT">Living + Transport</option>
                </select>
              </div>

              <div className="flex items-center gap-6 pt-1 text-xs text-slate-700">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={newFunded}
                    onChange={(e) => setNewFunded(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>NSFAS Funded</span>
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={newRegistered}
                    onChange={(e) => setNewRegistered(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Registered</span>
                </label>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1B365D] px-4 py-2 text-xs font-medium text-white hover:bg-[#142947]"
              >
                Save Student
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
