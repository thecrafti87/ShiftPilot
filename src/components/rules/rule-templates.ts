import { ConditionType, ConditionOperator, ActionType } from "@/types";

export interface RuleTemplateCondition {
  type: ConditionType;
  operator: ConditionOperator;
  value?: string | number | boolean | string[] | number[];
}

export interface RuleTemplateAction {
  type: ActionType;
  value?: string | number | boolean;
  message?: string;
}

export interface RuleTemplate {
  id: string;
  name: string;
  description: string;
  sentence: string;
  defaultValue?: number;
  min?: number;
  max?: number;
  isPreset?: boolean;
  selectDay?: boolean;
  condition?: RuleTemplateCondition;
  conditions?: RuleTemplateCondition[];
  action: RuleTemplateAction;
}

export interface RuleCategory {
  id: string;
  name: string;
  description: string;
  icon: string;
  templates: RuleTemplate[];
}

export const WEEKDAYS = [
  { value: 0, label: "Sonntag" },
  { value: 1, label: "Montag" },
  { value: 2, label: "Dienstag" },
  { value: 3, label: "Mittwoch" },
  { value: 4, label: "Donnerstag" },
  { value: 5, label: "Freitag" },
  { value: 6, label: "Samstag" },
];

export const RULE_CATEGORIES: RuleCategory[] = [
  {
    id: "arbeitszeiten",
    name: "Arbeitszeiten & Ruhezeiten",
    description: "Mindestpausen, maximale Arbeitstage",
    icon: "Shield",
    templates: [
      {
        id: "max_consecutive_days",
        name: "Maximale Arbeitstage am Stück",
        description: "Verhindert zu viele aufeinanderfolgende Arbeitstage",
        sentence: "Maximal {value} Arbeitstage am Stück",
        defaultValue: 5,
        min: 1,
        max: 7,
        condition: { type: "consecutive_work_days", operator: "greater_than" },
        action: { type: "block_assignment" },
      },
      {
        id: "min_rest_hours",
        name: "Mindest-Ruhezeit",
        description: "Gesetzliche Erholung zwischen Schichten",
        sentence: "Mindestens {value} Stunden Ruhezeit",
        defaultValue: 11,
        min: 8,
        max: 24,
        condition: { type: "rest_time_hours", operator: "less_than" },
        action: { type: "block_assignment" },
      },
      {
        id: "max_monthly_shifts",
        name: "Maximale Schichten pro Monat",
        description: "Begrenzt die monatliche Arbeitsbelastung",
        sentence: "Maximal {value} Schichten pro Monat",
        defaultValue: 20,
        min: 1,
        max: 31,
        condition: { type: "monthly_shifts_count", operator: "greater_than" },
        action: { type: "block_assignment" },
      },
      {
        id: "min_off_days",
        name: "Mindest-Freitage am Stück",
        description: "Garantiert zusammenhängende Erholungszeit",
        sentence: "Mindestens {value} freie Tage am Stück pro Woche",
        defaultValue: 2,
        min: 1,
        max: 5,
        condition: { type: "consecutive_off_days", operator: "less_than" },
        action: { type: "show_warning" },
      },
    ],
  },
  {
    id: "wochentage",
    name: "Wochentage & Verfügbarkeit",
    description: "Bestimmte Tage sperren oder bevorzugen",
    icon: "Calendar",
    templates: [
      {
        id: "block_weekend",
        name: "Wochenende sperren",
        description: "Keine Schichten am Samstag und Sonntag",
        sentence: "Keine Arbeit am Wochenende",
        isPreset: true,
        conditions: [{ type: "weekday", operator: "in", value: [0, 6] }],
        action: { type: "block_assignment" },
      },
      {
        id: "block_day",
        name: "Bestimmten Tag sperren",
        description: "Keine Schichten an einem Wochentag",
        sentence: "Keine Arbeit am {day}",
        selectDay: true,
        condition: { type: "weekday", operator: "equals" },
        action: { type: "block_assignment" },
      },
      {
        id: "prefer_day",
        name: "Bestimmten Tag bevorzugen",
        description: "Schichten bevorzugt an einem Wochentag",
        sentence: "Bevorzugt Arbeit am {day}",
        selectDay: true,
        condition: { type: "weekday", operator: "not_equals" },
        action: { type: "show_warning" },
      },
    ],
  },
  {
    id: "besetzung",
    name: "Besetzung & Schichten",
    description: "Min/Max Mitarbeiter pro Schicht",
    icon: "Users",
    templates: [
      {
        id: "min_staffing",
        name: "Mindestbesetzung",
        description: "Mindestanzahl Mitarbeiter pro Schicht",
        sentence: "Mindestens {value} Mitarbeiter pro Schicht",
        defaultValue: 2,
        min: 1,
        max: 20,
        condition: { type: "shift_staffing", operator: "less_than" },
        action: { type: "set_min_staffing" },
      },
      {
        id: "max_staffing",
        name: "Maximalbesetzung",
        description: "Höchstanzahl Mitarbeiter pro Schicht",
        sentence: "Maximal {value} Mitarbeiter pro Schicht",
        defaultValue: 5,
        min: 1,
        max: 50,
        condition: { type: "shift_staffing", operator: "greater_than" },
        action: { type: "set_max_staffing" },
      },
    ],
  },
];

export function getTemplateById(templateId: string): RuleTemplate | undefined {
  for (const category of RULE_CATEGORIES) {
    const template = category.templates.find((t) => t.id === templateId);
    if (template) return template;
  }
  return undefined;
}

export function getCategoryById(categoryId: string): RuleCategory | undefined {
  return RULE_CATEGORIES.find((c) => c.id === categoryId);
}

export function formatSentence(
  sentence: string,
  value?: number,
  day?: string
): string {
  let result = sentence;
  if (value !== undefined) {
    result = result.replace("{value}", String(value));
  }
  if (day) {
    result = result.replace("{day}", day);
  }
  return result;
}
