import { getTranslations, setRequestLocale } from "next-intl/server";
import { CustomersView } from "@/components/biz/CustomersView";
import { PageHeader } from "@/components/layout/PageHeader";
import { requirePageActor } from "@/lib/auth/actor-page";
import { listEntity } from "@/lib/biz/service";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "nav" });
  return { title: t("customers") };
}

export default async function CustomersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const actor = await requirePageActor(locale, "customers");
  const t = await getTranslations("biz.customers");
  const customers = listEntity(actor, "customers");
  if (!customers.ok) throw new Error(customers.error);

  return (
    <>
      <PageHeader title={t("title")} subtitle={t(`subtitle.${actor.role}`)} />
      <CustomersView customers={customers.value} role={actor.role} />
    </>
  );
}
