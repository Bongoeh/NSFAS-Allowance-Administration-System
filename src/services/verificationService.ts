import * as XLSX from 'xlsx';
import {
  AllowanceGroupCode,
  AllowanceRate,
  PaymentBatch,
  PaymentLine,
  SourceListType,
  Student,
  VerificationResult,
} from '../types/nsfas';

export const formatRand = (amount: number): string => {
  return `R ${amount.toLocaleString('en-ZA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

export const formatDateShort = (iso: string): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-ZA', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
};

export const formatDateTime = (iso: string): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-ZA', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const getGroupLabel = (groupId: AllowanceGroupCode): string => {
  switch (groupId) {
    case 'LIVING':
      return 'Living Only';
    case 'ACCOM':
      return 'Living + Accommodation';
    case 'TRANSPORT':
      return 'Living + Transport';
    case 'INVALID_BOTH':
      return 'Invalid (Accom + Transport)';
  }
};

export class VerificationService {
  static calculateAmount(
    groupId: AllowanceGroupCode,
    rates: AllowanceRate[],
  ): {
    total: number;
    breakdown: {
      living: number;
      learningMaterials: number;
      accommodation: number;
      transport: number;
    };
  } {
    const rateMap = new Map<string, number>();
    for (const r of rates) {
      rateMap.set(r.typeId, r.monthlyAmount);
    }

    const living = rateMap.get('LIVING') ?? 0;
    const learningMaterials = rateMap.get('LEARNING_MATERIALS') ?? 0;
    const accommodation = groupId === 'ACCOM' ? (rateMap.get('ACCOMMODATION') ?? 0) : 0;
    const transport = groupId === 'TRANSPORT' ? (rateMap.get('TRANSPORT') ?? 0) : 0;

    return {
      total: living + learningMaterials + accommodation + transport,
      breakdown: {
        living,
        learningMaterials,
        accommodation,
        transport,
      },
    };
  }

  static runChecks(
    students: Student[],
    rates: AllowanceRate[],
    runId: string,
  ): VerificationResult[] {
    return students.map((student) => {
      const issues: string[] = [];

      // Check 1: Is the student on the latest funded list? (BR3)
      if (!student.fundedStatus) {
        issues.push('Not on latest NSFAS funded list (BR3)');
      }

      // Check 2: Is the student on the registered list and latest registration received report?
      if (!student.registeredAllStatus) {
        issues.push('Missing from all registered students list (Mr Sphamandla)');
      }
      if (!student.registrationReceivedStatus) {
        issues.push('Missing from latest registration received report (Ms Phiri)');
      }

      // Check 3: Is the student on the deregistered list? (BR4)
      if (student.deregisteredStatus) {
        issues.push('Deregistered student (Ms Ngubelanga · BR4)');
      }

      // Check 4: Is the student on the double dipping or removed codes list? (BR4)
      if (student.doubleDipOrRemovedCode) {
        issues.push('Double dipping / removed qualification code (Ms Ellary · BR4)');
      }

      // Check 5: Is the student on the exception file? (BR4)
      if (student.exceptionStatus) {
        issues.push('Listed on NSFAS exception file (BR4)');
      }

      // Check 6: Has the student already been paid according to paid-to-date report? (BR5)
      if (student.alreadyPaidStatus) {
        issues.push('Already paid for this month (Paid-to-Date · BR5)');
      }

      // Check 7: Is the student in a valid group (not both transport and accommodation)? (BR2)
      if (student.groupId === 'INVALID_BOTH') {
        issues.push('Invalid group: cannot receive both accommodation and transport (BR2)');
      }

      const isCleared = Boolean(student.clearedOverride) && student.groupId !== 'INVALID_BOTH';
      const isEligible = issues.length === 0 || isCleared;

      const calc = isEligible
        ? VerificationService.calculateAmount(student.groupId, rates)
        : {
            total: 0,
            breakdown: {
              living: 0,
              learningMaterials: 0,
              accommodation: 0,
              transport: 0,
            },
          };

      return {
        resultId: `res-${runId}-${student.studentNo}`,
        runId,
        studentNo: student.studentNo,
        studentName: student.name,
        faculty: student.faculty,
        groupId: student.groupId,
        status: isEligible ? 'ELIGIBLE' : 'FLAGGED',
        issues,
        amount: calc.total,
        breakdown: calc.breakdown,
        clearedOverride: student.clearedOverride,
      };
    });
  }

  static generatePaymentBatch(
    runId: string,
    results: VerificationResult[],
    generatedBy: string,
  ): PaymentBatch {
    const batchId = `BATCH-${runId.replace('run-', '').toUpperCase()}`;
    const eligible = results.filter((r) => r.status === 'ELIGIBLE');

    const lines: PaymentLine[] = eligible.map((r, idx) => ({
      lineId: `LN-${idx + 1}`,
      batchId,
      studentNo: r.studentNo,
      studentName: r.studentName,
      groupId: r.groupId,
      livingAmount: r.breakdown.living,
      learningMaterialsAmount: r.breakdown.learningMaterials,
      accommodationAmount: r.breakdown.accommodation,
      transportAmount: r.breakdown.transport,
      amount: r.amount,
    }));

    const totalAmount = lines.reduce((acc, l) => acc + l.amount, 0);

    return {
      batchId,
      runId,
      totalStudents: lines.length,
      totalAmount,
      generatedAt: new Date().toISOString(),
      generatedBy,
      lines,
    };
  }
}

function parseBoolFlag(val: unknown): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val === 1;
  const s = String(val ?? '').trim().toLowerCase();
  return s === 'yes' || s === 'true' || s === '1' || s === 'y';
}

function parseGroup(val: unknown): AllowanceGroupCode {
  const s = String(val ?? '').trim().toUpperCase();
  if (s === 'ACCOM' || s === 'ACCOMMODATION' || s === 'LIVING+ACCOM') return 'ACCOM';
  if (s === 'TRANSPORT' || s === 'LIVING+TRANSPORT') return 'TRANSPORT';
  if (s === 'BOTH' || s === 'INVALID_BOTH') return 'INVALID_BOTH';
  return 'LIVING';
}

export async function parseSpreadsheetFile(file: File): Promise<Record<string, unknown>[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = workbook.Sheets[firstSheetName];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
}

export function normalizeRowField(row: Record<string, unknown>, candidates: string[]): unknown {
  const keys = Object.keys(row);
  for (const candidate of candidates) {
    const match = keys.find(
      (k) => k.trim().toLowerCase().replace(/[^a-z0-9]/g, '') === candidate.toLowerCase(),
    );
    if (match !== undefined) return row[match];
  }
  return undefined;
}

export function parseConsolidatedRosterRows(rows: Record<string, unknown>[]): Student[] {
  const students: Student[] = [];
  for (const row of rows) {
    const rawNo = normalizeRowField(row, ['studentno', 'studentnumber', 'studentid', 'id']);
    const studentNo = String(rawNo ?? '').trim();
    if (!studentNo) continue;

    const name = String(
      normalizeRowField(row, ['name', 'studentname', 'fullname']) ?? `Student ${studentNo}`,
    ).trim();
    const faculty = String(
      normalizeRowField(row, ['faculty', 'department']) ?? 'General Studies',
    ).trim();
    const groupId = parseGroup(normalizeRowField(row, ['group', 'groupid', 'allowancegroup']));

    const fundedVal = normalizeRowField(row, ['funded', 'fundedstatus']);
    const regVal = normalizeRowField(row, ['registered', 'registeredall', 'registeredstatus']);
    const regRecVal = normalizeRowField(row, ['regreceived', 'registrationreceived']);
    const deregVal = normalizeRowField(row, ['dereg', 'deregistered', 'deregisteredstatus']);
    const ddVal = normalizeRowField(row, ['doubledip', 'doubledipping', 'removedcode']);
    const excVal = normalizeRowField(row, ['exception', 'exceptionstatus']);
    const paidVal = normalizeRowField(row, ['paid', 'alreadypaid', 'paidtodate']);

    const registered = regVal !== undefined ? parseBoolFlag(regVal) : true;

    students.push({
      studentNo,
      name,
      faculty,
      groupId,
      fundedStatus: fundedVal !== undefined ? parseBoolFlag(fundedVal) : true,
      registeredAllStatus: registered,
      registrationReceivedStatus: regRecVal !== undefined ? parseBoolFlag(regRecVal) : registered,
      deregisteredStatus: deregVal !== undefined ? parseBoolFlag(deregVal) : false,
      doubleDipOrRemovedCode: ddVal !== undefined ? parseBoolFlag(ddVal) : false,
      exceptionStatus: excVal !== undefined ? parseBoolFlag(excVal) : false,
      alreadyPaidStatus: paidVal !== undefined ? parseBoolFlag(paidVal) : false,
    });
  }
  return students;
}

export function applySourceListToStudents(
  existing: Student[],
  slotType: SourceListType,
  rows: Record<string, unknown>[],
): { updatedStudents: Student[]; matchedCount: number; createdCount: number } {
  const map = new Map<string, Student>();
  for (const s of existing) {
    map.set(s.studentNo, { ...s });
  }

  const incomingIds = new Set<string>();
  let matchedCount = 0;
  let createdCount = 0;

  for (const row of rows) {
    const rawNo = normalizeRowField(row, ['studentno', 'studentnumber', 'studentid', 'id']);
    const studentNo = String(rawNo ?? '').trim();
    if (!studentNo) continue;

    incomingIds.add(studentNo);
    const existingStudent = map.get(studentNo);
    const rowName = String(
      normalizeRowField(row, ['name', 'studentname', 'fullname']) ?? '',
    ).trim();
    const rowFaculty = String(
      normalizeRowField(row, ['faculty', 'department']) ?? '',
    ).trim();
    const rowGroupRaw = normalizeRowField(row, ['group', 'groupid', 'allowancegroup']);

    if (!existingStudent) {
      createdCount++;
      map.set(studentNo, {
        studentNo,
        name: rowName || `DUT Student ${studentNo}`,
        faculty: rowFaculty || 'Unassigned Faculty',
        groupId: rowGroupRaw ? parseGroup(rowGroupRaw) : 'LIVING',
        fundedStatus: slotType === 'FUNDED_LIST',
        registeredAllStatus: slotType === 'ALL_REGISTERED',
        registrationReceivedStatus: slotType === 'REGISTRATION_RECEIVED',
        deregisteredStatus: slotType === 'DEREGISTERED',
        doubleDipOrRemovedCode: slotType === 'DOUBLE_DIP_REMOVED',
        exceptionStatus: slotType === 'EXCEPTION_FILE',
        alreadyPaidStatus: slotType === 'PAID_TO_DATE',
      });
    } else {
      matchedCount++;
      if (rowName) existingStudent.name = rowName;
      if (rowFaculty) existingStudent.faculty = rowFaculty;
      if (rowGroupRaw) existingStudent.groupId = parseGroup(rowGroupRaw);
    }
  }

  // Positive inclusion lists update status across the whole roster
  for (const [id, student] of map.entries()) {
    const inList = incomingIds.has(id);
    if (slotType === 'FUNDED_LIST') student.fundedStatus = inList;
    if (slotType === 'ALL_REGISTERED') student.registeredAllStatus = inList;
    if (slotType === 'REGISTRATION_RECEIVED') student.registrationReceivedStatus = inList;
    if (slotType === 'DEREGISTERED') student.deregisteredStatus = inList;
    if (slotType === 'DOUBLE_DIP_REMOVED') student.doubleDipOrRemovedCode = inList;
    if (slotType === 'EXCEPTION_FILE') student.exceptionStatus = inList;
    if (slotType === 'PAID_TO_DATE') student.alreadyPaidStatus = inList;
  }

  return {
    updatedStudents: Array.from(map.values()),
    matchedCount,
    createdCount,
  };
}

export function buildPaymentCsvText(batch: PaymentBatch): string {
  const headers = [
    'BatchID',
    'StudentNo',
    'StudentName',
    'AllowanceGroup',
    'LivingAmount',
    'LearningMaterialsAmount',
    'AccommodationAmount',
    'TransportAmount',
    'TotalMonthlyAmount',
  ];

  const rows = batch.lines.map((l) =>
    [
      l.batchId,
      l.studentNo,
      `"${l.studentName.replace(/"/g, '""')}"`,
      l.groupId,
      l.livingAmount.toFixed(2),
      l.learningMaterialsAmount.toFixed(2),
      l.accommodationAmount.toFixed(2),
      l.transportAmount.toFixed(2),
      l.amount.toFixed(2),
    ].join(','),
  );

  return [headers.join(','), ...rows].join('\n');
}

export function downloadTextFile(filename: string, content: string, mime = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadPaymentExcel(batch: PaymentBatch, runMonth: string) {
  const data = batch.lines.map((l) => ({
    BatchID: l.batchId,
    StudentNo: l.studentNo,
    StudentName: l.studentName,
    AllowanceGroup: getGroupLabel(l.groupId),
    LivingAmount: l.livingAmount,
    LearningMaterialsAmount: l.learningMaterialsAmount,
    AccommodationAmount: l.accommodationAmount,
    TransportAmount: l.transportAmount,
    TotalMonthlyAmount: l.amount,
  }));

  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'PaymentBatch');
  XLSX.writeFile(wb, `DUT_NSFAS_Payment_${runMonth.replace(/\s+/g, '_')}.xlsx`);
}
