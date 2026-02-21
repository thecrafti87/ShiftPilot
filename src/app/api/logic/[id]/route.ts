import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { z } from "zod";

const updateLogicModuleSchema = z.object({
  name: z.string().min(1, "Name ist erforderlich"),
  description: z.string().nullable().optional(),
  conditions: z.string().optional(),
  conditionOperator: z.enum(["AND", "OR"]).optional(),
  actions: z.string().optional(),
  priority: z.number().int().min(1).max(100).optional(),
  isActive: z.boolean().optional(),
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

    const logicModule = await prisma.logicModule.findFirst({
      where: {
        id,
        tenantId: session.tenantId,
      },
    });

    if (!logicModule) {
      return NextResponse.json({ error: "Logik-Modul nicht gefunden" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: logicModule });
  } catch (error) {
    console.error("Error fetching logic module:", error);
    return NextResponse.json(
      { error: "Fehler beim Laden des Logik-Moduls" },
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

    // Verify logic module belongs to tenant
    const existingModule = await prisma.logicModule.findFirst({
      where: {
        id,
        tenantId: session.tenantId,
      },
    });

    if (!existingModule) {
      return NextResponse.json({ error: "Logik-Modul nicht gefunden" }, { status: 404 });
    }

    const body = await request.json();
    const validatedData = updateLogicModuleSchema.parse(body);

    const logicModule = await prisma.logicModule.update({
      where: { id },
      data: {
        name: validatedData.name,
        description: validatedData.description,
        conditions: validatedData.conditions,
        conditionOperator: validatedData.conditionOperator,
        actions: validatedData.actions,
        priority: validatedData.priority,
        isActive: validatedData.isActive,
      },
    });

    return NextResponse.json({ success: true, data: logicModule });
  } catch (error) {
    console.error("Error updating logic module:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Ungültige Eingabedaten", details: error.issues },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Fehler beim Aktualisieren des Logik-Moduls" },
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

    // Verify logic module belongs to tenant
    const logicModule = await prisma.logicModule.findFirst({
      where: {
        id,
        tenantId: session.tenantId,
      },
    });

    if (!logicModule) {
      return NextResponse.json({ error: "Logik-Modul nicht gefunden" }, { status: 404 });
    }

    await prisma.logicModule.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, message: "Logik-Modul gelöscht" });
  } catch (error) {
    console.error("Error deleting logic module:", error);
    return NextResponse.json(
      { error: "Fehler beim Löschen des Logik-Moduls" },
      { status: 500 }
    );
  }
}
