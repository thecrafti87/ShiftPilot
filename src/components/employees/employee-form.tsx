"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { EmploymentType, EmployeePreferences, ShiftCategory, ShiftTarget, DEFAULT_EMPLOYEE_PREFERENCES } from "@/types";

interface Department {
  id: string;
  name: string;
}

interface Qualification {
  id: string;
  name: string;
}

interface ShiftTypeOption {
  id: string;
  name: string;
}

interface EmployeeFormProps {
  departments: Department[];
  qualifications: Qualification[];
  shiftTypes: ShiftTypeOption[];
  initialData?: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    departmentId: string | null;
    employmentType: string; // Prisma returns string, we cast to EmploymentType
    weeklyHours: number;
    contractStart: Date;
    contractEnd: Date | null;
    color: string;
    requiresShiftRotation: boolean;
    qualifications: { id: string }[];
    preferences: string;
  };
}

const WEEKDAYS = [
  { value: 1, label: "Mo" },
  { value: 2, label: "Di" },
  { value: 3, label: "Mi" },
  { value: 4, label: "Do" },
  { value: 5, label: "Fr" },
  { value: 6, label: "Sa" },
  { value: 0, label: "So" },
];

const SHIFT_CATEGORIES: { value: ShiftCategory; label: string }[] = [
  { value: "FRUEH", label: "Frühschicht" },
  { value: "MITTAG", label: "Mittagsschicht" },
  { value: "NACHT", label: "Nachtschicht" },
];

const employmentTypes: { value: EmploymentType; label: string }[] = [
  { value: "VOLLZEIT", label: "Vollzeit" },
  { value: "TEILZEIT", label: "Teilzeit" },
  { value: "MINIJOB", label: "Minijob" },
  { value: "WERKSTUDENT", label: "Werkstudent" },
];

const colors = [
  "#3B82F6", // Blue
  "#22C55E", // Green
  "#EF4444", // Red
  "#F59E0B", // Amber
  "#8B5CF6", // Purple
  "#EC4899", // Pink
  "#06B6D4", // Cyan
  "#F97316", // Orange
];

function parsePreferences(prefString: string | undefined): EmployeePreferences {
  if (!prefString) return { ...DEFAULT_EMPLOYEE_PREFERENCES };
  try {
    const parsed = JSON.parse(prefString);
    return {
      unavailableDays: parsed.unavailableDays || [],
      allowedShiftTypeIds: parsed.allowedShiftTypeIds || [],
      shiftTargets: parsed.shiftTargets || [],
    };
  } catch {
    return { ...DEFAULT_EMPLOYEE_PREFERENCES };
  }
}

