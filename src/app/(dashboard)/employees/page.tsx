import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus } from "lucide-react";
import Link from "next/link";
import { EmployeesTable } from "@/components/employees/employees-table";

async function getEmployees(tenantId: string) {
  return prisma.employee.findMany({
    where: { tenantId },
    include: {
      department: true,
      qualifications: true,
    },
    orderBy: { name: "asc" },
  });
}

export default async function EmployeesPage() {
  const user = await requireAdmin();
  const employees = await getEmployees(user.tenantId);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Mitarbeiter</h1>
          <p className="text-muted-foreground">
            Verwalten Sie Ihre Mitarbeiter und deren Einstellungen
          </p>
        </div>
        <Button asChild>
          <Link href="/employees/new">
            <Plus className="mr-2 h-4 w-4" />
            Mitarbeiter anlegen
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Alle Mitarbeiter</CardTitle>
          <CardDescription>
            {employees.length} Mitarbeiter insgesamt
          </CardDescription>
        </CardHeader>
        <CardContent>
          {employees.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <p className="text-muted-foreground mb-4">
                Noch keine Mitarbeiter angelegt
              </p>
              <Button asChild>
                <Link href="/employees/new">
                  <Plus className="mr-2 h-4 w-4" />
                  Ersten Mitarbeiter anlegen
                </Link>
              </Button>
            </div>
          ) : (
            <EmployeesTable employees={employees} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
