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
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Loader2, AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { toast } from "sonner";
import { format, addMonths, startOfMonth, endOfMonth } from "date-fns";
import { UTCDate } from "@date-fns/utc";
import { de } from "date-fns/locale";

interface ShiftType {
  id: string;
  name: string;
  color: string;
}

interface GenerateScheduleDialogProps {
  children: React.ReactNode;
  shiftTypes: ShiftType[];
}

interface GenerationResult {
  success: boolean;
  assignments: unknown[];
  conflicts: {
    type: "hard" | "soft" | "info";
    ruleName: string;
    message: string;
  }[];
  statistics: {
    totalShifts: number;
    filledShifts: number;
    openShifts: number;
    hardConflicts: number;
    softConflicts: number;
    averageHoursPerEmployee: number;
    fairnessScore: number;
  };
}

export function GenerateScheduleDialog({
  children,
  shiftTypes,
}: GenerateScheduleDialogProps) {
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<GenerationResult | null>(null);

  const now = new Date();
  const nextMonth = addMonths(now, 1);

  const [periodMonth, setPeriodMonth] = useState(
    `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, "0")}`
  );
  const [mode, setMode] = useState<"new" | "append">("new");
  const [respectFixed, setRespectFixed] = useState(true);
  const [simulationMode, setSimulationMode] = useState(true);

  const handleGenerate = async () => {
    setLoading(true);
    setResult(null);

    try {
      const [year, month] = periodMonth.split("-").map(Number);
      // Build the period at UTC midnight so the stored dates are timezone
      // independent (e.g. September => 2026-09-01T00:00:00.000Z, not the
      // local-midnight value that shifts back a day when serialized to UTC).
      const periodStart = startOfMonth(new UTCDate(year, month - 1, 1));
      const periodEnd = endOfMonth(new UTCDate(year, month - 1, 1));

      const response = await fetch("/api/schedules/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          periodStart: periodStart.toISOString(),
          periodEnd: periodEnd.toISOString(),
          mode,
          respectFixedAssignments: respectFixed,
          simulationMode,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Fehler bei der Generierung");
      }

      setResult(data.data);

      if (data.data.success && !simulationMode) {
        toast.success("Dienstplan erfolgreich generiert");
        router.refresh();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Ein Fehler ist aufgetreten");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!result || !simulationMode) return;

    setLoading(true);

    try {
      const [year, month] = periodMonth.split("-").map(Number);
      // Build the period at UTC midnight so the stored dates are timezone
      // independent (e.g. September => 2026-09-01T00:00:00.000Z, not the
      // local-midnight value that shifts back a day when serialized to UTC).
      const periodStart = startOfMonth(new UTCDate(year, month - 1, 1));
      const periodEnd = endOfMonth(new UTCDate(year, month - 1, 1));

      const response = await fetch("/api/schedules/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          periodStart: periodStart.toISOString(),
          periodEnd: periodEnd.toISOString(),
          mode,
          respectFixedAssignments: respectFixed,
          simulationMode: false, // Actually save
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Fehler beim Speichern");
      }

      toast.success("Dienstplan erfolgreich gespeichert");
      setOpen(false);
      // Force a full navigation to the generated month so the saved plan is
      // always shown. router.refresh()/router.push alone do not reliably
      // bust the client-side router cache when the target month is already
      // the one being viewed.
      window.location.assign(`/calendar?year=${year}&month=${month}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Ein Fehler ist aufgetreten");
    } finally {
      setLoading(false);
    }
  };

  const resetDialog = () => {
    setResult(null);
    setSimulationMode(true);
  };

  // Generate month options (next 12 months)
  const monthOptions = Array.from({ length: 12 }, (_, i) => {
    const date = addMonths(now, i);
    return {
      value: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`,
      label: format(date, "MMMM yyyy", { locale: de }),
    };
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) resetDialog();
      }}
    >
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Dienstplan generieren</DialogTitle>
          <DialogDescription>
            Der Algorithmus erstellt automatisch einen optimalen Dienstplan basierend auf
            Ihren Regeln und Mitarbeiterpräferenzen.
          </DialogDescription>
        </DialogHeader>

        {!result ? (
          <>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="period">Zeitraum</Label>
                <Select value={periodMonth} onValueChange={setPeriodMonth} disabled={loading}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {monthOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="mode">Modus</Label>
                <Select
                  value={mode}
                  onValueChange={(v) => setMode(v as "new" | "append")}
                  disabled={loading}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="new">Neuer Plan (alles ersetzen)</SelectItem>
                    <SelectItem value="append">Bestehenden Plan ergänzen</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="respectFixed">Fixierte Einträge beibehalten</Label>
                  <p className="text-xs text-muted-foreground">
                    Manuell zugewiesene Schichten bleiben erhalten
                  </p>
                </div>
                <Switch
                  id="respectFixed"
                  checked={respectFixed}
                  onCheckedChange={setRespectFixed}
                  disabled={loading}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="simulation">Simulationsmodus</Label>
                  <p className="text-xs text-muted-foreground">
                    Plan nur anzeigen, nicht speichern
                  </p>
                </div>
                <Switch
                  id="simulation"
                  checked={simulationMode}
                  onCheckedChange={setSimulationMode}
                  disabled={loading}
                />
              </div>

              {shiftTypes.length === 0 && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>Keine Schichttypen</AlertTitle>
                  <AlertDescription>
                    Sie müssen zuerst Schichttypen anlegen, bevor Sie einen Plan
                    generieren können.
                  </AlertDescription>
                </Alert>
              )}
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
              <Button
                onClick={handleGenerate}
                disabled={loading || shiftTypes.length === 0}
              >
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Generieren
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            {/* Results View */}
            <div className="space-y-4 py-4">
              {/* Status */}
              <Alert variant={result.success ? "default" : "destructive"}>
                {result.success ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <AlertTriangle className="h-4 w-4" />
                )}
                <AlertTitle>
                  {result.success ? "Generierung erfolgreich" : "Generierung mit Konflikten"}
                </AlertTitle>
                <AlertDescription>
                  {result.success
                    ? "Der Dienstplan wurde erfolgreich erstellt."
                    : `${result.statistics.hardConflicts} harte Konflikte müssen behoben werden.`}
                </AlertDescription>
              </Alert>

              {/* Statistics */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label className="text-muted-foreground text-xs">Schichten</Label>
                  <p className="text-lg font-semibold">
                    {result.statistics.filledShifts} / {result.statistics.totalShifts}
                  </p>
                </div>
                <div className="space-y-1">
                  <Label className="text-muted-foreground text-xs">Offene Schichten</Label>
                  <p className="text-lg font-semibold">{result.statistics.openShifts}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-muted-foreground text-xs">Ø Stunden/MA</Label>
                  <p className="text-lg font-semibold">
                    {result.statistics.averageHoursPerEmployee}h
                  </p>
                </div>
                <div className="space-y-1">
                  <Label className="text-muted-foreground text-xs">Fairness-Score</Label>
                  <p className="text-lg font-semibold">{result.statistics.fairnessScore}%</p>
                </div>
              </div>

              {/* Conflicts */}
              {result.conflicts.length > 0 && (
                <div className="space-y-2">
                  <Label>Konflikte ({result.conflicts.length})</Label>
                  <div className="max-h-48 overflow-y-auto space-y-2">
                    {result.conflicts.map((conflict, i) => (
                      <div
                        key={i}
                        className={`p-2 rounded-lg text-sm flex items-start gap-2 ${
                          conflict.type === "hard"
                            ? "bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200"
                            : conflict.type === "soft"
                            ? "bg-yellow-50 text-yellow-800 dark:bg-yellow-950 dark:text-yellow-200"
                            : "bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200"
                        }`}
                      >
                        {conflict.type === "hard" ? (
                          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                        ) : conflict.type === "soft" ? (
                          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                        ) : (
                          <Info className="h-4 w-4 shrink-0 mt-0.5" />
                        )}
                        <div>
                          <p className="font-medium">{conflict.ruleName}</p>
                          <p className="text-xs opacity-80">{conflict.message}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <DialogFooter className="flex-col sm:flex-row gap-2">
              <Button type="button" variant="outline" onClick={resetDialog} disabled={loading}>
                Zurück
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={loading}
              >
                Schließen
              </Button>
              {simulationMode && result.success && (
                <Button onClick={handleSave} disabled={loading}>
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Plan speichern
                </Button>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
