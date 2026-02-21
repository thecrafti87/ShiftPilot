import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { z } from "zod";

const updateShiftTypeSchema = z.object({
  name: z.string().min(1, "Name ist erforderlich"),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "Ungültiges Zeitformat"),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, "Ungültiges Zeitformat"),
  breakMinutes: z.number().min(0).max(120).default(0),
  color: z.string().optional(),
  isActive: z.boolean().optional(),
  requiredQualificationIds: z.array(z.string()).optional().default([]),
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

    const shiftType = await prisma.shiftType.findFirst({
      where: {
        id,
        tenantId: session.tenantId,
      },
      include: {
        requiredQualifications: true,
      },
    });

    if (!shiftType) {
      return NextResponse.json({ error: "Schichttyp nicht gefunden" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: shiftType });
  } catch (error) {
    console.error("Error fetching shift type:", error);
    return NextResponse.json(
      { error: "Fehler beim Laden des Schichttyps" },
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

    // Verify shift type belongs to tenant
    const existingShiftType = await prisma.shiftType.findFirst({
      where: {
        id,
        tenantId: session.tenantId,
      },
    });

    if (!existingShiftType) {
      return NextResponse.json({ error: "Schichttyp nicht gefunden" }, { status: 404 });
    }

    const body = await request.json();
    const validatedData = updateShiftTypeSchema.parse(body);

    // Check for duplicate name within tenant (excluding current)
    const duplicateShiftType = await prisma.shiftType.findFirst({
      where: {
        tenantId: session.tenantId,
        name: validatedData.name,
        id: { not: id },
      },
    });

    if (duplicateShiftType) {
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

    const shiftType = await prisma.shiftType.update({
      where: { id },
      data: {
        name: validatedData.name,
        startTime: validatedData.startTime,
        endTime: validatedData.endTime,
        breakMinutes: validatedData.breakMinutes,
        color: validatedData.color,
        isActive: validatedData.isActive,
        requiredQualifications: {
          set: validatedData.requiredQualificationIds.map((qid) => ({ id: qid })),
        },
      },
      include: {
        requiredQualifications: true,
      },
    });

    return NextResponse.json({ success: true, data: shiftType });
  } catch (error) {
    console.error("Error updating shift type:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Ungültige Eingabedaten", details: error.issues },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Fehler beim Aktualisieren des Schichttyps" },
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

    // Verify shift type belongs to tenant
    const shiftType = await prisma.shiftType.findFirst({
      where: {
        id,
        tenantId: session.tenantId,
      },
      include: {
        _count: {
          select: { assignments: true },
        },
      },
    });

    if (!shiftType) {
      return NextResponse.json({ error: "Schichttyp nicht gefunden" }, { status: 404 });
    }

    // Check if shift type is used in assignments
    if (shiftType._count.assignments > 0) {
      return NextResponse.json(
        { error: "Schichttyp wird noch verwendet und kann nicht gelöscht werden" },
        { status: 400 }
      );
    }

    await prisma.shiftType.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, message: "Schichttyp gelöscht" });
  } catch (error) {
    console.error("Error deleting shift type:", error);
    return NextResponse.json(
      { error: "Fehler beim Löschen des Schichttyps" },
      { status: 500 }
    );
  }
}
