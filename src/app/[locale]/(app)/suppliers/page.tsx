import { getTranslations, setRequestLocale } from "next-intl/server";
import { SuppliersView } from "@/components/biz/SuppliersView";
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
  return { title: t("suppliers") };
}

export default async function SuppliersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const actor = await requirePageActor(locale, "suppliers");
  const t = await getTranslations("biz.suppliers");
  const suppliers = listEntity(actor, "suppliers");
  const purchases = listEntity(actor, "purchases");
  if (!suppliers.ok) throw new Error(suppliers.error);
  if (!purchases.ok) throw new Error(purchases.error);

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <SuppliersView
        suppliers={suppliers.value}
        purchases={purchases.value}
        role={actor.role}
      />
    </>
  );
}
