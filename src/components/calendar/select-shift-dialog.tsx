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

interface SelectShiftDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  date: Date;
  employee: Employee;
  shiftTypes: ShiftType[];
}

export function SelectShiftDialog({
  open,
  onOpenChange,
  date,
  employee,
  shiftTypes,
}: SelectShiftDialogProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [selectedShiftId, setSelectedShiftId] = useState<string | null>(null);

  const handleSubmit = async (shiftTypeId: string) => {
    setLoading(true);
    setSelectedShiftId(shiftTypeId);

    try {
      const response = await fetch("/api/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: employee.id,
          shiftTypeId,
          date: date.toISOString(),
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Fehler beim Erstellen");
      }

      toast.success(`${employee.name} zugewiesen`);
      onOpenChange(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Ein Fehler ist aufgetreten");
    } finally {
      setLoading(false);
      setSelectedShiftId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>Schicht auswählen</DialogTitle>
          <DialogDescription>
            <div className="flex items-center gap-2 mt-1">
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: employee.color }}
              />
              <span className="font-medium">{employee.name}</span>
              <span className="text-muted-foreground">am</span>
              <span>{format(new UTCDate(date), "EEEE, d. MMMM", { locale: de })}</span>
            </div>
          </DialogDescription>
        </DialogHeader>

        <div className="py-4">
          <Label className="mb-3 block">Schichttyp wählen:</Label>
          <div className="grid gap-2">
            {shiftTypes.map((st) => (
              <Button
                key={st.id}
                variant="outline"
                className="justify-start h-auto py-3"
                disabled={loading}
                onClick={() => handleSubmit(st.id)}
              >
                {loading && selectedShiftId === st.id && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                <div
                  className="w-3 h-3 rounded-full mr-2"
                  style={{ backgroundColor: st.color }}
                />
                <span className="font-medium">{st.name}</span>
                <span className="text-muted-foreground ml-2">
                  ({st.startTime} - {st.endTime})
                </span>
              </Button>
            ))}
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
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
