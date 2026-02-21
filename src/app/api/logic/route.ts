import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { z } from "zod";

const createLogicModuleSchema = z.object({
  name: z.string().min(1, "Name ist erforderlich"),
  description: z.string().nullable().optional(),
  conditions: z.string().default("[]"),
  conditionOperator: z.enum(["AND", "OR"]).default("AND"),
  actions: z.string().default("[]"),
  priority: z.number().int().min(1).max(100).default(10),
  isActive: z.boolean().default(true),
});

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Nicht authentifiziert" }, { status: 401 });
    }

    const logicModules = await prisma.logicModule.findMany({
      where: { tenantId: session.tenantId },
      orderBy: [{ priority: "asc" }, { name: "asc" }],
    });

    return NextResponse.json({ success: true, data: logicModules });
  } catch (error) {
    console.error("Error fetching logic modules:", error);
    return NextResponse.json(
      { error: "Fehler beim Laden der Logik-Module" },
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
    const validatedData = createLogicModuleSchema.parse(body);

    const logicModule = await prisma.logicModule.create({
      data: {
        tenantId: session.tenantId,
        name: validatedData.name,
        description: validatedData.description,
        conditions: validatedData.conditions,
        conditionOperator: validatedData.conditionOperator,
        actions: validatedData.actions,
        priority: validatedData.priority,
        isActive: validatedData.isActive,
      },
    });

    return NextResponse.json({ success: true, data: logicModule }, { status: 201 });
  } catch (error) {
    console.error("Error creating logic module:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Ungültige Eingabedaten", details: error.issues },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Fehler beim Anlegen des Logik-Moduls" },
      { status: 500 }
    );
  }
}
