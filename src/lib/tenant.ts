import { prisma } from "@/lib/db";
import { TenantContext, TenantSettings } from "@/types";

const DEFAULT_TENANT_SETTINGS: TenantSettings = {
  defaultVacationDays: 30,
  defaultRestHours: 11,
  maxConsecutiveWorkDays: 6,
  minFreeWeekendsPerMonth: 2,
  timezone: "Europe/Berlin",
  locale: "de-DE",
  federalState: "BY", // Bayern as default
};

export async function getTenantContext(tenantId: string): Promise<TenantContext | null> {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
  });

  if (!tenant) {
    return null;
  }

  const settings = {
    ...DEFAULT_TENANT_SETTINGS,
    ...(tenant.settings as Partial<TenantSettings>),
  };

  return {
    tenantId: tenant.id,
    tenantName: tenant.name,
    settings,
  };
}

export async function createTenant(name: string, adminEmail: string, adminPassword: string) {
  // This function would be called during registration
  // For now, it's a placeholder for the registration flow
  const tenant = await prisma.tenant.create({
    data: {
      name,
      settings: JSON.stringify(DEFAULT_TENANT_SETTINGS),
    },
  });

  return tenant;
}

// Helper function to ensure tenant access
export function withTenantFilter<T extends { tenantId: string }>(
  tenantId: string,
  data: T
): T {
  if (data.tenantId !== tenantId) {
    throw new Error("Unauthorized: Tenant mismatch");
  }
  return data;
}

