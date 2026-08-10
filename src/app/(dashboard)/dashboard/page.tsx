import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, Calendar, Clock, AlertTriangle, CheckCircle2, XCircle, Rocket, ArrowRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { format, startOfDay, endOfDay } from "date-fns";
import { UTCDate } from "@date-fns/utc";
import { de } from "date-fns/locale";
import { GettingStartedGuide } from "@/components/dashboard/getting-started-guide";

async function getDashboardStats(tenantId: string) {
  const today = new Date();
  // Use the UTC calendar day for "today", matching the UTC-midnight dates
  // assignments are stored with.
  const utcToday = new UTCDate();

  const [
    totalEmployees,
    activeSchedules,
    pendingVacations,
    upcomingShiftsToday,
    totalShiftTypes,
    totalRules,
  ] = await Promise.all([
    prisma.employee.count({ where: { tenantId } }),
    prisma.schedule.count({
      where: {
        tenantId,
        status: "PUBLISHED",
        periodEnd: { gte: today },
      },
    }),
    prisma.vacationRequest.count({
      where: {
        employee: { tenantId },
        status: "PENDING",
      },
    }),
    prisma.assignment.count({
      where: {
        schedule: { tenantId },
        date: {
          gte: startOfDay(utcToday),
          lte: endOfDay(utcToday),
        },
      },
    }),
    prisma.shiftType.count({ where: { tenantId, isActive: true } }),
    prisma.rule.count({ where: { tenantId, isActive: true } }),
  ]);

  return {
    totalEmployees,
    activeSchedules,
    pendingVacations,
    upcomingShiftsToday,
    totalShiftTypes,
    totalRules,
  };
}

async function getRecentVacationRequests(tenantId: string) {
  return prisma.vacationRequest.findMany({
    where: {
      employee: { tenantId },
      status: "PENDING",
    },
    include: {
      employee: true,
    },
    orderBy: { createdAt: "desc" },
    take: 5,
  });
}

export default async function DashboardPage() {
  const user = await requireAuth();
  const stats = await getDashboardStats(user.tenantId);
  const recentVacations = await getRecentVacationRequests(user.tenantId);

  const isAdmin = user.role === "ADMIN";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">
          Willkommen zurück, {user.name || "Benutzer"}! Hier ist eine Übersicht Ihres Dienstplans.
        </p>
      </div>

      {/* Getting Started Guide - Show when setup is incomplete */}
      {isAdmin && (stats.totalEmployees === 0 || stats.totalShiftTypes === 0) && (
        <GettingStartedGuide
          hasEmployees={stats.totalEmployees > 0}
          hasShiftTypes={stats.totalShiftTypes > 0}
          hasRules={stats.totalRules > 0}
        />
      )}

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Mitarbeiter</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalEmployees}</div>
            <p className="text-xs text-muted-foreground">
              {isAdmin ? (
                <Link href="/employees" className="hover:underline">
                  Alle anzeigen
                </Link>
              ) : (
                "Aktive Mitarbeiter"
              )}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Aktive Pläne</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.activeSchedules}</div>
            <p className="text-xs text-muted-foreground">
              <Link href="/calendar" className="hover:underline">
                Zum Kalender
              </Link>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Schichten heute</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.upcomingShiftsToday}</div>
            <p className="text-xs text-muted-foreground">
              Eingeplante Schichten
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Urlaubsanträge</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.pendingVacations}</div>
            <p className="text-xs text-muted-foreground">
              {stats.pendingVacations > 0 ? (
                <span className="text-orange-600">Ausstehend</span>
              ) : (
                <span className="text-green-600">Keine offenen Anträge</span>
              )}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Quick Actions */}
        {isAdmin && (
          <Card>
            <CardHeader>
              <CardTitle>Schnellaktionen</CardTitle>
              <CardDescription>
                Häufig verwendete Funktionen
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2">
              <Button asChild variant="outline" className="justify-start">
                <Link href="/employees/new">
                  <Users className="mr-2 h-4 w-4" />
                  Neuen Mitarbeiter anlegen
                </Link>
              </Button>
              <Button asChild variant="outline" className="justify-start">
                <Link href="/calendar?action=generate">
                  <Calendar className="mr-2 h-4 w-4" />
                  Dienstplan generieren
                </Link>
              </Button>
              <Button asChild variant="outline" className="justify-start">
                <Link href="/shifts">
                  <Clock className="mr-2 h-4 w-4" />
                  Schichttypen verwalten
                </Link>
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Recent Vacation Requests */}
        <Card className={isAdmin ? "" : "md:col-span-2"}>
          <CardHeader>
            <CardTitle>Offene Urlaubsanträge</CardTitle>
            <CardDescription>
              {recentVacations.length > 0
                ? "Die neuesten Urlaubsanträge"
                : "Keine offenen Urlaubsanträge"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {recentVacations.length > 0 ? (
              <div className="space-y-4">
                {recentVacations.map((request) => (
                  <div
                    key={request.id}
                    className="flex items-center justify-between border-b pb-3 last:border-0 last:pb-0"
                  >
                    <div>
                      <p className="font-medium">{request.employee.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {format(new Date(request.startDate), "dd.MM.yyyy", { locale: de })} -{" "}
                        {format(new Date(request.endDate), "dd.MM.yyyy", { locale: de })}
                      </p>
                    </div>
                    <Badge variant="secondary">Ausstehend</Badge>
                  </div>
                ))}
                {isAdmin && recentVacations.length > 0 && (
                  <Button asChild variant="link" className="p-0">
                    <Link href="/vacation">Alle Anträge anzeigen</Link>
                  </Button>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <CheckCircle2 className="h-10 w-10 text-green-500 mb-2" />
                <p className="text-muted-foreground">
                  Alle Urlaubsanträge wurden bearbeitet
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
