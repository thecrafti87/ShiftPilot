/**
 * ShiftPilot Scheduler
 * Constraint-Satisfaction Algorithm for automatic schedule generation
 */

import { prisma } from "@/lib/db";
import { RuleEngine } from "./rule-engine";
import {
  SchedulerOptions,
  SchedulerResult,
  AssignmentData,
  ConflictInfo,
  ScheduleStatistics,
  EmployeePreferences,
  ShiftCategory,
  DEFAULT_EMPLOYEE_PREFERENCES,
} from "@/types";
import { Employee, ShiftType, Rule, Assignment, VacationRequest } from "@prisma/client";
import { eachDayOfInterval, isSameDay, isWeekend, format } from "date-fns";
import { UTCDate } from "@date-fns/utc";

interface EmployeeWithRelations extends Employee {
  qualifications: { id: string }[];
  vacationRequests: VacationRequest[];
  requiresShiftRotation: boolean;
  preferences: string;
}

/**
 * Parse employee preferences from JSON string
 */
function parsePreferences(prefString: string): EmployeePreferences {
  try {
    const parsed = JSON.parse(prefString || "{}");
    return {
      unavailableDays: parsed.unavailableDays || [],
      allowedShiftTypeIds: parsed.allowedShiftTypeIds || [],
      shiftTargets: parsed.shiftTargets || [],
    };
  } catch {
    return { ...DEFAULT_EMPLOYEE_PREFERENCES };
  }
}

// ShiftCategory imported from @/types

interface ShiftRotationTracking {
  employeeId: string;
  workedCategories: Set<ShiftCategory>;
}

interface ShiftTypeWithRelations extends ShiftType {
  requiredQualifications: { id: string }[];
}

interface ScheduleSlot {
  date: Date;
  shiftType: ShiftTypeWithRelations;
  minStaffing: number;
  maxStaffing: number;
  assignedEmployees: string[];
}

export class Scheduler {
  private tenantId: string;
  private options: SchedulerOptions;
  private ruleEngine!: RuleEngine;
  private employees: EmployeeWithRelations[] = [];
  private shiftTypes: ShiftTypeWithRelations[] = [];
  private rules: Rule[] = [];
  private existingAssignments: Assignment[] = [];
  private slots: ScheduleSlot[] = [];
  private generatedAssignments: AssignmentData[] = [];
  private conflicts: ConflictInfo[] = [];
  private shiftRotationTracking: Map<string, Set<ShiftCategory>> = new Map();
  // Track shift category counts per employee for shift targets
  private shiftCategoryCount: Map<string, Map<ShiftCategory, number>> = new Map();

  constructor(options: SchedulerOptions) {
    this.tenantId = options.tenantId;
    this.options = options;
  }

  /**
   * Generate a schedule for the specified period
   */
  async generate(): Promise<SchedulerResult> {
    // Load data
    await this.loadData();

    // Initialize rule engine
    this.ruleEngine = new RuleEngine(this.rules);

    // Initialize shift rotation tracking for employees who need it
    this.initializeShiftRotationTracking();

    // Create slots for each day and shift type
    this.createSlots();

    // Load existing assignments if in append mode
    if (this.options.mode === "append") {
      this.loadExistingAssignments();
    }

    // Run the constraint satisfaction algorithm
    this.runCSP();

    // Check shift rotation requirements and add warnings
    this.checkShiftRotationRequirements();

    // Calculate statistics
    const statistics = this.calculateStatistics();

    return {
      success: this.conflicts.filter((c) => c.type === "hard").length === 0,
      assignments: this.generatedAssignments,
      conflicts: this.conflicts,
      statistics,
    };
  }

