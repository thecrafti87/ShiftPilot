import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { z } from "zod";

const conditionSchema = z.object({
  type: z.string(),
  operator: z.string(),
  value: z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]),
});

const actionSchema = z.object({
  type: z.string(),
  value: z.union([z.string(), z.number(), z.boolean()]).optional(),
  message: z.string().optional(),
});

const createRuleSchema = z.object({
  name: z.string().min(1, "Name ist erforderlich"),
  scope: z.enum(["GLOBAL", "INDIVIDUAL"]),
  priority: z.enum(["HARD", "SOFT", "WISH"]),
  employeeId: z.string().nullable().optional(),
  conditions: z.array(conditionSchema),
  actions: z.array(actionSchema),
  isActive: z.boolean().default(true),
});

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Nicht authentifiziert" }, { status: 401 });
    }

    const rules = await prisma.rule.findMany({
      where: { tenantId: session.tenantId },
      include: {
        employee: {
          select: { id: true, name: true },
        },
      },
      orderBy: [{ priority: "asc" }, { name: "asc" }],
    });

    return NextResponse.json({ success: true, data: rules });
  } catch (error) {
    console.error("Error fetching rules:", error);
    return NextResponse.json(
      { error: "Fehler beim Laden der Regeln" },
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
    const validatedData = createRuleSchema.parse(body);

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

    const rule = await prisma.rule.create({
      data: {
        tenantId: session.tenantId,
        name: validatedData.name,
        scope: validatedData.scope,
        priority: validatedData.priority,
        employeeId: validatedData.employeeId,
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

    return NextResponse.json({ success: true, data: rule }, { status: 201 });
  } catch (error) {
    console.error("Error creating rule:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Ungültige Eingabedaten", details: error.issues },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Fehler beim Anlegen der Regel" },
      { status: 500 }
    );
  }
}
