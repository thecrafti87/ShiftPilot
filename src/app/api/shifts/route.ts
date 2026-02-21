import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { z } from "zod";

const createShiftTypeSchema = z.object({
  name: z.string().min(1, "Name ist erforderlich"),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "Ungültiges Zeitformat"),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, "Ungültiges Zeitformat"),
  breakMinutes: z.number().min(0).max(120).default(0),
  color: z.string().default("#3B82F6"),
  isActive: z.boolean().default(true),
  requiredQualificationIds: z.array(z.string()).optional().default([]),
});

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Nicht authentifiziert" }, { status: 401 });
    }

    const shiftTypes = await prisma.shiftType.findMany({
      where: { tenantId: session.tenantId },
      include: {
        requiredQualifications: true,
      },
      orderBy: { startTime: "asc" },
    });

    return NextResponse.json({ success: true, data: shiftTypes });
  } catch (error) {
    console.error("Error fetching shift types:", error);
    return NextResponse.json(
      { error: "Fehler beim Laden der Schichttypen" },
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
    const validatedData = createShiftTypeSchema.parse(body);

    // Check for duplicate name within tenant
    const existingShiftType = await prisma.shiftType.findFirst({
      where: {
        tenantId: session.tenantId,
        name: validatedData.name,
      },
    });

    if (existingShiftType) {
      return NextResponse.json(
        { error: "Ein Schichttyp mit diesem Namen existiert bereits" },
        { status: 400 }
      );
    }

    // Verify qualifications belong to tenant
    if (validatedData.requiredQualificationIds.length > 0) {
      const qualifications = await prisma.qualification.findMany({
        where: {
          id: { in: validatedData.requiredQualificationIds },
          tenantId: session.tenantId,
        },
      });
      if (qualifications.length !== validatedData.requiredQualificationIds.length) {
        return NextResponse.json(
          { error: "Ungültige Qualifikationen" },
          { status: 400 }
        );
      }
    }

    const shiftType = await prisma.shiftType.create({
      data: {
        tenantId: session.tenantId,
        name: validatedData.name,
        startTime: validatedData.startTime,
        endTime: validatedData.endTime,
        breakMinutes: validatedData.breakMinutes,
        color: validatedData.color,
        isActive: validatedData.isActive,
        requiredQualifications: {
          connect: validatedData.requiredQualificationIds.map((id) => ({ id })),
        },
      },
      include: {
        requiredQualifications: true,
      },
    });

    return NextResponse.json({ success: true, data: shiftType }, { status: 201 });
  } catch (error) {
    console.error("Error creating shift type:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Ungültige Eingabedaten", details: error.issues },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Fehler beim Anlegen des Schichttyps" },
      { status: 500 }
    );
  }
}
