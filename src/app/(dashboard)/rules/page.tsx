import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, Shield, AlertTriangle, Star } from "lucide-react";
import { RulesHeader } from "@/components/rules/rules-header";
import { RulesTable } from "@/components/rules/rules-table";

async function getRules(tenantId: string) {
  return prisma.rule.findMany({
    where: { tenantId },
    include: {
      employee: {
        select: { id: true, name: true },
      },
    },
    orderBy: [{ priority: "asc" }, { name: "asc" }],
  });
}

async function getEmployees(tenantId: string) {
  return prisma.employee.findMany({
    where: { tenantId },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
}

export default async function RulesPage() {
  const user = await requireAdmin();
  const [rules, employees] = await Promise.all([
    getRules(user.tenantId),
    getEmployees(user.tenantId),
  ]);

  const globalRules = rules.filter((r) => r.scope === "GLOBAL");
  const individualRules = rules.filter((r) => r.scope === "INDIVIDUAL");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Regeln</h1>
          <p className="text-muted-foreground">
            Definieren Sie Regeln für die automatische Dienstplanerstellung
          </p>
        </div>
        <RulesHeader employees={employees} />
      </div>

      {/* Info Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Shield className="h-4 w-4 text-red-500" />
              Hart (Pflicht)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Dürfen niemals verletzt werden. Bei Verletzung wird kein Plan generiert.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-yellow-500" />
              Weich (Soll)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Werden bevorzugt eingehalten, können bei Engpässen aber verletzt werden.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Star className="h-4 w-4 text-blue-500" />
              Wunsch (Kann)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Werden nur berücksichtigt, wenn alle anderen Regeln erfüllt sind.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Global Rules */}
      <Card>
        <CardHeader>
          <CardTitle>Globale Regeln</CardTitle>
          <CardDescription>
            Diese Regeln gelten für alle Mitarbeiter
          </CardDescription>
        </CardHeader>
        <CardContent>
          {globalRules.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <FileText className="h-10 w-10 text-muted-foreground mb-4" />
              <p className="text-muted-foreground mb-4">
                Noch keine globalen Regeln angelegt
              </p>
            </div>
          ) : (
            <RulesTable rules={globalRules} employees={employees} />
          )}
        </CardContent>
      </Card>

      {/* Individual Rules */}
      <Card>
        <CardHeader>
          <CardTitle>Individuelle Regeln</CardTitle>
          <CardDescription>
            Diese Regeln gelten nur für bestimmte Mitarbeiter
          </CardDescription>
        </CardHeader>
        <CardContent>
          {individualRules.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <FileText className="h-10 w-10 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">
                Noch keine individuellen Regeln angelegt
              </p>
            </div>
          ) : (
            <RulesTable rules={individualRules} employees={employees} showEmployee />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
