/**
 * ShiftPilot Rule Engine
 * Evaluates rules for the automatic schedule generation
 */

import { RuleCondition, RuleAction, ConflictInfo, RulePriority } from "@/types";
import { Employee, ShiftType, Assignment, Rule } from "@prisma/client";
import { differenceInHours, isSameDay, addDays, subDays, getDay } from "date-fns";

interface EvaluationContext {
  employee: Employee;
  shiftType: ShiftType;
  date: Date;
  existingAssignments: Assignment[];
  allAssignments: Assignment[];
  allEmployees: Employee[];
  allShiftTypes: ShiftType[];
}

interface RuleEvaluationResult {
  passed: boolean;
  conflicts: ConflictInfo[];
}

export class RuleEngine {
  private rules: Rule[];

  constructor(rules: Rule[]) {
    // Sort rules by priority: HARD first, then SOFT, then WISH
    this.rules = [...rules].sort((a, b) => {
      const priorityOrder: Record<string, number> = {
        HARD: 0,
        SOFT: 1,
        WISH: 2,
      };
      return (priorityOrder[a.priority] ?? 99) - (priorityOrder[b.priority] ?? 99);
    });
  }

  /**
   * Evaluate all rules for a potential assignment
   */
  evaluateAssignment(context: EvaluationContext): RuleEvaluationResult {
    const conflicts: ConflictInfo[] = [];
    let passed = true;

    for (const rule of this.rules) {
      if (!rule.isActive) continue;

      // Check if rule applies to this employee
      if (rule.employeeId && rule.employeeId !== context.employee.id) {
        continue;
      }

      const ruleResult = this.evaluateRule(rule, context);

      if (!ruleResult.passed) {
        const conflict: ConflictInfo = {
          type: this.mapPriorityToConflictType(rule.priority as RulePriority),
          ruleId: rule.id,
          ruleName: rule.name,
          message: ruleResult.message || `Regel "${rule.name}" verletzt`,
          affectedEmployeeIds: [context.employee.id],
          affectedDates: [context.date],
        };

        conflicts.push(conflict);

        // HARD rules cause immediate failure
        if (rule.priority === "HARD") {
          passed = false;
        }
      }
    }

    return { passed, conflicts };
  }

  /**
   * Evaluate a single rule
   */
  private evaluateRule(
    rule: Rule,
    context: EvaluationContext
  ): { passed: boolean; message?: string } {
    // Parse conditions and actions from JSON strings (SQLite stores them as strings)
    const conditions: RuleCondition[] = typeof rule.conditions === 'string'
      ? JSON.parse(rule.conditions)
      : (rule.conditions as RuleCondition[]);
    const actions: RuleAction[] = typeof rule.actions === 'string'
      ? JSON.parse(rule.actions)
      : (rule.actions as RuleAction[]);

    // Check if all conditions are met
    const conditionsMet = this.evaluateConditions(conditions, context);

    // If conditions are met, the rule's action should be applied
    // For blocking rules, if conditions are met, the assignment should be blocked
    if (conditionsMet) {
      for (const action of actions) {
        if (action.type === "block_assignment") {
          return {
            passed: false,
            message: action.message || `Zuweisung durch Regel "${rule.name}" blockiert`,
          };
        }
        if (action.type === "show_warning") {
          return {
            passed: false,
            message: action.message || `Warnung: ${rule.name}`,
          };
        }
      }
    }

    return { passed: true };
  }

  /**
   * Evaluate all conditions (AND logic by default)
   */
  private evaluateConditions(
    conditions: RuleCondition[],
    context: EvaluationContext
  ): boolean {
    return conditions.every((condition) =>
      this.evaluateCondition(condition, context)
    );
  }

  /**
   * Evaluate a single condition
   */
  private evaluateCondition(
    condition: RuleCondition,
    context: EvaluationContext
  ): boolean {
    const { type, operator, value } = condition;

    switch (type) {
      case "consecutive_work_days":
        return this.evaluateConsecutiveWorkDays(context, operator, value as number);

      case "rest_time_hours":
        return this.evaluateRestTime(context, operator, value as number);

      case "monthly_shifts_count":
        return this.evaluateMonthlyShifts(context, operator, value as number);

      case "weekday":
        return this.evaluateWeekday(context, operator, value as string);

      case "shift_type":
        return this.evaluateShiftType(context, operator, value as string);

      case "shift_staffing":
        return this.evaluateShiftStaffing(context, operator, value as number);

      default:
        console.warn(`Unknown condition type: ${type}`);
        return false;
    }
  }

  /**
   * Evaluate consecutive work days condition
   */
  private evaluateConsecutiveWorkDays(
    context: EvaluationContext,
    operator: string,
    threshold: number
  ): boolean {
    let consecutiveDays = 0;

    // Count consecutive work days before the target date
    for (let i = 1; i <= 30; i++) {
      const checkDate = subDays(context.date, i);
      const hasAssignment = context.existingAssignments.some((a) =>
        isSameDay(new Date(a.date), checkDate)
      );

      if (hasAssignment) {
        consecutiveDays++;
      } else {
        break;
      }
    }

    // The new assignment would add one more day
    const totalConsecutive = consecutiveDays + 1;

    return this.compareValues(totalConsecutive, operator, threshold);
  }

