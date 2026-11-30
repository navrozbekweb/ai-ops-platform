import "server-only";
import type {
  PlatformSession,
  PlatformUserRole,
} from "@/features/command-center/types/api";
import { getSettings } from "@/lib/data/sections";
import type { Person } from "@/lib/data/types";
import { ORG_ID } from "./store";

const ROLE_LABEL: Record<Person["role"], PlatformUserRole> = {
  admin: "Workspace Admin",
  manager: "Operations Lead",
  employee: "Systems Analyst",
};

/** Biz hostmiz (Frontend 1): sessiyani o'z cookie'mizdagi foydalanuvchidan quramiz. */
export function backendConfigured(): boolean {
  return Boolean(process.env.FASTAPI_BACKEND_URL?.trim());
}

export function buildSession(actor: Person, locale = "uz"): PlatformSession {
  const settings = getSettings();
  const privileged = actor.role !== "employee";
  return {
    authenticated: true,
    // Mock backend ham "ulangan" hisoblanadi: modul chat va vazifalarni serverdan oladi.
    backendConfigured: true,
    user: {
      id: actor.id,
      fullName: actor.name,
      email: actor.email,
      role: ROLE_LABEL[actor.role],
      avatarUrl: "",
    },
    organizations: [
      { id: ORG_ID, name: settings.companyName, code: "AIOPS", region: "UZ" },
    ],
    activeOrganizationId: ORG_ID,
    permissions: {
      canAccessCommandCenter: settings.aiEnabled,
      canUploadFiles: settings.aiEnabled,
      canViewTasks: privileged,
      canDecideTasks: privileged,
    },
    apiMode: "live",
    authProvider: "frontend-1-sso",
    frontend1LoginUrl: `/${locale}/login`,
  };
}