  /**
   * Load all required data from the database
   */
  private async loadData(): Promise<void> {
    const [employees, shiftTypes, rules, existingAssignments] = await Promise.all([
      prisma.employee.findMany({
        where: {
          tenantId: this.tenantId,
          contractStart: { lte: this.options.periodEnd },
          OR: [
            { contractEnd: null },
            { contractEnd: { gte: this.options.periodStart } },
          ],
        },
        include: {
          qualifications: { select: { id: true } },
          vacationRequests: {
            where: {
              status: "APPROVED",
              OR: [
                {
                  startDate: { lte: this.options.periodEnd },
                  endDate: { gte: this.options.periodStart },
                },
              ],
            },
          },
        },
      }),
      prisma.shiftType.findMany({
        where: {
          tenantId: this.tenantId,
          isActive: true,
        },
        include: {
          requiredQualifications: { select: { id: true } },
        },
      }),
      prisma.rule.findMany({
        where: {
          tenantId: this.tenantId,
          isActive: true,
        },
      }),
      prisma.assignment.findMany({
        where: {
          schedule: {
            tenantId: this.tenantId,
          },
          date: {
            gte: this.options.periodStart,
            lte: this.options.periodEnd,
          },
        },
      }),
    ]);

    this.employees = employees;
    this.shiftTypes = shiftTypes;
    this.rules = rules;
    this.existingAssignments = existingAssignments;
  }

  /**
   * Create schedule slots for each day and shift type
   */
  private createSlots(): void {
    // Iterate days in UTC so each slot date is UTC midnight. This keeps the
    // stored assignment dates timezone independent and makes weekday/month
    // checks (here and in the rule engine) resolve to the correct calendar
    // day regardless of the server timezone.
    const days = eachDayOfInterval({
      start: new UTCDate(this.options.periodStart),
      end: new UTCDate(this.options.periodEnd),
    });

    for (const day of days) {
      for (const shiftType of this.shiftTypes) {
        this.slots.push({
          date: day,
          shiftType,
          minStaffing: 0, // Default 0 - can be increased via rules
          maxStaffing: 10, // Default, can be modified by rules
          assignedEmployees: [],
        });
      }
    }
  }

  /**
   * Load existing assignments into slots
   */
  private loadExistingAssignments(): void {
    for (const assignment of this.existingAssignments) {
      if (this.options.respectFixedAssignments && assignment.isManual) {
        const slot = this.slots.find(
          (s) =>
            isSameDay(s.date, new UTCDate(assignment.date)) &&
            s.shiftType.id === assignment.shiftTypeId
        );
        if (slot) {
          slot.assignedEmployees.push(assignment.employeeId);
          this.generatedAssignments.push({
            employeeId: assignment.employeeId,
            shiftTypeId: assignment.shiftTypeId,
            date: new UTCDate(assignment.date),
            isManual: true,
            conflictFlags: [],
          });

          // Track shift rotation for existing assignments
          this.updateShiftRotationTracking(assignment.employeeId, slot.shiftType);
        }
      }
    }
  }

  /**
   * Run the Constraint Satisfaction Problem algorithm
   */
  private runCSP(): void {
    // Sort slots by difficulty (slots with fewer available employees first)
    const sortedSlots = [...this.slots].sort((a, b) => {
      const availableA = this.getAvailableEmployees(a).length;
      const availableB = this.getAvailableEmployees(b).length;
      return availableA - availableB;
    });

    // Try to fill each slot
    for (const slot of sortedSlots) {
      this.fillSlot(slot);
    }
  }

  /**
   * Fill a single slot with employees
   */
  private fillSlot(slot: ScheduleSlot): void {
    const availableEmployees = this.getAvailableEmployees(slot);

    // Sort employees by fairness and shift rotation needs
    const sortedEmployees = this.sortByFairness(availableEmployees, slot.shiftType);

    // Target: fill at least 1 employee per slot, up to maxStaffing
    const targetStaffing = Math.max(slot.minStaffing, 1);

    // Fill until target staffing is reached or no more employees available
    while (
      slot.assignedEmployees.length < targetStaffing &&
      slot.assignedEmployees.length < slot.maxStaffing &&
      sortedEmployees.length > 0
    ) {
      const employee = sortedEmployees.shift()!;
      const result = this.tryAssign(employee, slot);

      if (result.success) {
        slot.assignedEmployees.push(employee.id);
        this.generatedAssignments.push({
          employeeId: employee.id,
          shiftTypeId: slot.shiftType.id,
          date: slot.date,
          isManual: false,
          conflictFlags: result.conflicts.map((c) => c.message),
        });

        // Update shift rotation tracking
        this.updateShiftRotationTracking(employee.id, slot.shiftType);

        // Add soft/info conflicts to the list
        this.conflicts.push(
          ...result.conflicts.filter((c) => c.type !== "hard")
        );
      }
    }

    // Check if minimum staffing was not reached (only if minStaffing > 0)
    if (slot.minStaffing > 0 && slot.assignedEmployees.length < slot.minStaffing) {
      this.conflicts.push({
        type: "hard",
        ruleName: "Mindestbesetzung",
        message: `Mindestbesetzung für ${slot.shiftType.name} am ${format(
          slot.date,
          "dd.MM.yyyy"
        )} nicht erreicht (${slot.assignedEmployees.length}/${slot.minStaffing})`,
        affectedEmployeeIds: [],
        affectedDates: [slot.date],
      });
    }
  }