  /**
   * Evaluate rest time between shifts
   */
  private evaluateRestTime(
    context: EvaluationContext,
    operator: string,
    threshold: number
  ): boolean {
    // Find the most recent assignment
    const previousDay = subDays(context.date, 1);
    const previousAssignment = context.existingAssignments.find((a) =>
      isSameDay(new Date(a.date), previousDay)
    );

    if (!previousAssignment) {
      return false; // No previous assignment, rest time is infinite
    }

    // Get the shift types
    const previousShiftType = context.allShiftTypes.find(
      (st) => st.id === previousAssignment.shiftTypeId
    );

    if (!previousShiftType) {
      return false;
    }

    // Calculate rest time
    const prevEndTime = this.parseTime(previousShiftType.endTime);
    const currentStartTime = this.parseTime(context.shiftType.startTime);

    // Assume previous shift ended yesterday, current shift starts today
    const prevEnd = new Date(previousDay);
    prevEnd.setHours(prevEndTime.hours, prevEndTime.minutes);

    const currentStart = new Date(context.date);
    currentStart.setHours(currentStartTime.hours, currentStartTime.minutes);

    // Handle overnight shifts
    if (prevEndTime.hours < 6) {
      prevEnd.setDate(prevEnd.getDate() + 1);
    }

    const restHours = differenceInHours(currentStart, prevEnd);

    return this.compareValues(restHours, operator, threshold);
  }

  /**
   * Evaluate monthly shift count
   */
  private evaluateMonthlyShifts(
    context: EvaluationContext,
    operator: string,
    threshold: number
  ): boolean {
    const targetMonth = context.date.getMonth();
    const targetYear = context.date.getFullYear();

    const monthlyAssignments = context.existingAssignments.filter((a) => {
      const assignmentDate = new Date(a.date);
      return (
        assignmentDate.getMonth() === targetMonth &&
        assignmentDate.getFullYear() === targetYear
      );
    });

    // Adding one for the potential new assignment
    const totalMonthly = monthlyAssignments.length + 1;

    return this.compareValues(totalMonthly, operator, threshold);
  }

  /**
   * Evaluate weekday condition
   */
  private evaluateWeekday(
    context: EvaluationContext,
    operator: string,
    targetWeekday: string
  ): boolean {
    const weekdayMap: Record<string, number> = {
      sunday: 0,
      monday: 1,
      tuesday: 2,
      wednesday: 3,
      thursday: 4,
      friday: 5,
      saturday: 6,
    };

    const actualWeekday = getDay(context.date);
    const targetDay = weekdayMap[targetWeekday.toLowerCase()];

    if (operator === "equals") {
      return actualWeekday === targetDay;
    } else if (operator === "not_equals") {
      return actualWeekday !== targetDay;
    }

    return false;
  }

  /**
   * Evaluate shift type condition
   */
  private evaluateShiftType(
    context: EvaluationContext,
    operator: string,
    targetShiftTypeId: string
  ): boolean {
    if (operator === "equals") {
      return context.shiftType.id === targetShiftTypeId;
    } else if (operator === "not_equals") {
      return context.shiftType.id !== targetShiftTypeId;
    }

    return false;
  }

  /**
   * Evaluate shift staffing condition
   */
  private evaluateShiftStaffing(
    context: EvaluationContext,
    operator: string,
    threshold: number
  ): boolean {
    // Count current staffing for this shift type on this date
    const currentStaffing = context.allAssignments.filter(
      (a) =>
        a.shiftTypeId === context.shiftType.id &&
        isSameDay(new Date(a.date), context.date)
    ).length;

    return this.compareValues(currentStaffing, operator, threshold);
  }

  /**
   * Compare two values using an operator
   */
  private compareValues(
    actual: number,
    operator: string,
    expected: number
  ): boolean {
    switch (operator) {
      case "equals":
        return actual === expected;
      case "not_equals":
        return actual !== expected;
      case "greater_than":
        return actual > expected;
      case "less_than":
        return actual < expected;
      case "greater_than_or_equal":
        return actual >= expected;
      case "less_than_or_equal":
        return actual <= expected;
      default:
        return false;
    }
  }

  /**
   * Parse time string to hours and minutes
   */
  private parseTime(timeString: string): { hours: number; minutes: number } {
    const [hours, minutes] = timeString.split(":").map(Number);
    return { hours, minutes };
  }

  /**
   * Map rule priority to conflict type
   */
  private mapPriorityToConflictType(
    priority: RulePriority
  ): "hard" | "soft" | "info" {
    switch (priority) {
      case "HARD":
        return "hard";
      case "SOFT":
        return "soft";
      case "WISH":
        return "info";
    }
  }

  /**
   * Get all HARD rules
   */
  getHardRules(): Rule[] {
    return this.rules.filter((r) => r.priority === "HARD" && r.isActive);
  }

  /**
   * Get all SOFT rules
   */
  getSoftRules(): Rule[] {
    return this.rules.filter((r) => r.priority === "SOFT" && r.isActive);
  }

  /**
   * Get all WISH rules
   */
  getWishRules(): Rule[] {
    return this.rules.filter((r) => r.priority === "WISH" && r.isActive);
  }
}
