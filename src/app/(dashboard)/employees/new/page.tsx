import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { EmployeeForm } from "@/components/employees/employee-form";

async function getDepartments(tenantId: string) {
  return prisma.department.findMany({
    where: { tenantId },
    orderBy: { name: "asc" },
  });
}

async function getQualifications(tenantId: string) {
  return prisma.qualification.findMany({
    where: { tenantId },
    orderBy: { name: "asc" },
  });
}

async function getShiftTypes(tenantId: string) {
  return prisma.shiftType.findMany({
    where: { tenantId, isActive: true },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
}

export default async function NewEmployeePage() {
  const user = await requireAdmin();
  const [departments, qualifications, shiftTypes] = await Promise.all([
    getDepartments(user.tenantId),
    getQualifications(user.tenantId),
    getShiftTypes(user.tenantId),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Neuer Mitarbeiter</h1>
        <p className="text-muted-foreground">
          Legen Sie einen neuen Mitarbeiter an
        </p>
      </div>

      <EmployeeForm departments={departments} qualifications={qualifications} shiftTypes={shiftTypes} />
    </div>
  );
}
