export const UserRole = {
  APPLICANT: 'APPLICANT',
  DOC_VERIFIER: 'DOC_VERIFIER',
  ADMISSION_OFFICER: 'ADMISSION_OFFICER',
  SUPER_ADMIN: 'SUPER_ADMIN',
} as const;
export type UserRoleType = (typeof UserRole)[keyof typeof UserRole];

export const Category = {
  UNRESERVED: 'UNRESERVED',
  OBC: 'OBC',
  SC: 'SC',
  ST: 'ST',
  EWS: 'EWS',
} as const;
export type CategoryType = (typeof Category)[keyof typeof Category];

export const AppStatus = {
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED',
  DOC_PENDING: 'DOC_PENDING',
  QUERY_RAISED: 'QUERY_RAISED',
  VERIFIED: 'VERIFIED',
  SEAT_ALLOTTED: 'SEAT_ALLOTTED',
  WAITLISTED: 'WAITLISTED',
  ENROLLED: 'ENROLLED',
  REJECTED: 'REJECTED',
} as const;
export type AppStatusType = (typeof AppStatus)[keyof typeof AppStatus];

export const DocType = {
  CLASS_X_MARKSHEET: 'CLASS_X_MARKSHEET',
  CLASS_XII_MARKSHEET: 'CLASS_XII_MARKSHEET',
  ENTRANCE_SCORECARD: 'ENTRANCE_SCORECARD',
  PHOTO_SIGNATURE: 'PHOTO_SIGNATURE',
  GOVT_PHOTO_ID: 'GOVT_PHOTO_ID',
  CATEGORY_CERTIFICATE: 'CATEGORY_CERTIFICATE',
} as const;
export type DocTypeType = (typeof DocType)[keyof typeof DocType];

export const VerifyStatus = {
  PENDING: 'PENDING',
  VERIFIED: 'VERIFIED',
  QUERY_RAISED: 'QUERY_RAISED',
} as const;
export type VerifyStatusType = (typeof VerifyStatus)[keyof typeof VerifyStatus];

export const AllocStatus = {
  OFFERED: 'OFFERED',
  CONFIRMED: 'CONFIRMED',
  WAITLISTED: 'WAITLISTED',
  EXPIRED: 'EXPIRED',
  SUPERSEDED: 'SUPERSEDED',
} as const;
export type AllocStatusType = (typeof AllocStatus)[keyof typeof AllocStatus];

export const PayStatus = {
  CREATED: 'CREATED',
  VERIFIED: 'VERIFIED',
  FAILED: 'FAILED',
} as const;
export type PayStatusType = (typeof PayStatus)[keyof typeof PayStatus];

export const CATEGORY_LABELS: Record<CategoryType, string> = {
  UNRESERVED: 'General (Open Merit)',
  OBC: 'OBC-NCL',
  SC: 'SC Category',
  ST: 'ST Category',
  EWS: 'EWS Quota',
};

export const CATEGORY_RELAXATION: Record<CategoryType, number> = {
  UNRESERVED: 0,
  EWS: 0,
  OBC: 5,
  SC: 10,
  ST: 10,
};

export const MANDATORY_DOC_TYPES: DocTypeType[] = [
  'CLASS_X_MARKSHEET',
  'CLASS_XII_MARKSHEET',
  'ENTRANCE_SCORECARD',
  'PHOTO_SIGNATURE',
  'GOVT_PHOTO_ID',
];

export const DOC_TYPE_LABELS: Record<DocTypeType, string> = {
  CLASS_X_MARKSHEET: 'Class X Marksheet & DOB Certificate',
  CLASS_XII_MARKSHEET: 'Class XII Marksheet (PCM/Aggregate)',
  ENTRANCE_SCORECARD: 'Entrance Scorecard (JEE Main / OJEE / CAT)',
  PHOTO_SIGNATURE: 'Passport Photo & Digital Signature',
  GOVT_PHOTO_ID: 'Govt Photo ID (Aadhaar / Passport)',
  CATEGORY_CERTIFICATE: 'Statutory Category Certificate (OBC/SC/ST/EWS)',
};

export const SEVEN_STAGES = [
  { key: 'DRAFT', label: 'Draft Saved', step: 1 },
  { key: 'SUBMITTED', label: 'Submitted', step: 2 },
  { key: 'VERIFIED', label: 'Docs Verified', step: 3 },
  { key: 'MERIT_LISTED', label: 'Merit Listed', step: 4 },
  { key: 'SEAT_ALLOTTED', label: 'Seat Allotted', step: 5 },
  { key: 'FEE_PAID', label: 'Fee Payment', step: 6 },
  { key: 'ENROLLED', label: 'Enrolled', step: 7 },
] as const;

export interface ProgramWithQuotas {
  program_id: number;
  code: string;
  title: string;
  degree_level: string;
  department: string;
  duration_years: number;
  total_intake: number;
  min_cutoff_pct: number;
  annual_fee: number;
  prev_year_cutoff: number;
  quotas: {
    quota_id: number;
    category: CategoryType;
    allocated_seats: number;
    filled_seats: number;
    vacant_seats: number;
    cutoff_score: number;
    version: number;
  }[];
  eligible?: boolean;
  eligibilityReason?: string;
  predictedComposite?: number;
}
