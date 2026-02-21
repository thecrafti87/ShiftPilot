"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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
import { Pencil, MoreHorizontal, Trash2, Shield, AlertTriangle, Star } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { RuleDialog } from "@/components/rules/rule-dialog";
import { RulePriority } from "@/types";
import { toast } from "sonner";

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
  employee: { id: string; name: string } | null;
}

interface RulesTableProps {
  rules: Rule[];
  employees: Employee[];
  showEmployee?: boolean;
}

const priorityConfig: Record<RulePriority, { label: string; color: string; icon: React.ComponentType<{ className?: string }> }> = {
  HARD: { label: "Hart (Pflicht)", color: "destructive", icon: Shield },
  SOFT: { label: "Weich (Soll)", color: "default", icon: AlertTriangle },
  WISH: { label: "Wunsch (Kann)", color: "secondary", icon: Star },
};

export function RulesTable({ rules, employees, showEmployee = false }: RulesTableProps) {
  const router = useRouter();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [ruleToDelete, setRuleToDelete] = useState<Rule | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    if (!ruleToDelete) return;

    setIsDeleting(true);
    try {
      const response = await fetch(`/api/rules/${ruleToDelete.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Fehler beim Löschen");
      }

      toast.success("Regel gelöscht");
      router.refresh();
    } catch (err) {
      toast.error("Fehler beim Löschen der Regel");
    } finally {
      setIsDeleting(false);
      setDeleteDialogOpen(false);
      setRuleToDelete(null);
    }
  };

  return (
    <>
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          {showEmployee && <TableHead>Mitarbeiter</TableHead>}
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
              {showEmployee && (
                <TableCell>
                  {rule.employee?.name || "-"}
                </TableCell>
              )}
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
                    <RuleDialog employees={employees} initialData={rule}>
                      <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                        <Pencil className="mr-2 h-4 w-4" />
                        Bearbeiten
                      </DropdownMenuItem>
                    </RuleDialog>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-destructive"
                      onClick={() => {
                        setRuleToDelete(rule);
                        setDeleteDialogOpen(true);
                      }}
                    >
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

    <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Regel löschen?</AlertDialogTitle>
          <AlertDialogDescription>
            Möchten Sie die Regel &quot;{ruleToDelete?.name}&quot; wirklich löschen?
            Diese Aktion kann nicht rückgängig gemacht werden.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>Abbrechen</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={isDeleting}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {isDeleting ? "Löschen..." : "Löschen"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
