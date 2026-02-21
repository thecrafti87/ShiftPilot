import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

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

    // Verify assignment belongs to tenant
    const assignment = await prisma.assignment.findFirst({
      where: { id },
      include: {
        schedule: true,
      },
    });

    if (!assignment || assignment.schedule.tenantId !== session.tenantId) {
      return NextResponse.json({ error: "Zuweisung nicht gefunden" }, { status: 404 });
    }

    await prisma.assignment.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting assignment:", error);
    return NextResponse.json(
      { error: "Fehler beim Löschen der Zuweisung" },
      { status: 500 }
    );
  }
}
