import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { registerUser } from "@/lib/local-auth";
import { z } from "zod";

const registerSchema = z.object({
  email: z.string().email("Ungültige E-Mail-Adresse"),
  password: z.string().min(6, "Passwort muss mindestens 6 Zeichen lang sein"),
  name: z.string().min(1, "Name ist erforderlich"),
  companyName: z.string().min(1, "Firmenname ist erforderlich"),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validatedData = registerSchema.parse(body);

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: validatedData.email },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "Ein Benutzer mit dieser E-Mail existiert bereits" },
        { status: 400 }
      );
    }

    // Register user with tenant
    const { user } = await registerUser({
      email: validatedData.email,
      password: validatedData.password,
      name: validatedData.name,
      tenantName: validatedData.companyName,
    });

    return NextResponse.json({
      success: true,
      data: {
        userId: user.id,
        tenantId: user.tenantId,
      },
    });
  } catch (error) {
    console.error("Registration error:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Ungültige Eingabedaten", details: error.issues },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Registrierung fehlgeschlagen" },
      { status: 500 }
    );
  }
}
