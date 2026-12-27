import type {
  CategoryType,
  DocTypeType,
  ProgramWithQuotas,
  UserRoleType,
} from '../../shared/types.ts';

// ==================== COMMON API / DOMAIN MODELS ====================

export interface CycleModel {
  cycle_id: number;
  year_label: string;
  open_date?: string;
  close_date?: string;
  merit_publish_date?: string;
  fee_cutoff_date?: string;
  weight_xii: number;
  weight_entrance: number;
}

export interface TelemetryModel {
  total_programs: number;
  total_seats: number;
  total_applications: number;
}

export interface ProgramEligibilityModel extends ProgramWithQuotas {
  effective_cutoff_pct: number;
  min_qualification?: string;
  subject_requirement?: string;
  eligibility_reasons?: string[];
}

export interface EligibilityMatrixResponseModel {
  cycle: CycleModel;
  programs: ProgramEligibilityModel[];
  telemetry: TelemetryModel;
}

export interface ApplicantProfileModel {
  profile_id: number;
  user_id: number;
  full_name: string;
  dob: string;
  gender: string;
  phone: string;
  address: string;
  guardian_name: string;
  category: CategoryType;
  board_x_name: string;
  board_x_pct: number;
  board_xii_name: string;
  board_xii_pct: number;
  board_xii_core_pct: number;
  stream: string;
  entrance_exam: string;
  entrance_roll_no: string;
  entrance_pct: number;
  all_india_rank: number | null;
  dpdp_consent: boolean;
}

export interface ApplicationModel {
  app_id: number;
  application_no: string;
  verification_code?: string;
  status: string;
  composite_score: number | null;
  merit_rank: number | null;
  declaration_accepted: boolean | number;
  submitted_at?: string | null;
  created_at?: string;
  updated_at?: string;
  pref1_prog_id: number;
  pref1_code: string;
  pref1_title: string;
  pref2_prog_id: number | null;
  pref2_code: string | null;
  pref2_title: string | null;
  pref3_prog_id: number | null;
  pref3_code: string | null;
  pref3_title: string | null;
}

export interface DocumentModel {
  doc_id: number;
  app_id: number;
  doc_type: DocTypeType;
  file_name: string;
  mime_type: string;
  file_size?: number;
  file_url: string;
  sha256_hash: string;
  verify_status: string;
  verifier_remarks: string | null;
}

export interface SeatAllocationModel {
  alloc_id: number;
  program_code: string;
  program_title: string;
  annual_fee: number;
  quota_category: string;
  quota_version: number;
  round_no: number;
  status: string;
  waitlist_no: number | null;
  expires_at: string | null;
}

export interface FeePaymentModel {
  pay_id: number;
  alloc_id: number | null;
  fee_type?: 'APPLICATION_FEE' | 'ADMISSION_FEE';
  payment_method?: string | null;
  gateway_order_id: string;
  gateway_payment_id: string | null;
  amount: number;
  status: string;
  receipt_no: string | null;
  paid_at?: string | null;
  created_at?: string;
}

export interface PaymentHistoryResponseModel {
  transactions: FeePaymentModel[];
  application_fee_amount: number;
  application_fee_paid: boolean;
  admission_fee_paid: boolean;
  total_paid: number;
}

export interface NotificationModel {
  notif_id: number;
  subject: string;
  message: string;
  sent_at: string;
}

export interface ApplicantDashboardModel {
  cycle: CycleModel | null;
  profile: ApplicantProfileModel | null;
  application: ApplicationModel | null;
  documents: DocumentModel[];
  allocations: SeatAllocationModel[];
  payments: FeePaymentModel[];
  notifications: NotificationModel[];
}

export interface VerifierApplicationModel {
  app_id: number;
  application_no: string;
  full_name: string;
  email: string;
  category: CategoryType;
  board_x_pct: number;
  board_xii_pct: number;
  board_xii_core_pct: number;
  entrance_pct: number;
  pref1_code: string;
  status: string;
  documents: DocumentModel[];
}

export interface MeritLedgerRowModel {
  app_id: number;
  application_no: string;
  status: string;
  composite_score: number | null;
  merit_rank: number | null;
  full_name: string;
  category: CategoryType;
  board_xii_pct: number;
  entrance_pct: number;
  pref1_code: string;
  allotted_program_code: string | null;
  allotted_quota_category: string | null;
  waitlist_no: number | null;
}

