import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { generateSchedule } from "@/engine/scheduler";
import { z } from "zod";

const generateScheduleSchema = z.object({
  periodStart: z.string().transform((str) => new Date(str)),
  periodEnd: z.string().transform((str) => new Date(str)),
  mode: z.enum(["new", "append"]).default("new"),
  respectFixedAssignments: z.boolean().default(true),
  simulationMode: z.boolean().default(true),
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
    const validatedData = generateScheduleSchema.parse(body);

    // Generate the schedule
    const result = await generateSchedule({
      tenantId: session.tenantId,
      periodStart: validatedData.periodStart,
      periodEnd: validatedData.periodEnd,
      mode: validatedData.mode,
      respectFixedAssignments: validatedData.respectFixedAssignments,
      simulationMode: validatedData.simulationMode,
    });

    // If not in simulation mode and successful, save the schedule
    if (!validatedData.simulationMode && result.success) {
      await prisma.$transaction(async (tx) => {
        // In "new" mode, replace any previously generated plan for the exact
        // same period. We match periodStart AND periodEnd exactly (not a loose
        // overlap) because the boundary day is shared between adjacent months
        // due to UTC normalization, and an overlap check would wrongly delete
        // the neighbouring month. Manual (fixed) assignments are preserved
        // because the scheduler re-emits them into result.assignments when
        // respectFixedAssignments is set. Assignments cascade-delete with their
        // schedule (see prisma schema onDelete: Cascade).
        if (validatedData.mode === "new") {
          await tx.schedule.deleteMany({
            where: {
              tenantId: session.tenantId,
              periodStart: validatedData.periodStart,
              periodEnd: validatedData.periodEnd,
            },
          });
        }

        // Create a new schedule (PUBLISHED so it shows in calendar)
        const schedule = await tx.schedule.create({
          data: {
            tenantId: session.tenantId,
            periodStart: validatedData.periodStart,
            periodEnd: validatedData.periodEnd,
            status: "PUBLISHED",
            createdById: session.id,
          },
        });

        // Create new assignments
        if (result.assignments.length > 0) {
          await tx.assignment.createMany({
            data: result.assignments.map((a) => ({
              scheduleId: schedule.id,
              employeeId: a.employeeId,
              shiftTypeId: a.shiftTypeId,
              date: a.date,
              isManual: a.isManual,
              conflictFlags: JSON.stringify(a.conflictFlags),
            })),
          });
        }
      });

      // Invalidate cached calendar/dashboard data so the saved plan
      // is picked up on the next refresh/navigation.
      revalidatePath("/calendar");
      revalidatePath("/dashboard");
    }

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("Error generating schedule:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Ungültige Eingabedaten", details: error.issues },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Fehler bei der Generierung des Dienstplans" },
      { status: 500 }
    );
  }
}
