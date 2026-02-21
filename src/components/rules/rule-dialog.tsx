"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { RulePriority, RuleScope, RuleCondition, RuleAction, ConditionType, ConditionOperator, ActionType } from "@/types";

interface Employee {
  id: string;
  name: string;
}

interface RuleDialogProps {
  children: React.ReactNode;
  employees: Employee[];
  preselectedEmployeeId?: string;
  initialData?: {
    id: string;
    name: string;
    scope: string;
    priority: string;
    employeeId: string | null;
    conditions: unknown;
    actions: unknown;
    isActive: boolean;
  };
}

const conditionTypes: { value: ConditionType; label: string }[] = [
  { value: "consecutive_work_days", label: "Aufeinanderfolgende Arbeitstage" },
  { value: "rest_time_hours", label: "Ruhezeit (Stunden)" },
  { value: "monthly_shifts_count", label: "Schichten im Monat" },
  { value: "weekday", label: "Wochentag" },
  { value: "shift_type", label: "Schichttyp" },
  { value: "has_qualification", label: "Hat Qualifikation" },
];

const operators: { value: ConditionOperator; label: string }[] = [
  { value: "equals", label: "ist gleich" },
  { value: "not_equals", label: "ist nicht gleich" },
  { value: "greater_than", label: "größer als" },
  { value: "less_than", label: "kleiner als" },
  { value: "greater_than_or_equal", label: "größer oder gleich" },
  { value: "less_than_or_equal", label: "kleiner oder gleich" },
];

const actionTypes: { value: ActionType; label: string }[] = [
  { value: "block_assignment", label: "Zuweisung blockieren" },
  { value: "show_warning", label: "Warnung anzeigen" },
  { value: "set_min_staffing", label: "Mindestbesetzung setzen" },
  { value: "set_max_staffing", label: "Maximalbesetzung setzen" },
];

