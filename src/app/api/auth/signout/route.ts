import { NextRequest, NextResponse } from "next/server";
import { destroySession } from "@/lib/local-auth";

export async function POST(request: NextRequest) {
  await destroySession();
  return NextResponse.redirect(new URL("/auth/login", request.url));
}
