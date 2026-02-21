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
import { Pencil, MoreHorizontal, Trash2, FileText } from "lucide-react";
import Link from "next/link";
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
import { EmploymentType } from "@/types";
import { toast } from "sonner";

interface Employee {
  id: string;
  name: string;
  email: string;
  color: string;
  employmentType: string;
  weeklyHours: number;
  department: { id: string; name: string } | null;
  qualifications: { id: string; name: string }[];
}

interface EmployeesTableProps {
  employees: Employee[];
}

const employmentTypeLabels: Record<EmploymentType, string> = {
  VOLLZEIT: "Vollzeit",
  TEILZEIT: "Teilzeit",
  MINIJOB: "Minijob",
  WERKSTUDENT: "Werkstudent",
};

export function EmployeesTable({ employees }: EmployeesTableProps) {
  const router = useRouter();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [employeeToDelete, setEmployeeToDelete] = useState<Employee | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Create a simplified employees list for the RuleDialog
  const employeesList = employees.map((e) => ({ id: e.id, name: e.name }));

  const handleDelete = async () => {
    if (!employeeToDelete) return;

    setIsDeleting(true);
    try {
      const response = await fetch(`/api/employees/${employeeToDelete.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Fehler beim Löschen");
      }

      toast.success("Mitarbeiter gelöscht");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Fehler beim Löschen des Mitarbeiters");
    } finally {
      setIsDeleting(false);
      setDeleteDialogOpen(false);
      setEmployeeToDelete(null);
    }
  };

  return (
    <>
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>E-Mail</TableHead>
          <TableHead>Abteilung</TableHead>
          <TableHead>Beschäftigungsart</TableHead>
          <TableHead>Wochenstunden</TableHead>
          <TableHead>Qualifikationen</TableHead>
          <TableHead className="w-[50px]"></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {employees.map((employee) => (
          <TableRow key={employee.id}>
            <TableCell>
              <div className="flex items-center gap-2">
                <div
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: employee.color }}
                />
                <span className="font-medium">{employee.name}</span>
              </div>
            </TableCell>
            <TableCell>{employee.email}</TableCell>
            <TableCell>
              {employee.department ? (
                <Badge variant="outline">{employee.department.name}</Badge>
              ) : (
                <span className="text-muted-foreground">-</span>
              )}
            </TableCell>
            <TableCell>
              {employmentTypeLabels[employee.employmentType as EmploymentType]}
            </TableCell>
            <TableCell>{employee.weeklyHours}h</TableCell>
            <TableCell>
              <div className="flex flex-wrap gap-1">
                {employee.qualifications.length > 0 ? (
                  employee.qualifications.slice(0, 2).map((qual) => (
                    <Badge key={qual.id} variant="secondary" className="text-xs">
                      {qual.name}
                    </Badge>
                  ))
                ) : (
                  <span className="text-muted-foreground text-sm">-</span>
                )}
                {employee.qualifications.length > 2 && (
                  <Badge variant="secondary" className="text-xs">
                    +{employee.qualifications.length - 2}
                  </Badge>
                )}
              </div>
            </TableCell>
            <TableCell>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem asChild>
                    <Link href={`/employees/${employee.id}`}>
                      <Pencil className="mr-2 h-4 w-4" />
                      Bearbeiten
                    </Link>
                  </DropdownMenuItem>
                  <RuleDialog
                    employees={employeesList}
                    preselectedEmployeeId={employee.id}
                  >
                    <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                      <FileText className="mr-2 h-4 w-4" />
                      Regel erstellen
                    </DropdownMenuItem>
                  </RuleDialog>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive"
                    onClick={() => {
                      setEmployeeToDelete(employee);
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
        ))}
      </TableBody>
    </Table>

    <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Mitarbeiter löschen?</AlertDialogTitle>
          <AlertDialogDescription>
            Möchten Sie den Mitarbeiter &quot;{employeeToDelete?.name}&quot; wirklich löschen?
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