export interface MeritLedgerResponseModel {
  cycle: { cycle_id: number; year_label: string };
  summary: {
    verified_pool: number;
    sanctioned_seats: number;
    seats_allotted: number;
    waitlisted_pool: number;
  };
  ledger: MeritLedgerRowModel[];
}

export interface AnalyticsResponseModel {
  cycle: { cycle_id: number; year_label: string };
  funnel: {
    registered_accounts: number;
    submitted_applications: number;
    docs_verified: number;
    seats_allotted: number;
    fee_paid_enrolled: number;
    total_revenue: number;
  };
  programBreakdown: Array<{
    program_id: number;
    code: string;
    title: string;
    total_intake: number;
    filled_seats: number;
    avg_merit: number | null;
  }>;
  categoryDistribution?: Array<{
    category: CategoryType;
    allocated: number;
    filled: number;
  }>;
}

export interface QuotaAdminRowModel {
  quota_id: number;
  program_code: string;
  program_title: string;
  category: CategoryType;
  allocated_seats: number;
  filled_seats: number;
  cutoff_score: number;
  version: number;
}

export interface CycleAdminResponseModel {
  cycles: Required<CycleModel>[];
  quotas: QuotaAdminRowModel[];
}

export interface AdminUserRowModel {
  user_id: number;
  email: string;
  full_name: string;
  role: UserRoleType;
  active: boolean;
  locked_until: string | null;
  created_at: string;
}

export interface AuditLogRowModel {
  log_id: number;
  created_at: string;
  actor_email: string;
  actor_role: string;
  action: string;
  entity_name: string;
  entity_id: string;
  details: string;
  http_status: number;
}

// ==================== COMMON VALIDATION & PAGINATION HELPERS ====================

export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) return 'Email address is required.';
  if (!/^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(trimmed)) {
    return 'Enter a valid institutional or personal email address.';
  }
  return null;
}

export function validatePassword(password: string, minLen = 6): string | null {
  if (!password) return 'Password is required.';
  if (password.length < minLen) return `Password must be at least ${minLen} characters.`;
  return null;
}

export function validatePercentage(val: number, label: string): string | null {
  if (Number.isNaN(val)) return `${label} must be a valid number.`;
  if (val < 0 || val > 100) return `${label} must be between 0% and 100%.`;
  return null;
}

export function validateRank(val: number | null, label = 'All India Rank'): string | null {
  if (val === null || val === undefined) return null;
  if (!Number.isInteger(val) || val < 1) return `${label} must be a positive whole number.`;
  return null;
}

export function validatePhone(phone: string): string | null {
  if (!phone.trim()) return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 13) {
    return 'Enter a valid 10-digit mobile number (optional +91 prefix).';
  }
  return null;
}

export function validateUploadFile(file: File): string | null {
  const maxBytes = 2 * 1024 * 1024;
  if (file.size === 0) return 'Selected file is empty.';
  if (file.size > maxBytes) {
    return `File exceeds 2 MB limit (${(file.size / (1024 * 1024)).toFixed(2)} MB).`;
  }
  const lower = file.name.toLowerCase();
  if (!lower.endsWith('.pdf') && !lower.endsWith('.jpg') && !lower.endsWith('.jpeg') && !lower.endsWith('.png')) {
    return 'Only PDF, JPEG, or PNG files are allowed.';
  }
  return null;
}

export function paginateList<T>(items: T[], pageIndex: number, pageSize: number) {
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePageIndex = Math.min(Math.max(0, pageIndex), totalPages - 1);
  const start = safePageIndex * pageSize;
  const pagedItems = items.slice(start, start + pageSize);
  return {
    items: pagedItems,
    pageIndex: safePageIndex,
    pageSize,
    totalItems,
    totalPages,
  };
}

export interface CompletenessCheckItemModel {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  missing_fields: string[];
  action_path: string;
  action_label: string;
}

export interface CompletenessResponseModel {
  percentage: number;
  completed_count: number;
  total_count: number;
  ready_to_submit: boolean;
  status_label: string;
  application_no: string | null;
  application_status: string | null;
  items: CompletenessCheckItemModel[];
}

export interface AssistantReplyModel {
  reply: string;
  suggestions: string[];
  quick_links: Array<{ label: string; to: string }>;
}

