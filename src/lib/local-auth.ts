import { cookies } from "next/headers";
import { prisma } from "./db";
import bcrypt from "bcryptjs";

// SQLite doesn't support enums, so we use string constants
const UserRole = {
  ADMIN: "ADMIN",
  EMPLOYEE: "EMPLOYEE",
} as const;

const SESSION_COOKIE_NAME = "shiftpilot_session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  role: string;
  tenantId: string;
  employeeId: string | null;
}

// Generate a simple session token
function generateSessionToken(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let token = "";
  for (let i = 0; i < 64; i++) {
    token += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return token;
}

// Hash password
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

// Verify password
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// Create a session for a user
export async function createSession(userId: string): Promise<string> {
  const sessionToken = generateSessionToken();
  const expires = new Date(Date.now() + SESSION_MAX_AGE * 1000);

  await prisma.session.create({
    data: {
      sessionToken,
      userId,
      expires,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, sessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SESSION_MAX_AGE,
    path: "/",
  });

  return sessionToken;
}

// Get the current session
export async function getSession(): Promise<SessionUser | null> {
  try {
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

    if (!sessionToken) {
      return null;
    }

    const session = await prisma.session.findUnique({
      where: { sessionToken },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
            tenantId: true,
            employeeId: true,
          },
        },
      },
    });

    if (!session || session.expires < new Date()) {
      // Session expired or not found
      if (session) {
        await prisma.session.delete({ where: { sessionToken } });
      }
      return null;
    }

    return session.user;
  } catch {
    return null;
  }
}

// Destroy the current session
export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (sessionToken) {
    await prisma.session.delete({ where: { sessionToken } }).catch(() => {});
    cookieStore.delete(SESSION_COOKIE_NAME);
  }
}

// Register a new user with tenant
export async function registerUser(data: {
  email: string;
  password: string;
  name: string;
  tenantName: string;
}): Promise<{ user: SessionUser; sessionToken: string }> {
  const passwordHash = await hashPassword(data.password);

  const result = await prisma.$transaction(async (tx) => {
    // Create tenant
    const tenant = await tx.tenant.create({
      data: {
        name: data.tenantName,
        settings: "{}",
      },
    });

    // Create user
    const user = await tx.user.create({
      data: {
        email: data.email,
        passwordHash,
        name: data.name,
        role: UserRole.ADMIN,
        tenantId: tenant.id,
      },
    });

    // Create default shift types
    await tx.shiftType.createMany({
      data: [
        {
          tenantId: tenant.id,
          name: "Frühschicht",
          startTime: "06:00",
          endTime: "14:00",
          breakMinutes: 30,
          color: "#22C55E",
        },
        {
          tenantId: tenant.id,
          name: "Spätschicht",
          startTime: "14:00",
          endTime: "22:00",
          breakMinutes: 30,
          color: "#3B82F6",
        },
        {
          tenantId: tenant.id,
          name: "Nachtschicht",
          startTime: "22:00",
          endTime: "06:00",
          breakMinutes: 45,
          color: "#8B5CF6",
        },
      ],
    });

    // Create default rules
    await tx.rule.createMany({
      data: [
        {
          tenantId: tenant.id,
          name: "Maximale Arbeitstage in Folge",
          scope: "GLOBAL",
          priority: "HARD",
          conditions: JSON.stringify([
            { type: "consecutive_work_days", operator: "greater_than", value: 6 },
          ]),
          actions: JSON.stringify([{ type: "block", message: "Maximal 6 Arbeitstage in Folge erlaubt" }]),
        },
        {
          tenantId: tenant.id,
          name: "Mindest-Ruhezeit",
          scope: "GLOBAL",
          priority: "HARD",
          conditions: JSON.stringify([
            { type: "rest_time_hours", operator: "less_than", value: 11 },
          ]),
          actions: JSON.stringify([{ type: "block", message: "Mindestens 11 Stunden Ruhezeit erforderlich" }]),
        },
      ],
    });

    return user;
  });

  const sessionToken = await createSession(result.id);

  return {
    user: {
      id: result.id,
      email: result.email,
      name: result.name,
      role: result.role,
      tenantId: result.tenantId,
      employeeId: result.employeeId,
    },
    sessionToken,
  };
}

// Login user
export async function loginUser(
  email: string,
  password: string
): Promise<{ user: SessionUser; sessionToken: string } | null> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      tenantId: true,
      employeeId: true,
      passwordHash: true,
    },
  });

  if (!user || !user.passwordHash) {
    return null;
  }

  const isValid = await verifyPassword(password, user.passwordHash);
  if (!isValid) {
    return null;
  }

  const sessionToken = await createSession(user.id);

  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      tenantId: user.tenantId,
      employeeId: user.employeeId,
    },
    sessionToken,
  };
}
