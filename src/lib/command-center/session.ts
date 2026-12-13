import "server-only";
import type {
  PlatformSession,
  PlatformUserRole,
} from "@/features/command-center/types/api";
import { fetchSettings } from "@/lib/backend/services";
import type { Actor } from "@/lib/data/types";

const ROLE_LABEL: Record<Actor["role"], PlatformUserRole> = {
  admin: "Workspace Admin",
  manager: "Operations Lead",
  employee: "Systems Analyst",
};

/** Biz hostmiz (Frontend 1): sessiyani o'z cookie'mizdagi foydalanuvchidan quramiz. */
export function backendConfigured(): boolean {
  return Boolean(process.env.FASTAPI_BACKEND_URL?.trim());
}

/**
 * AI Markaz suhbatlari va fayllari (hozircha xotiradagi mock) tashkilot VA foydalanuvchi bo'yicha
 * ajratiladi: backend id'lari tashkilotlar ichida takrorlanishi mumkin, shuning uchun faqat
 * foydalanuvchi id'si yetarli emas.
 */
export const ownerKey = (actor: Actor): string => `${actor.organization.id}:${actor.id}`;

/** Sozlamani backenddan oladi; xato bo'lsa AI o'chiq deb hisoblanadi (xavfsiz tomon). */
export async function aiEnabled(): Promise<boolean> {
  const result = await fetchSettings();
  return result.ok && result.value.aiEnabled;
}

export async function buildSession(
  actor: Actor,
  locale = "uz",
): Promise<PlatformSession> {
  const settings = await fetchSettings();
  const aiOn = settings.ok && settings.value.aiEnabled;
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
    organizations: actor.organizations.map((org) => ({
      id: org.id,
      name: org.name,
      code: org.slug.toUpperCase().slice(0, 12),
      region: "UZ",
    })),
    activeOrganizationId: actor.organization.id,
    permissions: {
      canAccessCommandCenter: aiOn,
      canUploadFiles: aiOn,
      canViewTasks: privileged,
      canDecideTasks: privileged,
    },
    apiMode: "live",
    authProvider: "frontend-1-sso",
    frontend1LoginUrl: `/${locale}/login`,
  };
}
