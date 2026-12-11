import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/layout/PageHeader";
import { ProfileHero } from "@/components/profile/ProfileHero";
import { ProfileView } from "@/components/profile/ProfileView";
import { requirePageActor } from "@/lib/auth/actor-page";
import { fetchBranches, fetchProfileStats } from "@/lib/backend/services";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "nav" });
  return { title: t("profile") };
}

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const actor = await requirePageActor(locale, "profile");
  const t = await getTranslations("profile");
  const tRoles = await getTranslations("roles");
  // Filial nomi GET /branches/ dan; ro'yxat olinmasa filial ko'rsatilmaydi.
  const branches = await fetchBranches();
  const branchName =
    branches.ok && actor.branchId
      ? (branches.value.find((b) => String(b.id) === actor.branchId)?.name ?? null)
      : null;

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <ProfileHero
        profile={{
          name: actor.name,
          email: actor.email,
          roleLabel: tRoles(actor.role),
          dept: actor.dept,
          managerName: actor.managerName,
          organizationName: actor.organization.name,
          branchName,
        }}
        stats={await fetchProfileStats(actor)}
      />
      <ProfileView profile={{ name: actor.name, email: actor.email }} />
    </>
  );
}