export interface ScheduleCycleModel {
  cycle_id: number;
  year_label: string;
  open_date: string;
  close_date: string;
  merit_publish_date: string;
  fee_cutoff_date: string;
  window_status: 'UPCOMING' | 'OPEN' | 'CLOSED';
  days_to_open: number;
  days_to_close: number;
}

export interface ScheduleMilestoneModel {
  key: string;
  title: string;
  date: string;
  days_remaining: number;
  status: 'UPCOMING' | 'TODAY' | 'DUE_SOON' | 'PASSED';
  description: string;
}

export interface AnnouncementModel {
  announcement_id: number;
  title: string;
  message: string;
  priority: 'HIGH' | 'IMPORTANT' | 'INFO';
  pinned: boolean;
  deadline_date: string | null;
  created_by_email: string;
  created_at: string;
}

export interface DeadlineReminderModel {
  reminder_key: string;
  title: string;
  due_date: string;
  days_remaining: number;
  urgency: 'CRITICAL' | 'SOON' | 'UPCOMING' | 'COMPLETED';
  channel: string;
  message: string;
}

export interface ScheduleOverviewResponse {
  cycle: ScheduleCycleModel;
  milestones: ScheduleMilestoneModel[];
  announcements: AnnouncementModel[];
  reminders: DeadlineReminderModel[];
}

export interface SupportTicketModel {
  ticket_id: number;
  ticket_no: string;
  student_name: string;
  student_email: string;
  category: string;
  subject: string;
  description: string;
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  admin_reply: string | null;
  resolved_by_email: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SupportTicketListResponse {
  tickets: SupportTicketModel[];
  summary: {
    total: number;
    open: number;
    in_progress: number;
    resolved: number;
  };
}

export interface ReportResponseModel {
  report_type: 'COURSE_WISE' | 'STUDENT_ADMISSIONS' | 'MERIT_LIST';
  title: string;
  cycle_label: string;
  generated_at: string;
  columns: string[];
  rows: string[][];
}

export interface ApplicationSearchRowModel {
  app_id: number;
  application_no: string;
  full_name: string;
  email: string;
  category: string;
  course_code: string;
  course_title: string;
  department: string;
  board_xii_pct: number;
  entrance_pct: number;
  composite_score: number | null;
  merit_rank: number | null;
  status: string;
  allotted_program_code: string | null;
  application_date: string;
}

export interface ApplicationSearchResponseModel {
  results: ApplicationSearchRowModel[];
  total: number;
  filters: {
    courses: string[];
    departments: string[];
    statuses: string[];
  };
}

export interface VerifyLetterResponseModel {
  verified: boolean;
  signature_verified?: boolean;
  verification_code?: string;
  application_no?: string;
  candidate_name?: string;
  category?: string;
  cycle_year?: string;
  application_status?: string;
  merit_rank?: number | null;
  composite_score?: number | null;
  program_code?: string;
  program_title?: string;
  department?: string;
  allotted_quota?: string | null;
  round_no?: number | null;
  allocation_status?: string | null;
  payment_receipt_no?: string | null;
  paid_amount?: number | null;
  verified_at?: string;
  error?: string;
}

export interface WaitlistEntryModel {
  alloc_id: number;
  app_id: number;
  application_no: string;
  full_name: string;
  email: string;
  category: string;
  program_code: string;
  program_title: string;
  quota_category: string;
  round_no: number;
  waitlist_no: number | null;
  merit_rank: number | null;
  composite_score: number | null;
  vacant_seats: number;
  eligible_now: boolean;
  eligible_quota: string | null;
}

export interface WaitlistSeatSummaryModel {
  program_id: number;
  program_code: string;
  program_title: string;
  allocated_seats: number;
  filled_seats: number;
  vacant_seats: number;
  waitlisted_count: number;
}

export interface WaitlistOverviewResponse {
  cycle: { cycle_id: number; year_label: string };
  summary: {
    total_waitlisted: number;
    eligible_now: number;
    total_vacant_seats: number;
  };
  waitlist: WaitlistEntryModel[];
  seat_summary: WaitlistSeatSummaryModel[];
}

export interface ContactMessageModel {
  contact_id: number;
  reference_no: string;
  full_name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  status: 'NEW' | 'REVIEWED' | 'REPLIED';
  admin_notes: string | null;
  reviewed_by_email: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ContactListResponseModel {
  messages: ContactMessageModel[];
  summary: {
    total: number;
    unread_new: number;
    reviewed: number;
    replied: number;
  };
}
