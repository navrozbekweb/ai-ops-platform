import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/layout/PageHeader";
import { UsersView } from "@/components/users/UsersView";
import { requirePageActor } from "@/lib/auth/actor-page";
import { fetchMembers, orThrow } from "@/lib/backend/services";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "nav" });
  return { title: t("users") };
}

export default async function UsersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const actor = await requirePageActor(locale, "users");
  // Ro'yxatni backend beradi: faqat joriy tashkilot a'zolari, faqat admin ko'ra oladi.
  const people = orThrow(await fetchMembers());
  const t = await getTranslations("users");

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <UsersView people={people} currentUserId={actor.id} />
    </>
  );
}