  /**
   * Get available employees for a slot
   */
  private getAvailableEmployees(slot: ScheduleSlot): EmployeeWithRelations[] {
    return this.employees.filter((employee) => {
      // Check if already assigned to this slot
      if (slot.assignedEmployees.includes(employee.id)) {
        return false;
      }

      // Check if employee is already assigned to another shift on this day
      const hasAssignmentToday = this.generatedAssignments.some(
        (a) => a.employeeId === employee.id && isSameDay(a.date, slot.date)
      );
      if (hasAssignmentToday) {
        return false;
      }

      // Check if on vacation
      const isOnVacation = employee.vacationRequests.some(
        (vr) =>
          new Date(vr.startDate) <= slot.date && new Date(vr.endDate) >= slot.date
      );
      if (isOnVacation) {
        return false;
      }

      // Check if contract is valid
      if (new Date(employee.contractStart) > slot.date) {
        return false;
      }
      if (employee.contractEnd && new Date(employee.contractEnd) < slot.date) {
        return false;
      }

      // Check qualifications
      const hasRequiredQualifications = slot.shiftType.requiredQualifications.every(
        (req) => employee.qualifications.some((eq) => eq.id === req.id)
      );
      if (!hasRequiredQualifications) {
        return false;
      }

      // Check employee preferences
      const prefs = parsePreferences(employee.preferences);

      // Check weekday availability (0=Sunday, 1=Monday, ..., 6=Saturday)
      const dayOfWeek = slot.date.getDay();
      if (prefs.unavailableDays.includes(dayOfWeek)) {
        return false;
      }

      // Check allowed shift types (empty = all allowed)
      if (prefs.allowedShiftTypeIds.length > 0 && !prefs.allowedShiftTypeIds.includes(slot.shiftType.id)) {
        return false;
      }

      // Check if employee has reached their max for this shift category
      const category = this.classifyShiftType(slot.shiftType);
      const targetForCategory = prefs.shiftTargets.find((t) => t.category === category);
      if (targetForCategory && targetForCategory.max > 0) {
        const currentCount = this.getEmployeeCategoryCount(employee.id, category);
        if (currentCount >= targetForCategory.max) {
          return false;
        }
      }

      return true;
    });
  }

  /**
   * Sort employees by fairness and shift rotation needs
   * Employees who need this shift category for rotation bonus get priority
   */
  private sortByFairness(
    employees: EmployeeWithRelations[],
    shiftType: ShiftTypeWithRelations
  ): EmployeeWithRelations[] {
    const category = this.classifyShiftType(shiftType);

    return [...employees].sort((a, b) => {
      // Priority 0: Employees who haven't reached their min target for this category
      const prefsA = parsePreferences(a.preferences);
      const prefsB = parsePreferences(b.preferences);
      const targetA = prefsA.shiftTargets.find((t) => t.category === category);
      const targetB = prefsB.shiftTargets.find((t) => t.category === category);
      const countA = this.getEmployeeCategoryCount(a.id, category);
      const countB = this.getEmployeeCategoryCount(b.id, category);
      const aNeedMin = targetA && targetA.min > 0 && countA < targetA.min;
      const bNeedMin = targetB && targetB.min > 0 && countB < targetB.min;

      if (aNeedMin && !bNeedMin) {
        return -1; // a gets priority (needs more to reach min)
      }
      if (bNeedMin && !aNeedMin) {
        return 1; // b gets priority
      }

      // Priority 1: Employees who need this shift category for rotation bonus
      const aNeedsCategory = this.employeeNeedsCategory(a.id, category);
      const bNeedsCategory = this.employeeNeedsCategory(b.id, category);

      if (aNeedsCategory && !bNeedsCategory) {
        return -1; // a gets priority
      }
      if (bNeedsCategory && !aNeedsCategory) {
        return 1; // b gets priority
      }

      // Priority 2: Normalize by weekly hours to ensure fairness
      const assignmentsA = this.generatedAssignments.filter(
        (ass) => ass.employeeId === a.id
      ).length;
      const assignmentsB = this.generatedAssignments.filter(
        (ass) => ass.employeeId === b.id
      ).length;

      const normalizedA = assignmentsA / (a.weeklyHours / 40);
      const normalizedB = assignmentsB / (b.weeklyHours / 40);

      return normalizedA - normalizedB;
    });
  }

