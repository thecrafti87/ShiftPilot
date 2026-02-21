import { redirect } from "next/navigation";
import {
  getSession as getLocalSession,
  destroySession,
  type SessionUser,
} from "./local-auth";

export type { SessionUser };

export async function getSession(): Promise<SessionUser | null> {
  return getLocalSession();
}

export async function requireAuth(): Promise<SessionUser> {
  const session = await getSession();

  if (!session) {
    redirect("/auth/login");
  }

  return session;
}

export async function requireAdmin(): Promise<SessionUser> {
  const session = await requireAuth();

  if (session.role !== "ADMIN") {
    redirect("/dashboard");
  }

  return session;
}

export async function signOut() {
  await destroySession();
  redirect("/auth/login");
}
