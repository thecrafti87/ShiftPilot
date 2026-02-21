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
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

interface Qualification {
  id: string;
  name: string;
}

interface ShiftTypeDialogProps {
  children: React.ReactNode;
  qualifications: Qualification[];
  initialData?: {
    id: string;
    name: string;
    startTime: string;
    endTime: string;
    breakMinutes: number;
    color: string;
    isActive: boolean;
    requiredQualifications: { id: string }[];
  };
}

const colors = [
  "#22C55E", // Green
  "#3B82F6", // Blue
  "#8B5CF6", // Purple
  "#EF4444", // Red
  "#F59E0B", // Amber
  "#EC4899", // Pink
  "#06B6D4", // Cyan
  "#F97316", // Orange
];

export function ShiftTypeDialog({
  children,
  qualifications,
  initialData,
}: ShiftTypeDialogProps) {
  const router = useRouter();
  const isEditing = !!initialData;

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const [name, setName] = useState(initialData?.name || "");
  const [startTime, setStartTime] = useState(initialData?.startTime || "06:00");
  const [endTime, setEndTime] = useState(initialData?.endTime || "14:00");
  const [breakMinutes, setBreakMinutes] = useState(
    initialData?.breakMinutes?.toString() || "30"
  );
  const [color, setColor] = useState(initialData?.color || colors[0]);
  const [isActive, setIsActive] = useState(initialData?.isActive ?? true);
  const [selectedQualifications, setSelectedQualifications] = useState<string[]>(
    initialData?.requiredQualifications.map((q) => q.id) || []
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const payload = {
        name,
        startTime,
        endTime,
        breakMinutes: parseInt(breakMinutes),
        color,
        isActive,
        requiredQualificationIds: selectedQualifications,
      };

      const url = isEditing ? `/api/shifts/${initialData.id}` : "/api/shifts";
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

      toast.success(
        isEditing ? "Schichttyp aktualisiert" : "Schichttyp angelegt"
      );
      setOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Ein Fehler ist aufgetreten");
    } finally {
      setLoading(false);
    }
  };

  const toggleQualification = (qualId: string) => {
    setSelectedQualifications((prev) =>
      prev.includes(qualId)
        ? prev.filter((id) => id !== qualId)
        : [...prev, qualId]
    );
  };

  const resetForm = () => {
    if (!isEditing) {
      setName("");
      setStartTime("06:00");
      setEndTime("14:00");
      setBreakMinutes("30");
      setColor(colors[0]);
      setIsActive(true);
      setSelectedQualifications([]);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => {
      setOpen(isOpen);
      if (!isOpen) resetForm();
    }}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>
              {isEditing ? "Schichttyp bearbeiten" : "Neuer Schichttyp"}
            </DialogTitle>
            <DialogDescription>
              {isEditing
                ? "Ändern Sie die Einstellungen des Schichttyps"
                : "Definieren Sie einen neuen Schichttyp für Ihr Unternehmen"}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name *</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="z.B. Frühschicht"
                required
                disabled={loading}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="startTime">Beginn *</Label>
                <Input
                  id="startTime"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  required
                  disabled={loading}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="endTime">Ende *</Label>
                <Input
                  id="endTime"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  required
                  disabled={loading}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="breakMinutes">Pausendauer (Minuten)</Label>
              <Input
                id="breakMinutes"
                type="number"
                min="0"
                max="120"
                value={breakMinutes}
                onChange={(e) => setBreakMinutes(e.target.value)}
                disabled={loading}
              />
            </div>

            <div className="space-y-2">
              <Label>Farbe</Label>
              <div className="flex gap-2 flex-wrap">
                {colors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`h-8 w-8 rounded-full border-2 transition-transform ${
                      color === c ? "scale-110 border-foreground" : "border-transparent"
                    }`}
                    style={{ backgroundColor: c }}
                    disabled={loading}
                  />
                ))}
              </div>
            </div>

            {qualifications.length > 0 && (
              <div className="space-y-2">
                <Label>Erforderliche Qualifikationen</Label>
                <div className="grid gap-2 sm:grid-cols-2">
                  {qualifications.map((qual) => (
                    <div key={qual.id} className="flex items-center space-x-2">
                      <Checkbox
                        id={`qual-${qual.id}`}
                        checked={selectedQualifications.includes(qual.id)}
                        onCheckedChange={() => toggleQualification(qual.id)}
                        disabled={loading}
                      />
                      <Label
                        htmlFor={`qual-${qual.id}`}
                        className="text-sm font-normal cursor-pointer"
                      >
                        {qual.name}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="isActive">Aktiv</Label>
                <p className="text-xs text-muted-foreground">
                  Inaktive Schichttypen werden bei der Planung nicht berücksichtigt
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
