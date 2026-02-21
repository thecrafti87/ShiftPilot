// ShiftPilot Type Definitions

// ============================================
// Enum Types (as strings for SQLite compatibility)
// ============================================

export type UserRole = "ADMIN" | "EMPLOYEE";
export type EmploymentType = "VOLLZEIT" | "TEILZEIT" | "MINIJOB" | "WERKSTUDENT";
export type RulePriority = "HARD" | "SOFT" | "WISH";
export type RuleScope = "GLOBAL" | "INDIVIDUAL";
export type ScheduleStatus = "DRAFT" | "PUBLISHED";
export type VacationStatus = "PENDING" | "APPROVED" | "REJECTED";

// ============================================
// Shift Categories
// ============================================

export type ShiftCategory = "FRUEH" | "MITTAG" | "NACHT";

// ============================================
// Employee Preferences
// ============================================

export interface ShiftTarget {
  category: ShiftCategory;
  min: number;
  max: number;
}

export interface EmployeePreferences {
  // Verfügbarkeit pro Wochentag (0=Sonntag, 1=Montag, ..., 6=Samstag)
  unavailableDays: number[];

  // Erlaubte Schichttypen (leer = alle erlaubt)
  allowedShiftTypeIds: string[];

  // Schicht-Verteilungsziele pro Monat
  shiftTargets: ShiftTarget[];
}

export const DEFAULT_EMPLOYEE_PREFERENCES: EmployeePreferences = {
  unavailableDays: [],
  allowedShiftTypeIds: [],
  shiftTargets: [],
};

// ============================================
// Rule Engine Types
// ============================================

export type ConditionType =
  | "weekday"
  | "shift_type"
  | "has_qualification"
  | "monthly_shifts_count"
  | "shift_staffing"
  | "consecutive_work_days"
  | "consecutive_off_days"
  | "date_range"
  | "department"
  | "employment_type"
  | "rest_time_hours";

export type ConditionOperator =
  | "equals"
  | "not_equals"
  | "greater_than"
  | "less_than"
  | "greater_than_or_equal"
  | "less_than_or_equal"
  | "in"
  | "not_in";

export interface RuleCondition {
  type: ConditionType;
  operator: ConditionOperator;
  value: string | number | boolean | string[] | number[];
}

export type ActionType =
  | "block_assignment"
  | "allow_assignment"
  | "set_min_staffing"
  | "set_max_staffing"
  | "adjust_shift_duration"
  | "mark_bonus"
  | "show_warning"
  | "require_qualification";

export interface RuleAction {
  type: ActionType;
  value?: string | number | boolean;
  message?: string;
}

export interface RuleConfig {
  conditions: RuleCondition[];
  conditionOperator?: "AND" | "OR";
  actions: RuleAction[];
}

// ============================================
// Scheduler Types
// ============================================

export interface SchedulerOptions {
  tenantId: string;
  periodStart: Date;
  periodEnd: Date;
  mode: "new" | "append";
  respectFixedAssignments: boolean;
  simulationMode: boolean;
}

export interface SchedulerResult {
  success: boolean;
  assignments: AssignmentData[];
  conflicts: ConflictInfo[];
  statistics: ScheduleStatistics;
}

export interface AssignmentData {
  employeeId: string;
  shiftTypeId: string;
  date: Date;
  isManual: boolean;
  conflictFlags: string[];
}

export interface ConflictInfo {
  type: "hard" | "soft" | "info";
  ruleId?: string;
  ruleName: string;
  message: string;
  affectedEmployeeIds: string[];
  affectedDates: Date[];
}

export interface ScheduleStatistics {
  totalShifts: number;
  filledShifts: number;
  openShifts: number;
  hardConflicts: number;
  softConflicts: number;
  averageHoursPerEmployee: number;
  fairnessScore: number;
}

// ============================================
// API Response Types
// ============================================

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

// ============================================
// Form Types
// ============================================

export interface EmployeeFormData {
  name: string;
  email: string;
  phone?: string;
  departmentId?: string;
  employmentType: EmploymentType;
  weeklyHours: number;
  contractStart: Date;
  contractEnd?: Date;
  qualificationIds?: string[];
  color?: string;
  preferences?: EmployeePreferences;
}

export interface ShiftTypeFormData {
  name: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  color: string;
  requiredQualificationIds?: string[];
}

export interface RuleFormData {
  name: string;
  scope: RuleScope;
  priority: RulePriority;
  employeeId?: string;
  conditions: RuleCondition[];
  actions: RuleAction[];
  isActive: boolean;
}

export interface VacationRequestFormData {
  startDate: Date;
  endDate: Date;
  reason?: string;
}

// ============================================
// Session & Auth Types
// ============================================

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  role: string;
  tenantId: string;
  employeeId: string | null;
}

export interface TenantContext {
  tenantId: string;
  tenantName: string;
  settings: TenantSettings;
}

export interface TenantSettings {
  defaultVacationDays: number;
  defaultRestHours: number;
  maxConsecutiveWorkDays: number;
  minFreeWeekendsPerMonth: number;
  timezone: string;
  locale: string;
  federalState?: string;
}

// ============================================
// Calendar View Types
// ============================================

export interface CalendarDay {
  date: Date;
  isToday: boolean;
  isCurrentMonth: boolean;
  isWeekend: boolean;
  isHoliday: boolean;
  holidayName?: string;
  assignments: CalendarAssignment[];
}

export interface CalendarAssignment {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeColor: string;
  shiftTypeId: string;
  shiftTypeName: string;
  shiftTypeColor: string;
  startTime: string;
  endTime: string;
  hasConflict: boolean;
  conflictType?: "hard" | "soft";
  isManual: boolean;
}

export interface CalendarViewOptions {
  view: "month" | "week" | "day";
  showWeekends: boolean;
  filterByDepartment?: string;
  filterByShiftType?: string;
  filterByEmployee?: string;
}

// ============================================
// Dashboard Statistics Types
// ============================================

export interface DashboardStats {
  totalEmployees: number;
  activeSchedules: number;
  pendingVacationRequests: number;
  upcomingShiftsToday: number;
  openShiftsThisWeek: number;
  hardConflictsCount: number;
  softConflictsCount: number;
  averageStaffingRate: number;
}

// ============================================
// Weekday Types
// ============================================

export type Weekday =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

export const WEEKDAY_LABELS: Record<Weekday, string> = {
  monday: "Montag",
  tuesday: "Dienstag",
  wednesday: "Mittwoch",
  thursday: "Donnerstag",
  friday: "Freitag",
  saturday: "Samstag",
  sunday: "Sonntag",
};