  /**
   * Try to assign an employee to a slot
   */
  private tryAssign(
    employee: EmployeeWithRelations,
    slot: ScheduleSlot
  ): { success: boolean; conflicts: ConflictInfo[] } {
    // Get all assignments for this employee (existing + generated)
    const employeeAssignments = [
      ...this.existingAssignments.filter((a) => a.employeeId === employee.id),
      ...this.generatedAssignments
        .filter((a) => a.employeeId === employee.id)
        .map((a) => ({
          id: "",
          scheduleId: "",
          employeeId: a.employeeId,
          shiftTypeId: a.shiftTypeId,
          date: a.date,
          isManual: a.isManual,
          conflictFlags: {},
          createdAt: new Date(),
          updatedAt: new Date(),
        })),
    ] as Assignment[];

    // Evaluate rules
    const result = this.ruleEngine.evaluateAssignment({
      employee,
      shiftType: slot.shiftType,
      date: slot.date,
      existingAssignments: employeeAssignments,
      allAssignments: [
        ...this.existingAssignments,
        ...this.generatedAssignments.map((a) => ({
          id: "",
          scheduleId: "",
          employeeId: a.employeeId,
          shiftTypeId: a.shiftTypeId,
          date: a.date,
          isManual: a.isManual,
          conflictFlags: {},
          createdAt: new Date(),
          updatedAt: new Date(),
        })),
      ] as Assignment[],
      allEmployees: this.employees,
      allShiftTypes: this.shiftTypes,
    });

    return {
      success: result.passed,
      conflicts: result.conflicts,
    };
  }

  /**
   * Calculate schedule statistics
   */
  private calculateStatistics(): ScheduleStatistics {
    const totalShifts = this.slots.length;
    const filledShifts = this.slots.filter(
      (s) => s.assignedEmployees.length > 0
    ).length;
    const openShifts = totalShifts - filledShifts;

    const hardConflicts = this.conflicts.filter((c) => c.type === "hard").length;
    const softConflicts = this.conflicts.filter((c) => c.type === "soft").length;

    // Calculate average hours per employee
    const employeeAssignmentCounts = new Map<string, number>();
    for (const assignment of this.generatedAssignments) {
      const current = employeeAssignmentCounts.get(assignment.employeeId) || 0;
      employeeAssignmentCounts.set(assignment.employeeId, current + 1);
    }

    const avgHours =
      employeeAssignmentCounts.size > 0
        ? Array.from(employeeAssignmentCounts.values()).reduce((a, b) => a + b, 0) /
          employeeAssignmentCounts.size * 8 // Assume 8 hours per shift
        : 0;

    // Calculate fairness score (0-100, higher is better)
    const counts = Array.from(employeeAssignmentCounts.values());
    const mean = counts.length > 0 ? counts.reduce((a, b) => a + b, 0) / counts.length : 0;
    const variance =
      counts.length > 0
        ? counts.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / counts.length
        : 0;
    const stdDev = Math.sqrt(variance);
    const fairnessScore = mean > 0 ? Math.max(0, 100 - (stdDev / mean) * 100) : 100;

    return {
      totalShifts,
      filledShifts,
      openShifts,
      hardConflicts,
      softConflicts,
      averageHoursPerEmployee: Math.round(avgHours * 10) / 10,
      fairnessScore: Math.round(fairnessScore),
    };
  }

  /**
   * Classify a shift type by its start time into Früh/Mittag/Nacht
   * - Früh (Early): 04:00 - 09:59
   * - Mittag (Midday): 10:00 - 15:59
   * - Nacht (Night): 16:00 - 03:59
   */
  private classifyShiftType(shiftType: ShiftTypeWithRelations): ShiftCategory {
    const [hours] = shiftType.startTime.split(":").map(Number);

    if (hours >= 4 && hours < 10) {
      return "FRUEH";
    } else if (hours >= 10 && hours < 16) {
      return "MITTAG";
    } else {
      return "NACHT";
    }
  }

