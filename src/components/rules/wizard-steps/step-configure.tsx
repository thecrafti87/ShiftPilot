"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { formatSentence, WEEKDAYS, type RuleTemplate } from "../rule-templates";
import { RulePriority, RuleScope } from "@/types";

interface Employee {
  id: string;
  name: string;
}

interface StepConfigureProps {
  template: RuleTemplate;
  value: number;
  onValueChange: (value: number) => void;
  selectedDay: number | null;
  onDayChange: (day: number) => void;
  scope: RuleScope;
  onScopeChange: (scope: RuleScope) => void;
  employeeId: string | null;
  onEmployeeChange: (employeeId: string) => void;
  priority: RulePriority;
  onPriorityChange: (priority: RulePriority) => void;
  employees: Employee[];
}

export function StepConfigure({
  template,
  value,
  onValueChange,
  selectedDay,
  onDayChange,
  scope,
  onScopeChange,
  employeeId,
  onEmployeeChange,
  priority,
  onPriorityChange,
  employees,
}: StepConfigureProps) {
  const displaySentence = formatSentence(
    template.sentence,
    undefined,
    selectedDay !== null
      ? WEEKDAYS.find((d) => d.value === selectedDay)?.label
      : undefined
  );

  const needsValueInput =
    template.defaultValue !== undefined && !template.isPreset;
  const needsDaySelect = template.selectDay;

  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h3 className="text-lg font-semibold">Regel anpassen</h3>
        <p className="text-sm text-muted-foreground mt-1">
          Passen Sie die Werte nach Ihren Anforderungen an
        </p>
      </div>

      {/* Rule sentence display */}
      <div className="p-4 rounded-lg bg-muted/50 border">
        <Label className="text-xs text-muted-foreground">Ihre Regel:</Label>
        <div className="mt-2 flex items-center gap-2 flex-wrap">
          {needsValueInput ? (
            <>
              <span className="text-sm">
                {displaySentence.split("{value}")[0]}
              </span>
              <Input
                type="number"
                value={value}
                onChange={(e) => onValueChange(parseInt(e.target.value) || 0)}
                min={template.min}
                max={template.max}
                className="w-20 h-8 text-center font-medium"
              />
              <span className="text-sm">
                {displaySentence.split("{value}")[1]}
              </span>
            </>
          ) : needsDaySelect ? (
            <>
              <span className="text-sm font-medium">
                {displaySentence.split("{day}")[0]}
              </span>
              <Select
                value={selectedDay !== null ? String(selectedDay) : ""}
                onValueChange={(v) => onDayChange(parseInt(v))}
              >
                <SelectTrigger className="w-36 h-8">
                  <SelectValue placeholder="Tag wählen" />
                </SelectTrigger>
                <SelectContent>
                  {WEEKDAYS.map((day) => (
                    <SelectItem key={day.value} value={String(day.value)}>
                      {day.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </>
          ) : (
            <span className="text-sm font-medium">&quot;{displaySentence}&quot;</span>
          )}
        </div>
      </div>

      {/* Scope selection */}
      <div className="space-y-3">
        <Label>Für wen gilt diese Regel?</Label>
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => onScopeChange("GLOBAL")}
            className={cn(
              "w-full flex items-center gap-3 p-3 rounded-lg border-2 text-left transition-all",
              "hover:bg-accent",
              scope === "GLOBAL" ? "border-primary bg-primary/5" : "border-border"
            )}
          >
            <div
              className={cn(
                "w-4 h-4 rounded-full border-2 flex items-center justify-center",
                scope === "GLOBAL" ? "border-primary" : "border-muted-foreground"
              )}
            >
              {scope === "GLOBAL" && (
                <div className="w-2 h-2 rounded-full bg-primary" />
              )}
            </div>
            <span className="text-sm font-medium">Alle Mitarbeiter</span>
          </button>

          <button
            type="button"
            onClick={() => onScopeChange("INDIVIDUAL")}
            className={cn(
              "w-full flex items-center gap-3 p-3 rounded-lg border-2 text-left transition-all",
              "hover:bg-accent",
              scope === "INDIVIDUAL"
                ? "border-primary bg-primary/5"
                : "border-border"
            )}
          >
            <div
              className={cn(
                "w-4 h-4 rounded-full border-2 flex items-center justify-center",
                scope === "INDIVIDUAL"
                  ? "border-primary"
                  : "border-muted-foreground"
              )}
            >
              {scope === "INDIVIDUAL" && (
                <div className="w-2 h-2 rounded-full bg-primary" />
              )}
            </div>
            <div className="flex-1 flex items-center gap-2">
              <span className="text-sm font-medium">Nur bestimmter Mitarbeiter:</span>
              {scope === "INDIVIDUAL" && (
                <Select value={employeeId || ""} onValueChange={onEmployeeChange}>
                  <SelectTrigger className="w-48 h-8">
                    <SelectValue placeholder="Mitarbeiter wählen" />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.map((emp) => (
                      <SelectItem key={emp.id} value={emp.id}>
                        {emp.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          </button>
        </div>
      </div>

      {/* Priority selection */}
      <div className="space-y-3">
        <Label>Wie streng ist diese Regel?</Label>
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => onPriorityChange("HARD")}
            className={cn(
              "w-full flex items-center gap-3 p-3 rounded-lg border-2 text-left transition-all",
              "hover:bg-accent",
              priority === "HARD" ? "border-primary bg-primary/5" : "border-border"
            )}
          >
            <div
              className={cn(
                "w-4 h-4 rounded-full border-2 flex items-center justify-center",
                priority === "HARD" ? "border-primary" : "border-muted-foreground"
              )}
            >
              {priority === "HARD" && (
                <div className="w-2 h-2 rounded-full bg-primary" />
              )}
            </div>
            <div>
              <span className="text-sm font-medium">Pflicht</span>
              <span className="text-xs text-muted-foreground ml-2">
                (muss eingehalten werden)
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onPriorityChange("SOFT")}
            className={cn(
              "w-full flex items-center gap-3 p-3 rounded-lg border-2 text-left transition-all",
              "hover:bg-accent",
              priority === "SOFT" ? "border-primary bg-primary/5" : "border-border"
            )}
          >
            <div
              className={cn(
                "w-4 h-4 rounded-full border-2 flex items-center justify-center",
                priority === "SOFT" ? "border-primary" : "border-muted-foreground"
              )}
            >
              {priority === "SOFT" && (
                <div className="w-2 h-2 rounded-full bg-primary" />
              )}
            </div>
            <div>
              <span className="text-sm font-medium">Empfehlung</span>
              <span className="text-xs text-muted-foreground ml-2">
                (Warnung bei Verstoß)
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onPriorityChange("WISH")}
            className={cn(
              "w-full flex items-center gap-3 p-3 rounded-lg border-2 text-left transition-all",
              "hover:bg-accent",
              priority === "WISH" ? "border-primary bg-primary/5" : "border-border"
            )}
          >
            <div
              className={cn(
                "w-4 h-4 rounded-full border-2 flex items-center justify-center",
                priority === "WISH" ? "border-primary" : "border-muted-foreground"
              )}
            >
              {priority === "WISH" && (
                <div className="w-2 h-2 rounded-full bg-primary" />
              )}
            </div>
            <div>
              <span className="text-sm font-medium">Wunsch</span>
              <span className="text-xs text-muted-foreground ml-2">
                (wenn möglich berücksichtigen)
              </span>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
