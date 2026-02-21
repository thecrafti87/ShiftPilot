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
import { Pencil, MoreHorizontal, Trash2 } from "lucide-react";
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
import { ShiftTypeDialog } from "@/components/shifts/shift-type-dialog";
import { toast } from "sonner";

interface Qualification {
  id: string;
  name: string;
}

interface ShiftType {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  color: string;
  isActive: boolean;
  requiredQualifications: Qualification[];
  _count: {
    assignments: number;
  };
}

interface ShiftTypesTableProps {
  shiftTypes: ShiftType[];
  qualifications: Qualification[];
}

function calculateDuration(startTime: string, endTime: string): string {
  const [startHour, startMin] = startTime.split(":").map(Number);
  const [endHour, endMin] = endTime.split(":").map(Number);

  let hours = endHour - startHour;
  let minutes = endMin - startMin;

  if (hours < 0) {
    hours += 24; // Overnight shift
  }
  if (minutes < 0) {
    hours -= 1;
    minutes += 60;
  }

  return `${hours}h ${minutes > 0 ? `${minutes}min` : ""}`.trim();
}

export function ShiftTypesTable({ shiftTypes, qualifications }: ShiftTypesTableProps) {
  const router = useRouter();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [shiftTypeToDelete, setShiftTypeToDelete] = useState<ShiftType | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    if (!shiftTypeToDelete) return;

    setIsDeleting(true);
    try {
      const response = await fetch(`/api/shifts/${shiftTypeToDelete.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Fehler beim Löschen");
      }

      toast.success("Schichttyp gelöscht");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Fehler beim Löschen des Schichttyps");
    } finally {
      setIsDeleting(false);
      setDeleteDialogOpen(false);
      setShiftTypeToDelete(null);
    }
  };

  return (
    <>
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Zeiten</TableHead>
          <TableHead>Dauer</TableHead>
          <TableHead>Pause</TableHead>
          <TableHead>Qualifikationen</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="w-[50px]"></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {shiftTypes.map((shiftType) => (
          <TableRow key={shiftType.id}>
            <TableCell>
              <div className="flex items-center gap-2">
                <div
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: shiftType.color }}
                />
                <span className="font-medium">{shiftType.name}</span>
              </div>
            </TableCell>
            <TableCell>
              {shiftType.startTime} - {shiftType.endTime}
            </TableCell>
            <TableCell>
              {calculateDuration(shiftType.startTime, shiftType.endTime)}
            </TableCell>
            <TableCell>
              {shiftType.breakMinutes > 0
                ? `${shiftType.breakMinutes} Min.`
                : "-"}
            </TableCell>
            <TableCell>
              <div className="flex flex-wrap gap-1">
                {shiftType.requiredQualifications.length > 0 ? (
                  shiftType.requiredQualifications.map((qual) => (
                    <Badge key={qual.id} variant="secondary" className="text-xs">
                      {qual.name}
                    </Badge>
                  ))
                ) : (
                  <span className="text-muted-foreground text-sm">Keine</span>
                )}
              </div>
            </TableCell>
            <TableCell>
              <Badge variant={shiftType.isActive ? "default" : "secondary"}>
                {shiftType.isActive ? "Aktiv" : "Inaktiv"}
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
                  <ShiftTypeDialog
                    qualifications={qualifications}
                    initialData={shiftType}
                  >
                    <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                      <Pencil className="mr-2 h-4 w-4" />
                      Bearbeiten
                    </DropdownMenuItem>
                  </ShiftTypeDialog>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive"
                    onClick={() => {
                      setShiftTypeToDelete(shiftType);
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
          <AlertDialogTitle>Schichttyp löschen?</AlertDialogTitle>
          <AlertDialogDescription>
            Möchten Sie den Schichttyp &quot;{shiftTypeToDelete?.name}&quot; wirklich löschen?
            {shiftTypeToDelete?._count?.assignments && shiftTypeToDelete._count.assignments > 0 && (
              <span className="block mt-2 text-destructive">
                Achtung: Dieser Schichttyp wird noch in {shiftTypeToDelete._count.assignments} Zuweisungen verwendet!
              </span>
            )}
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
