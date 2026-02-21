import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmployeeForm } from "@/components/employees/employee-form";
import { EmployeeRulesSection } from "@/components/employees/employee-rules-section";

async function getEmployee(tenantId: string, employeeId: string) {
  return prisma.employee.findFirst({
    where: {
      id: employeeId,
      tenantId,
    },
    include: {
      qualifications: {
        select: { id: true },
      },
    },
  });
}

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

async function getEmployeeRules(tenantId: string, employeeId: string) {
  return prisma.rule.findMany({
    where: {
      tenantId,
      employeeId,
    },
    orderBy: [{ priority: "asc" }, { name: "asc" }],
  });
}

async function getAllEmployees(tenantId: string) {
  return prisma.employee.findMany({
    where: { tenantId },
    select: { id: true, name: true },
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

export default async function EditEmployeePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireAdmin();
  const { id } = await params;

  const [employee, departments, qualifications, rules, allEmployees, shiftTypes] = await Promise.all([
    getEmployee(user.tenantId, id),
    getDepartments(user.tenantId),
    getQualifications(user.tenantId),
    getEmployeeRules(user.tenantId, id),
    getAllEmployees(user.tenantId),
    getShiftTypes(user.tenantId),
  ]);

  if (!employee) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Mitarbeiter bearbeiten</h1>
        <p className="text-muted-foreground">
          Bearbeiten Sie die Daten von {employee.name}
        </p>
      </div>

      <EmployeeForm
        departments={departments}
        qualifications={qualifications}
        shiftTypes={shiftTypes}
        initialData={employee}
      />

      <Card>
        <CardHeader>
          <CardTitle>Individuelle Regeln</CardTitle>
          <CardDescription>
            Regeln die nur für {employee.name} gelten
          </CardDescription>
        </CardHeader>
        <CardContent>
          <EmployeeRulesSection
            rules={rules}
            employees={allEmployees}
            employeeId={employee.id}
            employeeName={employee.name}
          />
        </CardContent>
      </Card>
    </div>
  );
}