export function RuleDialog({ children, employees, preselectedEmployeeId, initialData }: RuleDialogProps) {
  const router = useRouter();
  const isEditing = !!initialData;

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const [name, setName] = useState(initialData?.name || "");
  const [scope, setScope] = useState<RuleScope>(
    (initialData?.scope as RuleScope) || (preselectedEmployeeId ? "INDIVIDUAL" : "GLOBAL")
  );
  const [priority, setPriority] = useState<RulePriority>((initialData?.priority as RulePriority) || "HARD");
  const [employeeId, setEmployeeId] = useState(initialData?.employeeId || preselectedEmployeeId || "");
  const [isActive, setIsActive] = useState(initialData?.isActive ?? true);
  const [conditions, setConditions] = useState<RuleCondition[]>(() => {
    if (initialData?.conditions) {
      // Handle both string (SQLite) and array (already parsed) formats
      const parsed = typeof initialData.conditions === 'string'
        ? JSON.parse(initialData.conditions)
        : initialData.conditions;
      return Array.isArray(parsed) ? parsed : [{ type: "consecutive_work_days", operator: "greater_than", value: 6 }];
    }
    return [{ type: "consecutive_work_days", operator: "greater_than", value: 6 }];
  });
  const [actions, setActions] = useState<RuleAction[]>(() => {
    if (initialData?.actions) {
      // Handle both string (SQLite) and array (already parsed) formats
      const parsed = typeof initialData.actions === 'string'
        ? JSON.parse(initialData.actions)
        : initialData.actions;
      return Array.isArray(parsed) ? parsed : [{ type: "block_assignment", message: "" }];
    }
    return [{ type: "block_assignment", message: "" }];
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const payload = {
        name,
        scope,
        priority,
        employeeId: scope === "INDIVIDUAL" ? employeeId : null,
        conditions,
        actions,
        isActive,
      };

      const url = isEditing ? `/api/rules/${initialData.id}` : "/api/rules";
      const method = isEditing ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Fehler beim Speichern");
      }

      toast.success(isEditing ? "Regel aktualisiert" : "Regel angelegt");
      setOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Ein Fehler ist aufgetreten");
    } finally {
      setLoading(false);
    }
  };

  const addCondition = () => {
    setConditions([...conditions, { type: "consecutive_work_days", operator: "greater_than", value: 0 }]);
  };

  const removeCondition = (index: number) => {
    setConditions(conditions.filter((_, i) => i !== index));
  };

  const updateCondition = (index: number, field: keyof RuleCondition, value: unknown) => {
    const newConditions = [...conditions];
    newConditions[index] = { ...newConditions[index], [field]: value };
    setConditions(newConditions);
  };

  const addAction = () => {
    setActions([...actions, { type: "block_assignment", message: "" }]);
  };

  const removeAction = (index: number) => {
    setActions(actions.filter((_, i) => i !== index));
  };

  const updateAction = (index: number, field: keyof RuleAction, value: unknown) => {
    const newActions = [...actions];
    newActions[index] = { ...newActions[index], [field]: value };
    setActions(newActions);
  };

  const resetForm = () => {
    if (!isEditing) {
      setName("");
      setScope(preselectedEmployeeId ? "INDIVIDUAL" : "GLOBAL");
      setPriority("HARD");
      setEmployeeId(preselectedEmployeeId || "");
      setIsActive(true);
      setConditions([{ type: "consecutive_work_days", operator: "greater_than", value: 6 }]);
      setActions([{ type: "block_assignment", message: "" }]);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) resetForm();
      }}
    >
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>{isEditing ? "Regel bearbeiten" : "Neue Regel"}</DialogTitle>
            <DialogDescription>
              {isEditing
                ? "Ändern Sie die Einstellungen der Regel"
                : "Definieren Sie eine neue Planungsregel"}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name *</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="z.B. Max. 6 Arbeitstage am Stück"
                required
                disabled={loading}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="scope">Geltungsbereich</Label>
                <Select
                  value={scope}
                  onValueChange={(v) => setScope(v as RuleScope)}
                  disabled={loading}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="GLOBAL">Global (Alle Mitarbeiter)</SelectItem>
                    <SelectItem value="INDIVIDUAL">Individuell (Ein Mitarbeiter)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="priority">Priorität</Label>
                <Select
                  value={priority}
                  onValueChange={(v) => setPriority(v as RulePriority)}
                  disabled={loading}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="HARD">Hart (Pflicht)</SelectItem>
                    <SelectItem value="SOFT">Weich (Soll)</SelectItem>
                    <SelectItem value="WISH">Wunsch (Kann)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {scope === "INDIVIDUAL" && (
              <div className="space-y-2">
                <Label htmlFor="employee">Mitarbeiter *</Label>
                <Select
                  value={employeeId}
                  onValueChange={setEmployeeId}
                  disabled={loading}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Mitarbeiter auswählen" />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.map((emp) => (
                      <SelectItem key={emp.id} value={emp.id}>
                        {emp.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Conditions */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Bedingungen (WENN)</Label>
                <Button type="button" variant="outline" size="sm" onClick={addCondition}>
                  <Plus className="h-3 w-3 mr-1" />
                  Hinzufügen
                </Button>
              </div>
              <div className="space-y-2">
                {conditions.map((condition, index) => (
                  <div key={index} className="flex gap-2 items-start p-3 border rounded-lg bg-muted/30">
                    <div className="flex-1 grid gap-2">
                      <Select
                        value={condition.type}
                        onValueChange={(v) => updateCondition(index, "type", v)}
                        disabled={loading}
                      >
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {conditionTypes.map((ct) => (
                            <SelectItem key={ct.value} value={ct.value}>
                              {ct.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <div className="flex gap-2">
                        <Select
                          value={condition.operator}
                          onValueChange={(v) => updateCondition(index, "operator", v)}
                          disabled={loading}
                        >
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {operators.map((op) => (
                              <SelectItem key={op.value} value={op.value}>
                                {op.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Input
                          type="number"
                          value={condition.value as number}
                          onChange={(e) => updateCondition(index, "value", parseInt(e.target.value) || 0)}
                          className="h-8 w-24"
                          disabled={loading}
                        />
                      </div>
                    </div>
                    {conditions.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => removeCondition(index)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Aktionen (DANN)</Label>
                <Button type="button" variant="outline" size="sm" onClick={addAction}>
                  <Plus className="h-3 w-3 mr-1" />
                  Hinzufügen
                </Button>
              </div>
              <div className="space-y-2">
                {actions.map((action, index) => (
                  <div key={index} className="flex gap-2 items-start p-3 border rounded-lg bg-muted/30">
                    <div className="flex-1 grid gap-2">
                      <Select
                        value={action.type}
                        onValueChange={(v) => updateAction(index, "type", v)}
                        disabled={loading}
                      >
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {actionTypes.map((at) => (
                            <SelectItem key={at.value} value={at.value}>
                              {at.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Input
                        value={action.message || ""}
                        onChange={(e) => updateAction(index, "message", e.target.value)}
                        placeholder="Nachricht (optional)"
                        className="h-8 text-xs"
                        disabled={loading}
                      />
                    </div>
                    {actions.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => removeAction(index)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="isActive">Aktiv</Label>
                <p className="text-xs text-muted-foreground">
                  Inaktive Regeln werden bei der Planung ignoriert
                </p>
              </div>
              <Switch
                id="isActive"
                checked={isActive}
                onCheckedChange={setIsActive}
                disabled={loading}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={loading}
            >
              Abbrechen
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isEditing ? "Speichern" : "Anlegen"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
