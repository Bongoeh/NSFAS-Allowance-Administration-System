export type UserRole = 'VERIFIER_1' | 'VERIFIER_2' | 'FINANCE_OFFICER' | 'SYSTEM_ADMIN';

export interface SystemUser {
  userId: string;
  name: string;
  role: UserRole;
  roleLabel: string;
  department: string;
  email: string;
}

export type AllowanceGroupCode = 'LIVING' | 'ACCOM' | 'TRANSPORT' | 'INVALID_BOTH';

export type AllowanceTypeId = 'LIVING' | 'LEARNING_MATERIALS' | 'ACCOMMODATION' | 'TRANSPORT';

export interface AllowanceType {
  typeId: AllowanceTypeId;
  typeName: string;
  description: string;
}

export interface AllowanceGroup {
  groupId: AllowanceGroupCode;
  groupName: string;
  includesAccommodation: boolean;
  includesTransport: boolean;
  allowanceTypeIds: AllowanceTypeId[];
}

export interface AllowanceRate {
  rateId: string;
  typeId: AllowanceTypeId;
  academicYear: number;
  monthlyAmount: number;
  annualAmount: number;
  notes: string;
  updatedAt: string;
  updatedBy: string;
}

export interface Student {
  studentNo: string;
  name: string;
  faculty: string;
  groupId: AllowanceGroupCode;
  fundedStatus: boolean;
  registeredAllStatus: boolean;
  registrationReceivedStatus: boolean;
  deregisteredStatus: boolean;
  doubleDipOrRemovedCode: boolean;
  exceptionStatus: boolean;
  alreadyPaidStatus: boolean;
  clearedOverride?: {
    clearedBy: string;
    clearedAt: string;
    reason: string;
  };
}

export type SourceListType =
  | 'REGISTRATION_RECEIVED'
  | 'ALL_REGISTERED'
  | 'DOUBLE_DIP_REMOVED'
  | 'DEREGISTERED'
  | 'PAID_TO_DATE'
  | 'FUNDED_LIST'
  | 'EXCEPTION_FILE'
  | 'CONSOLIDATED_ROSTER';

export interface SourceListSlot {
  listType: SourceListType;
  title: string;
  sourceOwner: string;
  ownerTitle: string;
  description: string;
  stepNumber: number;
}

export interface SourceList {
  listId: string;
  runId: string;
  listType: SourceListType;
  sourceOwner: string;
  fileName: string;
  receivedDate: string;
  recordCount: number;
  uploadedBy: string;
}

export type VerificationStatus = 'ELIGIBLE' | 'FLAGGED';

export interface VerificationResult {
  resultId: string;
  runId: string;
  studentNo: string;
  studentName: string;
  faculty: string;
  groupId: AllowanceGroupCode;
  status: VerificationStatus;
  issues: string[];
  amount: number;
  breakdown: {
    living: number;
    learningMaterials: number;
    accommodation: number;
    transport: number;
  };
  clearedOverride?: {
    clearedBy: string;
    clearedAt: string;
    reason: string;
  };
}

export interface SignOff {
  signOffId: string;
  runId: string;
  userId: string;
  userName: string;
  stage: 1 | 2;
  decision: 'APPROVED' | 'REJECTED';
  notes: string;
  signedAt: string;
}

export interface PaymentLine {
  lineId: string;
  batchId: string;
  studentNo: string;
  studentName: string;
  groupId: AllowanceGroupCode;
  livingAmount: number;
  learningMaterialsAmount: number;
  accommodationAmount: number;
  transportAmount: number;
  amount: number;
}

export interface PaymentBatch {
  batchId: string;
  runId: string;
  totalStudents: number;
  totalAmount: number;
  generatedAt: string;
  generatedBy: string;
  releasedDate?: string;
  releasedBy?: string;
  lines: PaymentLine[];
}

export type RunStatus =
  | 'DRAFT'
  | 'VERIFIED'
  | 'STAGE_1_APPROVED'
  | 'STAGE_2_APPROVED'
  | 'RELEASED';

export interface MonthlyRun {
  runId: string;
  runMonth: string;
  academicYear: number;
  dueDate: string;
  status: RunStatus;
  verificationTimestamp?: string;
  summaryStats: {
    checked: number;
    eligible: number;
    flagged: number;
    totalToRelease: number;
  };
  sourceLists: SourceList[];
  signOffStage1?: SignOff;
  signOffStage2?: SignOff;
  paymentBatch?: PaymentBatch;
  isHistoricalSummary?: boolean;
}

export interface AuditLog {
  logId: string;
  userId: string;
  userName: string;
  userRole: string;
  runId: string;
  runMonth: string;
  action: string;
  details: string;
  loggedAt: string;
}

export type ActiveTab =
  | 'overview'
  | 'data'
  | 'verification'
  | 'payment'
  | 'rates'
  | 'audit';
