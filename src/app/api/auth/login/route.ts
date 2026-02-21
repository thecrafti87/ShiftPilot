import { NextRequest, NextResponse } from "next/server";
import { loginUser } from "@/lib/local-auth";
import { z } from "zod";

const loginSchema = z.object({
  email: z.string().email("Ungültige E-Mail-Adresse"),
  password: z.string().min(1, "Passwort ist erforderlich"),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validatedData = loginSchema.parse(body);

    const result = await loginUser(validatedData.email, validatedData.password);

    if (!result) {
      return NextResponse.json(
        { error: "Ungültige E-Mail oder Passwort" },
        { status: 401 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        userId: result.user.id,
        tenantId: result.user.tenantId,
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Ungültige Eingabedaten", details: error.issues },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Anmeldung fehlgeschlagen" },
      { status: 500 }
    );
  }
}
