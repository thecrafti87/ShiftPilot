"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { UTCDate } from "@date-fns/utc";
import { de } from "date-fns/locale";

interface Employee {
  id: string;
  name: string;
  color: string;
}

interface ShiftType {
  id: string;
  name: string;
  color: string;
  startTime: string;
  endTime: string;
}

interface AddShiftDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  date: Date;
  employees: Employee[];
  shiftTypes: ShiftType[];
}

export function AddShiftDialog({
  open,
  onOpenChange,
  date,
  employees,
  shiftTypes,
}: AddShiftDialogProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [employeeId, setEmployeeId] = useState("");
  const [shiftTypeId, setShiftTypeId] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!employeeId || !shiftTypeId) {
      toast.error("Bitte Mitarbeiter und Schichttyp auswählen");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId,
          shiftTypeId,
          date: date.toISOString(),
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Fehler beim Erstellen");
      }

      toast.success("Schicht erfolgreich zugewiesen");
      onOpenChange(false);
      setEmployeeId("");
      setShiftTypeId("");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Ein Fehler ist aufgetreten");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Schicht zuweisen</DialogTitle>
            <DialogDescription>
              {format(new UTCDate(date), "EEEE, d. MMMM yyyy", { locale: de })}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="employee">Mitarbeiter</Label>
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
                      <div className="flex items-center gap-2">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: emp.color }}
                        />
                        {emp.name}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="shiftType">Schichttyp</Label>
              <Select
                value={shiftTypeId}
                onValueChange={setShiftTypeId}
                disabled={loading}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Schichttyp auswählen" />
                </SelectTrigger>
                <SelectContent>
                  {shiftTypes.map((st) => (
                    <SelectItem key={st.id} value={st.id}>
                      <div className="flex items-center gap-2">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: st.color }}
                        />
                        {st.name} ({st.startTime} - {st.endTime})
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Abbrechen
            </Button>
            <Button type="submit" disabled={loading || !employeeId || !shiftTypeId}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Zuweisen
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
