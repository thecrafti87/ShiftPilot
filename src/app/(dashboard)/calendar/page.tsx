import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight, Wand2 } from "lucide-react";
import Link from "next/link";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, getDay, addMonths, subMonths } from "date-fns";
import { UTCDate } from "@date-fns/utc";
import { de } from "date-fns/locale";
import { GenerateScheduleDialog } from "@/components/calendar/generate-schedule-dialog";
import { CalendarGrid } from "@/components/calendar/calendar-grid";
import { EmployeeSidebar } from "@/components/calendar/employee-sidebar";

async function getScheduleData(tenantId: string, year: number, month: number) {
  // Query in UTC so the bounds match the UTC-midnight dates the scheduler
  // stores, independent of the server timezone.
  const start = startOfMonth(new UTCDate(year, month - 1, 1));
  const end = endOfMonth(new UTCDate(year, month - 1, 1));

  const [assignments, employees, shiftTypes] = await Promise.all([
    prisma.assignment.findMany({
      where: {
        schedule: {
          tenantId,
          status: "PUBLISHED",
        },
        date: {
          gte: start,
          lte: end,
        },
      },
      include: {
        employee: true,
        shiftType: true,
      },
      orderBy: [{ date: "asc" }, { shiftType: { startTime: "asc" } }],
    }),
    prisma.employee.findMany({
      where: { tenantId },
      orderBy: { name: "asc" },
    }),
    prisma.shiftType.findMany({
      where: { tenantId, isActive: true },
      orderBy: { startTime: "asc" },
    }),
  ]);

  return { assignments, employees, shiftTypes, start, end };
}

interface CalendarPageProps {
  searchParams: Promise<{ year?: string; month?: string }>;
}

export default async function CalendarPage({ searchParams }: CalendarPageProps) {
  const user = await requireAuth();
  const params = await searchParams;

  const now = new Date();
  const year = params.year ? parseInt(params.year) : now.getFullYear();
  const month = params.month ? parseInt(params.month) : now.getMonth() + 1;

  // Use UTC so the generated day cells line up with the UTC-midnight dates the
  // assignments are stored with, and the month heading/nav resolve correctly
  // regardless of server timezone.
  const currentDate = new UTCDate(year, month - 1, 1);
  const prevMonth = subMonths(currentDate, 1);
  const nextMonth = addMonths(currentDate, 1);

  const { assignments, employees, shiftTypes, start, end } = await getScheduleData(
    user.tenantId,
    year,
    month
  );

  // Generate calendar days
  const calendarStart = startOfMonth(currentDate);
  const calendarEnd = endOfMonth(currentDate);
  const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  // Pad beginning with days from previous month
  const startDayOfWeek = getDay(calendarStart);
  const mondayOffset = startDayOfWeek === 0 ? 6 : startDayOfWeek - 1;

  const isAdmin = user.role === "ADMIN";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Kalender</h1>
          <p className="text-muted-foreground">
            Übersicht des Dienstplans für {format(currentDate, "MMMM yyyy", { locale: de })}
          </p>
        </div>
        {isAdmin && (
          <GenerateScheduleDialog shiftTypes={shiftTypes}>
            <Button>
              <Wand2 className="mr-2 h-4 w-4" />
              Plan generieren
            </Button>
          </GenerateScheduleDialog>
        )}
      </div>

      {/* Month Navigation */}
      <div className="flex items-center justify-between">
        <Button asChild variant="outline" size="sm">
          <Link href={`/calendar?year=${prevMonth.getFullYear()}&month=${prevMonth.getMonth() + 1}`}>
            <ChevronLeft className="h-4 w-4 mr-1" />
            {format(prevMonth, "MMM yyyy", { locale: de })}
          </Link>
        </Button>
        <h2 className="text-xl font-semibold">
          {format(currentDate, "MMMM yyyy", { locale: de })}
        </h2>
        <Button asChild variant="outline" size="sm">
          <Link href={`/calendar?year=${nextMonth.getFullYear()}&month=${nextMonth.getMonth() + 1}`}>
            {format(nextMonth, "MMM yyyy", { locale: de })}
            <ChevronRight className="h-4 w-4 ml-1" />
          </Link>
        </Button>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-2">
        {shiftTypes.map((st) => (
          <Badge
            key={st.id}
            variant="outline"
            className="flex items-center gap-1"
          >
            <div
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: st.color }}
            />
            {st.name} ({st.startTime} - {st.endTime})
          </Badge>
        ))}
      </div>

      {/* Calendar Grid with Employee Sidebar */}
      <div className="flex gap-4">
        {/* Employee Sidebar (Admin only) */}
        {isAdmin && (
          <div className="w-64 flex-shrink-0">
            <EmployeeSidebar employees={employees} />
          </div>
        )}

        {/* Calendar Grid */}
        <Card className="flex-1 min-w-0">
          <CardContent className="p-0">
            <CalendarGrid
              days={days}
              mondayOffset={mondayOffset}
              currentDate={currentDate}
              assignments={assignments}
              employees={employees}
              shiftTypes={shiftTypes}
              isAdmin={isAdmin}
            />
          </CardContent>
        </Card>
      </div>

      {/* Statistics */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Eingeteilte Schichten</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{assignments.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Aktive Mitarbeiter</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {new Set(assignments.map((a) => a.employeeId)).size}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Tage mit Schichten</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {new Set(assignments.map((a) => format(new UTCDate(a.date), "yyyy-MM-dd"))).size}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Verfügbare Schichttypen</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{shiftTypes.length}</div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
