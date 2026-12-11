import { cookies } from "next/headers";
import { setRequestLocale } from "next-intl/server";
import { AppShell } from "@/components/layout/AppShell";
import { requirePageActor } from "@/lib/auth/actor-page";
import type { Role } from "@/lib/auth/roles";
import { fetchOrganizations } from "@/lib/backend/services";
import { SIDEBAR_COOKIE, parseSidebarState } from "@/lib/layout";

const toShellOrg = (org: { id: string; name: string; role: Role }) => ({
  id: org.id,
  name: org.name,
  role: org.role,
});

export default async function AppLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  // Proxy asosiy himoya, bu esa ikkinchi qatlam: sessiyasiz hech narsa render qilinmaydi.
  const user = await requirePageActor(locale);

  // Tashkilotlar ro'yxati backenddan (GET /organizations/); xato bo'lsa /auth/me ro'yxati ishlatiladi.
  const orgs = await fetchOrganizations();
  const organizations = orgs.ok ? orgs.value : user.organizations;

  const initialSidebar = parseSidebarState((await cookies()).get(SIDEBAR_COOKIE)?.value);

  return (
    <AppShell
      user={{
        name: user.name,
        email: user.email,
        role: user.role,
        dept: user.dept,
        organization: toShellOrg(user.organization),
        organizations: organizations.map(toShellOrg),
      }}
      initialSidebar={initialSidebar}
    >
      {children}
    </AppShell>
  );
}
