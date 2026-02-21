"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Pencil, MoreHorizontal, Trash2, Shield, AlertTriangle, Star, FileText } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { RuleDialog } from "@/components/rules/rule-dialog";
import { RulePriority } from "@/types";

interface Employee {
  id: string;
  name: string;
}

interface Rule {
  id: string;
  name: string;
  scope: string;
  priority: string;
  conditions: string;
  actions: string;
  isActive: boolean;
  employeeId: string | null;
}

interface EmployeeRulesSectionProps {
  rules: Rule[];
  employees: Employee[];
  employeeId: string;
  employeeName: string;
}

const priorityConfig: Record<RulePriority, { label: string; color: string; icon: React.ComponentType<{ className?: string }> }> = {
  HARD: { label: "Hart", color: "destructive", icon: Shield },
  SOFT: { label: "Weich", color: "default", icon: AlertTriangle },
  WISH: { label: "Wunsch", color: "secondary", icon: Star },
};

export function EmployeeRulesSection({ rules, employees, employeeId, employeeName }: EmployeeRulesSectionProps) {
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <RuleDialog employees={employees} preselectedEmployeeId={employeeId}>
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Regel für {employeeName} erstellen
          </Button>
        </RuleDialog>
      </div>

      {rules.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 text-center">
          <FileText className="h-10 w-10 text-muted-foreground mb-4" />
          <p className="text-muted-foreground mb-4">
            Noch keine individuellen Regeln für diesen Mitarbeiter
          </p>
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Priorität</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-[50px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rules.map((rule) => {
              const config = priorityConfig[rule.priority as RulePriority] || priorityConfig.HARD;
              const Icon = config.icon;
              return (
                <TableRow key={rule.id}>
                  <TableCell>
                    <span className="font-medium">{rule.name}</span>
                  </TableCell>
                  <TableCell>
                    <Badge variant={config.color as "default" | "destructive" | "secondary"}>
                      <Icon className="h-3 w-3 mr-1" />
                      {config.label}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={rule.isActive ? "default" : "secondary"}>
                      {rule.isActive ? "Aktiv" : "Inaktiv"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <RuleDialog
                          employees={employees}
                          initialData={{
                            ...rule,
                            scope: rule.scope as "GLOBAL" | "INDIVIDUAL",
                            priority: rule.priority as RulePriority,
                          }}
                        >
                          <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Bearbeiten
                          </DropdownMenuItem>
                        </RuleDialog>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-destructive">
                          <Trash2 className="mr-2 h-4 w-4" />
                          Löschen
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
