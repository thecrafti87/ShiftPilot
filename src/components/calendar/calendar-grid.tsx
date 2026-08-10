"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { format, isSameMonth, isToday, getDay } from "date-fns";
import { UTCDate } from "@date-fns/utc";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { toast } from "sonner";
import { AddShiftDialog } from "./add-shift-dialog";
import { SelectShiftDialog } from "./select-shift-dialog";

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

interface Assignment {
  id: string;
  date: Date | string;
  employee: Employee;
  shiftType: ShiftType;
  isManual: boolean;
}

interface CalendarGridProps {
  days: Date[];
  mondayOffset: number;
  currentDate: Date;
  assignments: Assignment[];
  employees: Employee[];
  shiftTypes: ShiftType[];
  isAdmin: boolean;
}

export function CalendarGrid({
  days,
  mondayOffset,
  currentDate,
  assignments,
  employees,
  shiftTypes,
  isAdmin,
}: CalendarGridProps) {
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [dropDialogOpen, setDropDialogOpen] = useState(false);
  const [droppedEmployee, setDroppedEmployee] = useState<Employee | null>(null);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);

  // Group assignments by date and shift type
  interface ShiftGroup {
    shiftType: ShiftType;
    assignments: Assignment[];
  }

  const shiftGroupsByDate = new Map<string, ShiftGroup[]>();
  for (const assignment of assignments) {
    const dateKey = format(new UTCDate(assignment.date), "yyyy-MM-dd");
    if (!shiftGroupsByDate.has(dateKey)) {
      shiftGroupsByDate.set(dateKey, []);
    }

    const groups = shiftGroupsByDate.get(dateKey)!;
    let group = groups.find(g => g.shiftType.id === assignment.shiftType.id);
    if (!group) {
      group = { shiftType: assignment.shiftType, assignments: [] };
      groups.push(group);
    }
    group.assignments.push(assignment);
  }

  // Sort groups by shift start time
  for (const groups of shiftGroupsByDate.values()) {
    groups.sort((a, b) => a.shiftType.startTime.localeCompare(b.shiftType.startTime));
  }

  const handleDayClick = (day: Date) => {
    if (!isAdmin) return;
    setSelectedDate(day);
    setDialogOpen(true);
  };

  const handleDragOver = (e: React.DragEvent, day: Date) => {
    if (!isAdmin || !isSameMonth(new UTCDate(day), new UTCDate(currentDate))) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    setDragOverDate(format(new UTCDate(day), "yyyy-MM-dd"));
  };

  const handleDragLeave = () => {
    setDragOverDate(null);
  };

  const handleDrop = (e: React.DragEvent, day: Date) => {
    e.preventDefault();
    setDragOverDate(null);

    if (!isAdmin || !isSameMonth(new UTCDate(day), new UTCDate(currentDate))) return;

    try {
      const data = e.dataTransfer.getData("application/json");
      const employee = JSON.parse(data) as Employee;

      setDroppedEmployee(employee);
      setSelectedDate(day);
      setDropDialogOpen(true);
    } catch (err) {
      console.error("Invalid drop data:", err);
    }
  };

  const handleDeleteAssignment = async (assignmentId: string) => {
    setDeletingId(assignmentId);

    try {
      const response = await fetch(`/api/assignments/${assignmentId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Fehler beim Löschen");
      }

      toast.success("Schicht entfernt");
      router.refresh();
    } catch (err) {
      toast.error("Fehler beim Löschen der Schicht");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <>
      {/* Day Headers */}
      <div className="grid grid-cols-7 border-b">
        {["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((day) => (
          <div
            key={day}
            className="p-2 text-center text-sm font-medium text-muted-foreground border-r last:border-r-0"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Calendar Days */}
      <div className="grid grid-cols-7">
        {/* Empty cells for padding */}
        {Array.from({ length: mondayOffset }).map((_, i) => (
          <div key={`empty-${i}`} className="min-h-[120px] p-2 border-r border-b bg-muted/30" />
        ))}

        {/* Actual days */}
        {days.map((day) => {
          // Treat every calendar cell as a UTC day so the grouping key, day
          // number and weekday match the UTC-midnight dates assignments are
          // stored with, regardless of the viewer's timezone.
          const utcDay = new UTCDate(day);
          const dateKey = format(utcDay, "yyyy-MM-dd");
          const dayShiftGroups = shiftGroupsByDate.get(dateKey) || [];
          const isCurrentMonth = isSameMonth(utcDay, new UTCDate(currentDate));
          const isTodayDate = isToday(utcDay);
          const isWeekendDay = getDay(utcDay) === 0 || getDay(utcDay) === 6;

          const isDragOver = dragOverDate === dateKey;

          return (
            <div
              key={dateKey}
              onDragOver={(e) => handleDragOver(e, day)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, day)}
              className={`min-h-[120px] p-2 border-r border-b last:border-r-0 relative group transition-colors ${
                !isCurrentMonth ? "bg-muted/30" : ""
              } ${isWeekendDay ? "bg-muted/20" : ""} ${
                isTodayDate ? "bg-primary/5 ring-2 ring-primary ring-inset" : ""
              } ${isDragOver && isCurrentMonth ? "bg-primary/10 ring-2 ring-primary ring-inset" : ""}`}
            >
              <div className="flex items-center justify-between mb-1">
                <span
                  className={`text-sm font-medium ${
                    isTodayDate
                      ? "bg-primary text-primary-foreground rounded-full h-6 w-6 flex items-center justify-center"
                      : ""
                  } ${!isCurrentMonth ? "text-muted-foreground" : ""}`}
                >
                  {format(utcDay, "d")}
                </span>
                {isAdmin && isCurrentMonth && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => handleDayClick(day)}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                )}
              </div>

              <div className="space-y-1">
                {dayShiftGroups.slice(0, 4).map((group) => (
                  <Popover key={group.shiftType.id}>
                    <PopoverTrigger asChild>
                      <div
                        className="text-xs p-1 rounded truncate cursor-pointer hover:opacity-80 transition-opacity"
                        style={{
                          backgroundColor: `${group.shiftType.color}20`,
                          borderLeft: `3px solid ${group.shiftType.color}`,
                        }}
                      >
                        <span className="font-medium">{group.shiftType.name}</span>
                        <span className="text-muted-foreground ml-1">({group.assignments.length})</span>
                      </div>
                    </PopoverTrigger>
                    <PopoverContent className="w-64 p-0" align="start">
                      <div className="p-3 border-b">
                        <div className="flex items-center gap-2">
                          <div
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: group.shiftType.color }}
                          />
                          <span className="font-semibold">{group.shiftType.name}</span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          {group.shiftType.startTime} - {group.shiftType.endTime}
                        </p>
                      </div>
                      <div className="p-2 max-h-48 overflow-y-auto">
                        <p className="text-xs text-muted-foreground px-1 mb-1">
                          {group.assignments.length} Mitarbeiter eingeteilt:
                        </p>
                        {group.assignments.map((assignment) => (
                          <div
                            key={assignment.id}
                            className="flex items-center justify-between p-1 rounded hover:bg-accent"
                          >
                            <div className="flex items-center gap-2">
                              <div
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: assignment.employee.color }}
                              />
                              <span className="text-sm">{assignment.employee.name}</span>
                              {assignment.isManual && (
                                <span className="text-xs text-muted-foreground">(manuell)</span>
                              )}
                            </div>
                            {isAdmin && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6 text-destructive hover:text-destructive"
                                onClick={() => handleDeleteAssignment(assignment.id)}
                                disabled={deletingId === assignment.id}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>
                ))}
                {dayShiftGroups.length > 4 && (
                  <div className="text-xs text-muted-foreground text-center">
                    +{dayShiftGroups.length - 4} weitere Schichten
                  </div>
                )}
                {dayShiftGroups.length === 0 && isCurrentMonth && isAdmin && (
                  <button
                    className="w-full text-xs text-muted-foreground text-center py-2 hover:bg-accent rounded transition-colors"
                    onClick={() => handleDayClick(day)}
                  >
                    + Schicht hinzufügen
                  </button>
                )}
                {dayShiftGroups.length === 0 && isCurrentMonth && !isAdmin && (
                  <div className="text-xs text-muted-foreground text-center py-2">
                    Keine Einträge
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Padding at end if needed */}
        {(() => {
          const totalCells = mondayOffset + days.length;
          const remainingCells = (7 - (totalCells % 7)) % 7;
          return Array.from({ length: remainingCells }).map((_, i) => (
            <div key={`end-empty-${i}`} className="min-h-[120px] p-2 border-r border-b bg-muted/30" />
          ));
        })()}
      </div>

      {/* Add Shift Dialog */}
      {selectedDate && (
        <AddShiftDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          date={selectedDate}
          employees={employees}
          shiftTypes={shiftTypes}
        />
      )}

      {/* Select Shift Dialog (for drag & drop) */}
      {selectedDate && droppedEmployee && (
        <SelectShiftDialog
          open={dropDialogOpen}
          onOpenChange={(open) => {
            setDropDialogOpen(open);
            if (!open) {
              setDroppedEmployee(null);
            }
          }}
          date={selectedDate}
          employee={droppedEmployee}
          shiftTypes={shiftTypes}
        />
      )}
    </>
  );
}
