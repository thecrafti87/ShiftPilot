import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { z } from "zod";

const updateEmployeeSchema = z.object({
  name: z.string().min(1, "Name ist erforderlich"),
  email: z.string().email("Ungültige E-Mail-Adresse"),
  phone: z.string().nullable().optional(),
  departmentId: z.string().nullable().optional(),
  employmentType: z.enum(["VOLLZEIT", "TEILZEIT", "MINIJOB", "WERKSTUDENT"]),
  weeklyHours: z.number().min(1).max(60),
  contractStart: z.string().transform((str) => new Date(str)),
  contractEnd: z.string().nullable().optional().transform((str) => (str ? new Date(str) : null)),
  color: z.string().optional(),
  requiresShiftRotation: z.boolean().optional(),
  qualificationIds: z.array(z.string()).optional().default([]),
  preferences: z.string().optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Nicht authentifiziert" }, { status: 401 });
    }

    const { id } = await params;

    const employee = await prisma.employee.findFirst({
      where: {
        id,
        tenantId: session.tenantId,
      },
      include: {
        department: true,
        qualifications: true,
      },
    });

    if (!employee) {
      return NextResponse.json({ error: "Mitarbeiter nicht gefunden" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: employee });
  } catch (error) {
    console.error("Error fetching employee:", error);
    return NextResponse.json(
      { error: "Fehler beim Laden des Mitarbeiters" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Nicht authentifiziert" }, { status: 401 });
    }

    if (session.role !== "ADMIN") {
      return NextResponse.json({ error: "Keine Berechtigung" }, { status: 403 });
    }

    const { id } = await params;

    // Verify employee belongs to tenant
    const existingEmployee = await prisma.employee.findFirst({
      where: {
        id,
        tenantId: session.tenantId,
      },
    });

    if (!existingEmployee) {
      return NextResponse.json({ error: "Mitarbeiter nicht gefunden" }, { status: 404 });
    }

    const body = await request.json();
    const validatedData = updateEmployeeSchema.parse(body);

    // Check for duplicate email within tenant (excluding current employee)
    const duplicateEmployee = await prisma.employee.findFirst({
      where: {
        tenantId: session.tenantId,
        email: validatedData.email,
        id: { not: id },
      },
    });

    if (duplicateEmployee) {
      return NextResponse.json(
        { error: "Ein Mitarbeiter mit dieser E-Mail existiert bereits" },
        { status: 400 }
      );
    }

    // Verify department belongs to tenant
    if (validatedData.departmentId) {
      const department = await prisma.department.findFirst({
        where: {
          id: validatedData.departmentId,
          tenantId: session.tenantId,
        },
      });
      if (!department) {
        return NextResponse.json(
          { error: "Ungültige Abteilung" },
          { status: 400 }
        );
      }
    }

    // Verify qualifications belong to tenant
    if (validatedData.qualificationIds.length > 0) {
      const qualifications = await prisma.qualification.findMany({
        where: {
          id: { in: validatedData.qualificationIds },
          tenantId: session.tenantId,
        },
      });
      if (qualifications.length !== validatedData.qualificationIds.length) {
        return NextResponse.json(
          { error: "Ungültige Qualifikationen" },
          { status: 400 }
        );
      }
    }

    const employee = await prisma.employee.update({
      where: { id },
      data: {
        name: validatedData.name,
        email: validatedData.email,
        phone: validatedData.phone,
        departmentId: validatedData.departmentId,
        employmentType: validatedData.employmentType,
        weeklyHours: validatedData.weeklyHours,
        contractStart: validatedData.contractStart,
        contractEnd: validatedData.contractEnd,
        color: validatedData.color,
        requiresShiftRotation: validatedData.requiresShiftRotation,
        preferences: validatedData.preferences,
        qualifications: {
          set: validatedData.qualificationIds.map((qid) => ({ id: qid })),
        },
      },
      include: {
        department: true,
        qualifications: true,
      },
    });

    return NextResponse.json({ success: true, data: employee });
  } catch (error) {
    console.error("Error updating employee:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Ungültige Eingabedaten", details: error.issues },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Fehler beim Aktualisieren des Mitarbeiters" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Nicht authentifiziert" }, { status: 401 });
    }

    if (session.role !== "ADMIN") {
      return NextResponse.json({ error: "Keine Berechtigung" }, { status: 403 });
    }

    const { id } = await params;

    // Verify employee belongs to tenant
    const employee = await prisma.employee.findFirst({
      where: {
        id,
        tenantId: session.tenantId,
      },
    });

    if (!employee) {
      return NextResponse.json({ error: "Mitarbeiter nicht gefunden" }, { status: 404 });
    }

    await prisma.employee.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, message: "Mitarbeiter gelöscht" });
  } catch (error) {
    console.error("Error deleting employee:", error);
    return NextResponse.json(
      { error: "Fehler beim Löschen des Mitarbeiters" },
      { status: 500 }
    );
  }
}
