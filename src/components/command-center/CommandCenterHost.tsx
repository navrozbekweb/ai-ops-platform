"use client";

import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { AiCommandCenterModule } from "@/features/command-center/AiCommandCenterModule";
import type { Locale, PlatformSession } from "@/features/command-center/types/api";

type Route = "command-center" | "tasks";

const PATH: Record<Route, string> = {
  "command-center": "command-center",
  tasks: "ai-tasks",
};

/**
 * AI Command Center modulini panelga (Frontend 1) joylaydi. Sessiyani server beradi (bizning cookie'dan),
 * modul esa `/api/v1/*` orqali ishlaydi. Sidebar va header panelniki, modul ularni takrorlamaydi.
 */
export function CommandCenterHost({
  session,
  route,
}: {
  session: PlatformSession;
  route: Route;
}) {
  const locale = useLocale() as Locale;
  const router = useRouter();

  const center = (
    <AiCommandCenterModule
      session={session}
      activeRoute={route}
      activeOrganization={session.organizations[0] ?? null}
      locale={locale}
      onNavigate={(next) => router.push(`/${locale}/${PATH[next]}`)}
    />
  );

  if (route === "tasks") return center;
  return (
    <div className="border-border bg-surface h-[calc(100dvh-9rem)] min-h-[34rem] overflow-hidden rounded-xl border">
      {center}
    </div>
  );
}
