"use client";

import { Check, FileText, Shield, AlertTriangle, Star } from "lucide-react";
import { formatSentence, WEEKDAYS, type RuleTemplate } from "../rule-templates";
import { RulePriority, RuleScope } from "@/types";

interface Employee {
  id: string;
  name: string;
}

interface StepSummaryProps {
  template: RuleTemplate;
  value: number;
  selectedDay: number | null;
  scope: RuleScope;
  employeeId: string | null;
  priority: RulePriority;
  employees: Employee[];
}

const priorityConfig: Record<
  RulePriority,
  { label: string; icon: React.ReactNode; color: string }
> = {
  HARD: {
    label: "Pflicht (Hart)",
    icon: <Shield className="h-4 w-4" />,
    color: "text-red-500",
  },
  SOFT: {
    label: "Empfehlung (Weich)",
    icon: <AlertTriangle className="h-4 w-4" />,
    color: "text-yellow-500",
  },
  WISH: {
    label: "Wunsch (Kann)",
    icon: <Star className="h-4 w-4" />,
    color: "text-blue-500",
  },
};

export function StepSummary({
  template,
  value,
  selectedDay,
  scope,
  employeeId,
  priority,
  employees,
}: StepSummaryProps) {
  const dayLabel =
    selectedDay !== null
      ? WEEKDAYS.find((d) => d.value === selectedDay)?.label
      : undefined;

  const ruleName = formatSentence(
    template.sentence,
    template.defaultValue !== undefined ? value : undefined,
    dayLabel
  );

  const employeeName =
    scope === "INDIVIDUAL" && employeeId
      ? employees.find((e) => e.id === employeeId)?.name || "Unbekannt"
      : "Alle Mitarbeiter";

  const priorityInfo = priorityConfig[priority];

  const getActionDescription = (): string => {
    if (template.id === "max_consecutive_days") {
      return `Wenn jemand bereits ${value} Tage gearbeitet hat, wird am ${value + 1}. Tag keine Schicht zugewiesen.`;
    }
    if (template.id === "min_rest_hours") {
      return `Zwischen zwei Schichten muss eine Ruhezeit von mindestens ${value} Stunden liegen.`;
    }
    if (template.id === "max_monthly_shifts") {
      return `Ein Mitarbeiter kann maximal ${value} Schichten pro Monat arbeiten.`;
    }
    if (template.id === "min_off_days") {
      return `Pro Woche müssen mindestens ${value} freie Tage am Stück eingeplant werden.`;
    }
    if (template.id === "block_weekend") {
      return "Am Samstag und Sonntag werden keine Schichten zugewiesen.";
    }
    if (template.id === "block_day" && dayLabel) {
      return `Am ${dayLabel} werden keine Schichten zugewiesen.`;
    }
    if (template.id === "prefer_day" && dayLabel) {
      return `Schichten werden bevorzugt am ${dayLabel} eingeplant.`;
    }
    if (template.id === "min_staffing") {
      return `Jede Schicht muss mit mindestens ${value} Mitarbeitern besetzt sein.`;
    }
    if (template.id === "max_staffing") {
      return `Eine Schicht kann mit maximal ${value} Mitarbeitern besetzt werden.`;
    }
    return "Diese Regel wird bei der Dienstplanerstellung berücksichtigt.";
  };

  return (
    <div className="space-y-4">
      <div className="text-center mb-6">
        <h3 className="text-lg font-semibold">Zusammenfassung</h3>
        <p className="text-sm text-muted-foreground mt-1">
          Überprüfen Sie Ihre neue Regel
        </p>
      </div>

      <div className="rounded-lg border bg-card p-6 space-y-4">
        <div className="flex items-start gap-3">
          <FileText className="h-5 w-5 text-primary mt-0.5" />
          <div>
            <h4 className="font-semibold text-lg">&quot;{ruleName}&quot;</h4>
          </div>
        </div>

        <div className="space-y-3 pt-2">
          <div className="flex items-center gap-2 text-sm">
            <Check className="h-4 w-4 text-green-500" />
            <span className="text-muted-foreground">Gilt für:</span>
            <span className="font-medium">{employeeName}</span>
          </div>

          <div className="flex items-center gap-2 text-sm">
            <Check className="h-4 w-4 text-green-500" />
            <span className="text-muted-foreground">Priorität:</span>
            <span className={`font-medium flex items-center gap-1 ${priorityInfo.color}`}>
              {priorityInfo.icon}
              {priorityInfo.label}
            </span>
          </div>
        </div>

        <div className="pt-4 border-t">
          <p className="text-sm text-muted-foreground mb-2">Was passiert:</p>
          <p className="text-sm">{getActionDescription()}</p>
        </div>
      </div>
    </div>
  );
}
