import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { startOfMonth, endOfMonth } from "date-fns";
import { UTCDate } from "@date-fns/utc";
import { z } from "zod";

const createAssignmentSchema = z.object({
  employeeId: z.string().min(1, "Mitarbeiter ist erforderlich"),
  shiftTypeId: z.string().min(1, "Schichttyp ist erforderlich"),
  date: z.string().transform((str) => new Date(str)),
});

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
    const validatedData = createAssignmentSchema.parse(body);

    // Verify employee belongs to tenant
    const employee = await prisma.employee.findFirst({
      where: { id: validatedData.employeeId, tenantId: session.tenantId },
    });
    if (!employee) {
      return NextResponse.json({ error: "Mitarbeiter nicht gefunden" }, { status: 404 });
    }

    // Verify shift type belongs to tenant
    const shiftType = await prisma.shiftType.findFirst({
      where: { id: validatedData.shiftTypeId, tenantId: session.tenantId },
    });
    if (!shiftType) {
      return NextResponse.json({ error: "Schichttyp nicht gefunden" }, { status: 404 });
    }

    // Find or create a schedule for this period. Compute the month bounds in
    // UTC so a manually created schedule uses the same timezone-independent
    // period as the generator (UTC midnight, no day shift).
    const periodStart = startOfMonth(new UTCDate(validatedData.date));
    const periodEnd = endOfMonth(new UTCDate(validatedData.date));

    let schedule = await prisma.schedule.findFirst({
      where: {
        tenantId: session.tenantId,
        periodStart: { lte: validatedData.date },
        periodEnd: { gte: validatedData.date },
        status: "PUBLISHED",
      },
    });

    if (!schedule) {
      schedule = await prisma.schedule.create({
        data: {
          tenantId: session.tenantId,
          periodStart,
          periodEnd,
          status: "PUBLISHED",
          createdById: session.id,
        },
      });
    }

    // Check if assignment already exists
    const existingAssignment = await prisma.assignment.findFirst({
      where: {
        scheduleId: schedule.id,
        employeeId: validatedData.employeeId,
        date: validatedData.date,
      },
    });

    if (existingAssignment) {
      // Update existing assignment
      const assignment = await prisma.assignment.update({
        where: { id: existingAssignment.id },
        data: {
          shiftTypeId: validatedData.shiftTypeId,
          isManual: true,
        },
        include: {
          employee: true,
          shiftType: true,
        },
      });
      return NextResponse.json({ success: true, data: assignment });
    }

    // Create new assignment
    const assignment = await prisma.assignment.create({
      data: {
        scheduleId: schedule.id,
        employeeId: validatedData.employeeId,
        shiftTypeId: validatedData.shiftTypeId,
        date: validatedData.date,
        isManual: true,
        conflictFlags: "[]",
      },
      include: {
        employee: true,
        shiftType: true,
      },
    });

    return NextResponse.json({ success: true, data: assignment }, { status: 201 });
  } catch (error) {
    console.error("Error creating assignment:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Ungültige Eingabedaten", details: error.issues },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Fehler beim Erstellen der Zuweisung" },
      { status: 500 }
    );
  }
}
