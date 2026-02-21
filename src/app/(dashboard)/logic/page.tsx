import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Cog } from "lucide-react";
import { LogicModulesTable } from "@/components/logic/logic-modules-table";
import { LogicModulesHeader } from "@/components/logic/logic-modules-header";

async function getLogicModules(tenantId: string) {
  return prisma.logicModule.findMany({
    where: { tenantId },
    orderBy: [{ priority: "asc" }, { name: "asc" }],
  });
}

export default async function LogicPage() {
  const user = await requireAdmin();
  const logicModules = await getLogicModules(user.tenantId);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Logik-Module</h1>
          <p className="text-muted-foreground">
            Erweiterte Logik für die automatische Dienstplanerstellung
          </p>
        </div>
        <LogicModulesHeader />
      </div>

      {/* Info Section */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Was sind Logik-Module?</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Logik-Module sind erweiterte Regeln mit komplexeren Bedingungskombinationen (UND/ODER).
            Sie ermöglichen feinere Kontrolle über die automatische Schichtplanung und können
            mehrere Bedingungen logisch verknüpfen.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Alle Logik-Module</CardTitle>
          <CardDescription>
            {logicModules.length} Logik-Module definiert
          </CardDescription>
        </CardHeader>
        <CardContent>
          {logicModules.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <Cog className="h-10 w-10 text-muted-foreground mb-4" />
              <p className="text-muted-foreground mb-4">
                Noch keine Logik-Module angelegt
              </p>
              <LogicModulesHeader emptyState />
            </div>
          ) : (
            <LogicModulesTable logicModules={logicModules} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