  /**
   * Initialize shift rotation tracking for employees who need it
   */
  private initializeShiftRotationTracking(): void {
    for (const employee of this.employees) {
      if (employee.requiresShiftRotation) {
        this.shiftRotationTracking.set(employee.id, new Set());
      }
    }
  }

  /**
   * Update shift rotation tracking when an assignment is made
   */
  private updateShiftRotationTracking(employeeId: string, shiftType: ShiftTypeWithRelations): void {
    const tracking = this.shiftRotationTracking.get(employeeId);
    if (tracking) {
      const category = this.classifyShiftType(shiftType);
      tracking.add(category);
    }

    // Also update shift category count
    this.incrementCategoryCount(employeeId, this.classifyShiftType(shiftType));
  }

  /**
   * Get the current count of shifts in a category for an employee
   */
  private getEmployeeCategoryCount(employeeId: string, category: ShiftCategory): number {
    const employeeCounts = this.shiftCategoryCount.get(employeeId);
    if (!employeeCounts) return 0;
    return employeeCounts.get(category) || 0;
  }

  /**
   * Increment the category count for an employee
   */
  private incrementCategoryCount(employeeId: string, category: ShiftCategory): void {
    if (!this.shiftCategoryCount.has(employeeId)) {
      this.shiftCategoryCount.set(employeeId, new Map());
    }
    const employeeCounts = this.shiftCategoryCount.get(employeeId)!;
    const current = employeeCounts.get(category) || 0;
    employeeCounts.set(category, current + 1);
  }

  /**
   * Check if an employee still needs a specific shift category for rotation bonus
   */
  private employeeNeedsCategory(employeeId: string, category: ShiftCategory): boolean {
    const tracking = this.shiftRotationTracking.get(employeeId);
    if (!tracking) {
      return false; // Employee doesn't require shift rotation
    }
    return !tracking.has(category);
  }

  /**
   * Get missing shift categories for an employee
   */
  private getMissingCategories(employeeId: string): ShiftCategory[] {
    const tracking = this.shiftRotationTracking.get(employeeId);
    if (!tracking) {
      return [];
    }
    const allCategories: ShiftCategory[] = ["FRUEH", "MITTAG", "NACHT"];
    return allCategories.filter(cat => !tracking.has(cat));
  }

  /**
   * Check shift rotation requirements at the end and add warnings
   */
  private checkShiftRotationRequirements(): void {
    for (const employee of this.employees) {
      // Check shift rotation (Wechselschicht-Zulage)
      if (employee.requiresShiftRotation) {
        const missing = this.getMissingCategories(employee.id);
        if (missing.length > 0) {
          const categoryNames = missing.map(cat => {
            switch (cat) {
              case "FRUEH": return "Frühschicht";
              case "MITTAG": return "Mittagsschicht";
              case "NACHT": return "Nachtschicht";
            }
          }).join(", ");

          this.conflicts.push({
            type: "soft",
            ruleName: "Wechselschicht-Zulage",
            message: `${employee.name} benötigt noch: ${categoryNames} für Wechselschicht-Zulage`,
            affectedEmployeeIds: [employee.id],
            affectedDates: [],
          });
        }
      }

      // Check shift targets (min not reached)
      const prefs = parsePreferences(employee.preferences);
      for (const target of prefs.shiftTargets) {
        if (target.min > 0) {
          const count = this.getEmployeeCategoryCount(employee.id, target.category);
          if (count < target.min) {
            const catName = this.getCategoryName(target.category);
            this.conflicts.push({
              type: "info",
              ruleName: "Schichtziel",
              message: `${employee.name}: ${catName} nur ${count}/${target.min} (Minimum nicht erreicht)`,
              affectedEmployeeIds: [employee.id],
              affectedDates: [],
            });
          }
        }
      }
    }
  }

  /**
   * Get human-readable category name
   */
  private getCategoryName(category: ShiftCategory): string {
    switch (category) {
      case "FRUEH": return "Frühschicht";
      case "MITTAG": return "Mittagsschicht";
      case "NACHT": return "Nachtschicht";
    }
  }
}

/**
 * Generate a schedule for the given options
 */
export async function generateSchedule(
  options: SchedulerOptions
): Promise<SchedulerResult> {
  const scheduler = new Scheduler(options);
  return scheduler.generate();
}
