import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { z } from "zod";

const updateRuleSchema = z.object({
  name: z.string().min(1, "Name ist erforderlich"),
  scope: z.enum(["GLOBAL", "INDIVIDUAL"]),
  priority: z.enum(["HARD", "SOFT", "WISH"]),
  employeeId: z.string().nullable().optional(),
  conditions: z.array(z.object({
    type: z.string(),
    operator: z.string(),
    value: z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]),
  })),
  actions: z.array(z.object({
    type: z.string(),
    value: z.union([z.string(), z.number(), z.boolean()]).optional(),
    message: z.string().optional(),
  })),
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

    const rule = await prisma.rule.findFirst({
      where: {
        id,
        tenantId: session.tenantId,
      },
      include: {
        employee: {
          select: { id: true, name: true },
        },
      },
    });

    if (!rule) {
      return NextResponse.json({ error: "Regel nicht gefunden" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: rule });
  } catch (error) {
    console.error("Error fetching rule:", error);
    return NextResponse.json(
      { error: "Fehler beim Laden der Regel" },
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

    // Verify rule belongs to tenant
    const existingRule = await prisma.rule.findFirst({
      where: {
        id,
        tenantId: session.tenantId,
      },
    });

    if (!existingRule) {
      return NextResponse.json({ error: "Regel nicht gefunden" }, { status: 404 });
    }

    const body = await request.json();
    const validatedData = updateRuleSchema.parse(body);

    // Validate individual rule has employee
    if (validatedData.scope === "INDIVIDUAL" && !validatedData.employeeId) {
      return NextResponse.json(
        { error: "Für individuelle Regeln muss ein Mitarbeiter ausgewählt werden" },
        { status: 400 }
      );
    }

    // Verify employee belongs to tenant if individual
    if (validatedData.employeeId) {
      const employee = await prisma.employee.findFirst({
        where: {
          id: validatedData.employeeId,
          tenantId: session.tenantId,
        },
      });
      if (!employee) {
        return NextResponse.json(
          { error: "Ungültiger Mitarbeiter" },
          { status: 400 }
        );
      }
    }

    const rule = await prisma.rule.update({
      where: { id },
      data: {
        name: validatedData.name,
        scope: validatedData.scope,
        priority: validatedData.priority,
        employeeId: validatedData.scope === "INDIVIDUAL" ? validatedData.employeeId : null,
        conditions: JSON.stringify(validatedData.conditions),
        actions: JSON.stringify(validatedData.actions),
        isActive: validatedData.isActive,
      },
      include: {
        employee: {
          select: { id: true, name: true },
        },
      },
    });

    return NextResponse.json({ success: true, data: rule });
  } catch (error) {
    console.error("Error updating rule:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Ungültige Eingabedaten", details: error.issues },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Fehler beim Aktualisieren der Regel" },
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

    // Verify rule belongs to tenant
    const rule = await prisma.rule.findFirst({
      where: {
        id,
        tenantId: session.tenantId,
      },
    });

    if (!rule) {
      return NextResponse.json({ error: "Regel nicht gefunden" }, { status: 404 });
    }

    await prisma.rule.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, message: "Regel gelöscht" });
  } catch (error) {
    console.error("Error deleting rule:", error);
    return NextResponse.json(
      { error: "Fehler beim Löschen der Regel" },
      { status: 500 }
    );
  }
}
