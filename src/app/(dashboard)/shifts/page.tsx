import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Clock } from "lucide-react";
import { ShiftTypesTable } from "@/components/shifts/shift-types-table";
import { ShiftTypesHeader, ShiftTypesEmptyState } from "@/components/shifts/shift-types-header";

async function getShiftTypes(tenantId: string) {
  return prisma.shiftType.findMany({
    where: { tenantId },
    include: {
      requiredQualifications: true,
      _count: {
        select: { assignments: true },
      },
    },
    orderBy: { startTime: "asc" },
  });
}

async function getQualifications(tenantId: string) {
  return prisma.qualification.findMany({
    where: { tenantId },
    orderBy: { name: "asc" },
  });
}

export default async function ShiftsPage() {
  const user = await requireAdmin();
  const [shiftTypes, qualifications] = await Promise.all([
    getShiftTypes(user.tenantId),
    getQualifications(user.tenantId),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Schichttypen</h1>
          <p className="text-muted-foreground">
            Definieren Sie die verschiedenen Schichtarten Ihres Unternehmens
          </p>
        </div>
        <ShiftTypesHeader qualifications={qualifications} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Alle Schichttypen</CardTitle>
          <CardDescription>
            {shiftTypes.length} Schichttypen definiert
          </CardDescription>
        </CardHeader>
        <CardContent>
          {shiftTypes.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <Clock className="h-10 w-10 text-muted-foreground mb-4" />
              <p className="text-muted-foreground mb-4">
                Noch keine Schichttypen angelegt
              </p>
              <ShiftTypesEmptyState qualifications={qualifications} />
            </div>
          ) : (
            <ShiftTypesTable shiftTypes={shiftTypes} qualifications={qualifications} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
