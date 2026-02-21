import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { z } from "zod";

const createEmployeeSchema = z.object({
  name: z.string().min(1, "Name ist erforderlich"),
  email: z.string().email("Ungültige E-Mail-Adresse"),
  phone: z.string().nullable().optional(),
  departmentId: z.string().nullable().optional(),
  employmentType: z.enum(["VOLLZEIT", "TEILZEIT", "MINIJOB", "WERKSTUDENT"]),
  weeklyHours: z.number().min(1).max(60),
  contractStart: z.string().transform((str) => new Date(str)),
  contractEnd: z.string().nullable().optional().transform((str) => (str ? new Date(str) : null)),
  color: z.string().optional().default("#3B82F6"),
  requiresShiftRotation: z.boolean().optional().default(false),
  qualificationIds: z.array(z.string()).optional().default([]),
  preferences: z.string().optional().default("{}"),
});

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Nicht authentifiziert" }, { status: 401 });
    }

    const employees = await prisma.employee.findMany({
      where: { tenantId: session.tenantId },
      include: {
        department: true,
        qualifications: true,
      },
      orderBy: { name: "asc" },
    });

    return NextResponse.json({ success: true, data: employees });
  } catch (error) {
    console.error("Error fetching employees:", error);
    return NextResponse.json(
      { error: "Fehler beim Laden der Mitarbeiter" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Nicht authentifiziert" }, { status: 401 });
    }

    if (session.role !== "ADMIN") {
      return NextResponse.json({ error: "Keine Berechtigung" }, { status: 403 });
    }

    const body = await request.json();
    const validatedData = createEmployeeSchema.parse(body);

    // Check for duplicate email within tenant
    const existingEmployee = await prisma.employee.findFirst({
      where: {
        tenantId: session.tenantId,
        email: validatedData.email,
      },
    });

    if (existingEmployee) {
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

    const employee = await prisma.employee.create({
      data: {
        tenantId: session.tenantId,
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
          connect: validatedData.qualificationIds.map((id) => ({ id })),
        },
      },
      include: {
        department: true,
        qualifications: true,
      },
    });

    return NextResponse.json({ success: true, data: employee }, { status: 201 });
  } catch (error) {
    console.error("Error creating employee:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Ungültige Eingabedaten", details: error.issues },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Fehler beim Anlegen des Mitarbeiters" },
      { status: 500 }
    );
  }
}