export function EmployeeForm({ departments, qualifications, shiftTypes, initialData }: EmployeeFormProps) {
  const router = useRouter();
  const isEditing = !!initialData;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState(initialData?.name || "");
  const [email, setEmail] = useState(initialData?.email || "");
  const [phone, setPhone] = useState(initialData?.phone || "");
  const [departmentId, setDepartmentId] = useState(initialData?.departmentId || "none");
  const [employmentType, setEmploymentType] = useState<EmploymentType>(
    (initialData?.employmentType as EmploymentType) || "VOLLZEIT"
  );
  const [weeklyHours, setWeeklyHours] = useState(initialData?.weeklyHours?.toString() || "40");
  const [contractStart, setContractStart] = useState(
    initialData?.contractStart
      ? new Date(initialData.contractStart).toISOString().split("T")[0]
      : new Date().toISOString().split("T")[0]
  );
  const [contractEnd, setContractEnd] = useState(
    initialData?.contractEnd
      ? new Date(initialData.contractEnd).toISOString().split("T")[0]
      : ""
  );
  const [color, setColor] = useState(initialData?.color || colors[0]);
  const [requiresShiftRotation, setRequiresShiftRotation] = useState(
    initialData?.requiresShiftRotation || false
  );
  const [selectedQualifications, setSelectedQualifications] = useState<string[]>(
    initialData?.qualifications.map((q) => q.id) || []
  );

  // Preferences state
  const initialPrefs = parsePreferences(initialData?.preferences);
  const [unavailableDays, setUnavailableDays] = useState<number[]>(initialPrefs.unavailableDays);
  const [allowedShiftTypeIds, setAllowedShiftTypeIds] = useState<string[]>(initialPrefs.allowedShiftTypeIds);
  const [shiftTargets, setShiftTargets] = useState<ShiftTarget[]>(
    SHIFT_CATEGORIES.map((cat) => {
      const existing = initialPrefs.shiftTargets.find((t) => t.category === cat.value);
      return existing || { category: cat.value, min: 0, max: 0 };
    })
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      // Build preferences object (only include non-empty values)
      const preferences: EmployeePreferences = {
        unavailableDays,
        allowedShiftTypeIds,
        shiftTargets: shiftTargets.filter((t) => t.min > 0 || t.max > 0),
      };

      const payload = {
        name,
        email,
        phone: phone || null,
        departmentId: departmentId === "none" ? null : departmentId,
        employmentType,
        weeklyHours: parseFloat(weeklyHours),
        contractStart: new Date(contractStart).toISOString(),
        contractEnd: contractEnd ? new Date(contractEnd).toISOString() : null,
        color,
        requiresShiftRotation,
        qualificationIds: selectedQualifications,
        preferences: JSON.stringify(preferences),
      };

      const url = isEditing ? `/api/employees/${initialData.id}` : "/api/employees";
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
        isEditing ? "Mitarbeiter aktualisiert" : "Mitarbeiter angelegt"
      );
      router.push("/employees");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ein Fehler ist aufgetreten");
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

  const toggleUnavailableDay = (day: number) => {
    setUnavailableDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const toggleAllowedShiftType = (shiftTypeId: string) => {
    setAllowedShiftTypeIds((prev) =>
      prev.includes(shiftTypeId)
        ? prev.filter((id) => id !== shiftTypeId)
        : [...prev, shiftTypeId]
    );
  };

  const updateShiftTarget = (category: ShiftCategory, field: "min" | "max", value: number) => {
    setShiftTargets((prev) =>
      prev.map((t) => (t.category === category ? { ...t, [field]: value } : t))
    );
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="grid gap-6 md:grid-cols-2">
        {/* Personal Data */}
        <Card>
          <CardHeader>
            <CardTitle>Persönliche Daten</CardTitle>
            <CardDescription>
              Grundlegende Informationen zum Mitarbeiter
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label htmlFor="name">Name *</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Max Mustermann"
                required
                disabled={loading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">E-Mail *</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="max@firma.de"
                required
                disabled={loading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Telefon</Label>
              <Input
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+49 123 456789"
                disabled={loading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="department">Abteilung</Label>
              <Select
                value={departmentId}
                onValueChange={setDepartmentId}
                disabled={loading}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Abteilung auswählen" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Keine Abteilung</SelectItem>
                  {departments.map((dept) => (
                    <SelectItem key={dept.id} value={dept.id}>
                      {dept.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
          </CardContent>
        </Card>

        {/* Contract Data */}
        <Card>
          <CardHeader>
            <CardTitle>Vertragsdaten</CardTitle>
            <CardDescription>
              Beschäftigungsart und Arbeitszeiten
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="employmentType">Beschäftigungsart *</Label>
              <Select
                value={employmentType}
                onValueChange={(v) => setEmploymentType(v as EmploymentType)}
                disabled={loading}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {employmentTypes.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="weeklyHours">Wochenstunden *</Label>
              <Input
                id="weeklyHours"
                type="number"
                min="1"
                max="60"
                step="0.5"
                value={weeklyHours}
                onChange={(e) => setWeeklyHours(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="contractStart">Vertragsbeginn *</Label>
              <Input
                id="contractStart"
                type="date"
                value={contractStart}
                onChange={(e) => setContractStart(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="contractEnd">Vertragsende</Label>
              <Input
                id="contractEnd"
                type="date"
                value={contractEnd}
                onChange={(e) => setContractEnd(e.target.value)}
                disabled={loading}
              />
              <p className="text-xs text-muted-foreground">
                Leer lassen für unbefristete Verträge
              </p>
            </div>

            <div className="flex items-center space-x-2 pt-2">
              <Checkbox
                id="requiresShiftRotation"
                checked={requiresShiftRotation}
                onCheckedChange={(checked) => setRequiresShiftRotation(checked === true)}
                disabled={loading}
              />
              <div className="grid gap-0.5 leading-none">
                <Label
                  htmlFor="requiresShiftRotation"
                  className="text-sm font-medium cursor-pointer"
                >
                  Wechselschicht-Zulage
                </Label>
                <p className="text-xs text-muted-foreground">
                  Mitarbeiter erhält mind. 1x Früh-, Mittags- und Nachtschicht pro Monat
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Qualifications */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Qualifikationen</CardTitle>
            <CardDescription>
              Zertifikate und besondere Fähigkeiten des Mitarbeiters
            </CardDescription>
          </CardHeader>
          <CardContent>
            {qualifications.length === 0 ? (
              <p className="text-muted-foreground text-sm">
                Noch keine Qualifikationen angelegt. Sie können diese unter
                Einstellungen hinzufügen.
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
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
            )}
          </CardContent>
        </Card>

        {/* Preferences */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Verfügbarkeit & Präferenzen</CardTitle>
            <CardDescription>
              Einschränkungen für die automatische Dienstplanerstellung
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Unavailable Days */}
            <div className="space-y-2">
              <Label>Nicht verfügbar an:</Label>
              <div className="flex gap-2 flex-wrap">
                {WEEKDAYS.map((day) => (
                  <div key={day.value} className="flex items-center space-x-2">
                    <Checkbox
                      id={`day-${day.value}`}
                      checked={unavailableDays.includes(day.value)}
                      onCheckedChange={() => toggleUnavailableDay(day.value)}
                      disabled={loading}
                    />
                    <Label
                      htmlFor={`day-${day.value}`}
                      className="text-sm font-normal cursor-pointer"
                    >
                      {day.label}
                    </Label>
                  </div>
                ))}
              </div>
            </div>

            {/* Allowed Shift Types */}
            <div className="space-y-2">
              <Label>Erlaubte Schichttypen:</Label>
              <p className="text-xs text-muted-foreground mb-2">
                Leer lassen = alle erlaubt
              </p>
              {shiftTypes.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  Noch keine Schichttypen angelegt.
                </p>
              ) : (
                <div className="flex gap-4 flex-wrap">
                  {shiftTypes.map((st) => (
                    <div key={st.id} className="flex items-center space-x-2">
                      <Checkbox
                        id={`shift-${st.id}`}
                        checked={allowedShiftTypeIds.includes(st.id)}
                        onCheckedChange={() => toggleAllowedShiftType(st.id)}
                        disabled={loading}
                      />
                      <Label
                        htmlFor={`shift-${st.id}`}
                        className="text-sm font-normal cursor-pointer"
                      >
                        {st.name}
                      </Label>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Shift Targets */}
            <div className="space-y-2">
              <Label>Schichtziele pro Monat:</Label>
              <p className="text-xs text-muted-foreground mb-2">
                Min/Max Anzahl pro Kategorie (0 = keine Einschränkung)
              </p>
              <div className="grid gap-2">
                <div className="grid grid-cols-3 gap-4 text-sm font-medium text-muted-foreground">
                  <div>Kategorie</div>
                  <div>Min</div>
                  <div>Max</div>
                </div>
                {shiftTargets.map((target) => {
                  const catLabel = SHIFT_CATEGORIES.find((c) => c.value === target.category)?.label || target.category;
                  return (
                    <div key={target.category} className="grid grid-cols-3 gap-4 items-center">
                      <div className="text-sm">{catLabel}</div>
                      <Input
                        type="number"
                        min="0"
                        max="31"
                        value={target.min}
                        onChange={(e) => updateShiftTarget(target.category, "min", parseInt(e.target.value) || 0)}
                        disabled={loading}
                        className="w-20"
                      />
                      <Input
                        type="number"
                        min="0"
                        max="31"
                        value={target.max}
                        onChange={(e) => updateShiftTarget(target.category, "max", parseInt(e.target.value) || 0)}
                        disabled={loading}
                        className="w-20"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Actions */}
      <div className="flex justify-end gap-4 mt-6">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
          disabled={loading}
        >
          Abbrechen
        </Button>
        <Button type="submit" disabled={loading}>
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isEditing ? "Speichern" : "Anlegen"}
        </Button>
      </div>
    </form>
  );
}