// Type-safe wrapper for Prisma queries that includes tenant filtering
export function createTenantPrisma(tenantId: string) {
  return {
    // Employees
    employees: {
      findMany: (args?: Parameters<typeof prisma.employee.findMany>[0]) =>
        prisma.employee.findMany({
          ...args,
          where: { ...args?.where, tenantId },
        }),
      findUnique: async (args: Parameters<typeof prisma.employee.findUnique>[0]) => {
        const employee = await prisma.employee.findUnique(args);
        if (employee && employee.tenantId !== tenantId) return null;
        return employee;
      },
      create: (args: Parameters<typeof prisma.employee.create>[0]) =>
        prisma.employee.create({
          ...args,
          data: { ...args.data, tenantId } as Parameters<typeof prisma.employee.create>[0]["data"],
        }),
      update: async (args: Parameters<typeof prisma.employee.update>[0]) => {
        const employee = await prisma.employee.findUnique({ where: args.where });
        if (!employee || employee.tenantId !== tenantId) {
          throw new Error("Unauthorized");
        }
        return prisma.employee.update(args);
      },
      delete: async (args: Parameters<typeof prisma.employee.delete>[0]) => {
        const employee = await prisma.employee.findUnique({ where: args.where });
        if (!employee || employee.tenantId !== tenantId) {
          throw new Error("Unauthorized");
        }
        return prisma.employee.delete(args);
      },
    },

    // Departments
    departments: {
      findMany: (args?: Parameters<typeof prisma.department.findMany>[0]) =>
        prisma.department.findMany({
          ...args,
          where: { ...args?.where, tenantId },
        }),
      findUnique: async (args: Parameters<typeof prisma.department.findUnique>[0]) => {
        const department = await prisma.department.findUnique(args);
        if (department && department.tenantId !== tenantId) return null;
        return department;
      },
      create: (args: Parameters<typeof prisma.department.create>[0]) =>
        prisma.department.create({
          ...args,
          data: { ...args.data, tenantId } as Parameters<typeof prisma.department.create>[0]["data"],
        }),
      update: async (args: Parameters<typeof prisma.department.update>[0]) => {
        const department = await prisma.department.findUnique({ where: args.where });
        if (!department || department.tenantId !== tenantId) {
          throw new Error("Unauthorized");
        }
        return prisma.department.update(args);
      },
      delete: async (args: Parameters<typeof prisma.department.delete>[0]) => {
        const department = await prisma.department.findUnique({ where: args.where });
        if (!department || department.tenantId !== tenantId) {
          throw new Error("Unauthorized");
        }
        return prisma.department.delete(args);
      },
    },

    // ShiftTypes
    shiftTypes: {
      findMany: (args?: Parameters<typeof prisma.shiftType.findMany>[0]) =>
        prisma.shiftType.findMany({
          ...args,
          where: { ...args?.where, tenantId },
        }),
      findUnique: async (args: Parameters<typeof prisma.shiftType.findUnique>[0]) => {
        const shiftType = await prisma.shiftType.findUnique(args);
        if (shiftType && shiftType.tenantId !== tenantId) return null;
        return shiftType;
      },
      create: (args: Parameters<typeof prisma.shiftType.create>[0]) =>
        prisma.shiftType.create({
          ...args,
          data: { ...args.data, tenantId } as Parameters<typeof prisma.shiftType.create>[0]["data"],
        }),
      update: async (args: Parameters<typeof prisma.shiftType.update>[0]) => {
        const shiftType = await prisma.shiftType.findUnique({ where: args.where });
        if (!shiftType || shiftType.tenantId !== tenantId) {
          throw new Error("Unauthorized");
        }
        return prisma.shiftType.update(args);
      },
      delete: async (args: Parameters<typeof prisma.shiftType.delete>[0]) => {
        const shiftType = await prisma.shiftType.findUnique({ where: args.where });
        if (!shiftType || shiftType.tenantId !== tenantId) {
          throw new Error("Unauthorized");
        }
        return prisma.shiftType.delete(args);
      },
    },

    // Schedules
    schedules: {
      findMany: (args?: Parameters<typeof prisma.schedule.findMany>[0]) =>
        prisma.schedule.findMany({
          ...args,
          where: { ...args?.where, tenantId },
        }),
      findUnique: async (args: Parameters<typeof prisma.schedule.findUnique>[0]) => {
        const schedule = await prisma.schedule.findUnique(args);
        if (schedule && schedule.tenantId !== tenantId) return null;
        return schedule;
      },
      create: (args: Parameters<typeof prisma.schedule.create>[0]) =>
        prisma.schedule.create({
          ...args,
          data: { ...args.data, tenantId } as Parameters<typeof prisma.schedule.create>[0]["data"],
        }),
      update: async (args: Parameters<typeof prisma.schedule.update>[0]) => {
        const schedule = await prisma.schedule.findUnique({ where: args.where });
        if (!schedule || schedule.tenantId !== tenantId) {
          throw new Error("Unauthorized");
        }
        return prisma.schedule.update(args);
      },
      delete: async (args: Parameters<typeof prisma.schedule.delete>[0]) => {
        const schedule = await prisma.schedule.findUnique({ where: args.where });
        if (!schedule || schedule.tenantId !== tenantId) {
          throw new Error("Unauthorized");
        }
        return prisma.schedule.delete(args);
      },
    },

    // Rules
    rules: {
      findMany: (args?: Parameters<typeof prisma.rule.findMany>[0]) =>
        prisma.rule.findMany({
          ...args,
          where: { ...args?.where, tenantId },
        }),
      findUnique: async (args: Parameters<typeof prisma.rule.findUnique>[0]) => {
        const rule = await prisma.rule.findUnique(args);
        if (rule && rule.tenantId !== tenantId) return null;
        return rule;
      },
      create: (args: Parameters<typeof prisma.rule.create>[0]) =>
        prisma.rule.create({
          ...args,
          data: { ...args.data, tenantId } as Parameters<typeof prisma.rule.create>[0]["data"],
        }),
      update: async (args: Parameters<typeof prisma.rule.update>[0]) => {
        const rule = await prisma.rule.findUnique({ where: args.where });
        if (!rule || rule.tenantId !== tenantId) {
          throw new Error("Unauthorized");
        }
        return prisma.rule.update(args);
      },
      delete: async (args: Parameters<typeof prisma.rule.delete>[0]) => {
        const rule = await prisma.rule.findUnique({ where: args.where });
        if (!rule || rule.tenantId !== tenantId) {
          throw new Error("Unauthorized");
        }
        return prisma.rule.delete(args);
      },
    },

    // LogicModules
    logicModules: {
      findMany: (args?: Parameters<typeof prisma.logicModule.findMany>[0]) =>
        prisma.logicModule.findMany({
          ...args,
          where: { ...args?.where, tenantId },
        }),
      findUnique: async (args: Parameters<typeof prisma.logicModule.findUnique>[0]) => {
        const logicModule = await prisma.logicModule.findUnique(args);
        if (logicModule && logicModule.tenantId !== tenantId) return null;
        return logicModule;
      },
      create: (args: Parameters<typeof prisma.logicModule.create>[0]) =>
        prisma.logicModule.create({
          ...args,
          data: { ...args.data, tenantId } as Parameters<typeof prisma.logicModule.create>[0]["data"],
        }),
      update: async (args: Parameters<typeof prisma.logicModule.update>[0]) => {
        const logicModule = await prisma.logicModule.findUnique({ where: args.where });
        if (!logicModule || logicModule.tenantId !== tenantId) {
          throw new Error("Unauthorized");
        }
        return prisma.logicModule.update(args);
      },
      delete: async (args: Parameters<typeof prisma.logicModule.delete>[0]) => {
        const logicModule = await prisma.logicModule.findUnique({ where: args.where });
        if (!logicModule || logicModule.tenantId !== tenantId) {
          throw new Error("Unauthorized");
        }
        return prisma.logicModule.delete(args);
      },
    },

    // Qualifications
    qualifications: {
      findMany: (args?: Parameters<typeof prisma.qualification.findMany>[0]) =>
        prisma.qualification.findMany({
          ...args,
          where: { ...args?.where, tenantId },
        }),
      findUnique: async (args: Parameters<typeof prisma.qualification.findUnique>[0]) => {
        const qualification = await prisma.qualification.findUnique(args);
        if (qualification && qualification.tenantId !== tenantId) return null;
        return qualification;
      },
      create: (args: Parameters<typeof prisma.qualification.create>[0]) =>
        prisma.qualification.create({
          ...args,
          data: { ...args.data, tenantId } as Parameters<typeof prisma.qualification.create>[0]["data"],
        }),
      update: async (args: Parameters<typeof prisma.qualification.update>[0]) => {
        const qualification = await prisma.qualification.findUnique({ where: args.where });
        if (!qualification || qualification.tenantId !== tenantId) {
          throw new Error("Unauthorized");
        }
        return prisma.qualification.update(args);
      },
      delete: async (args: Parameters<typeof prisma.qualification.delete>[0]) => {
        const qualification = await prisma.qualification.findUnique({ where: args.where });
        if (!qualification || qualification.tenantId !== tenantId) {
          throw new Error("Unauthorized");
        }
        return prisma.qualification.delete(args);
      },
    },
  };
}
