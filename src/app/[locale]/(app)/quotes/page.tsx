import { getTranslations, setRequestLocale } from "next-intl/server";
import { QuotesView } from "@/components/biz/QuotesView";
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
  return { title: t("quotes") };
}

export default async function QuotesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const actor = await requirePageActor(locale, "quotes");
  const t = await getTranslations("biz.quotes");
  const rows = listEntity(actor, "quotes");
  const customers = listEntity(actor, "customers");
  const products = listEntity(actor, "products");
  if (!rows.ok) throw new Error(rows.error);
  if (!customers.ok) throw new Error(customers.error);
  if (!products.ok) throw new Error(products.error);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <PageHeader title={t("title")} subtitle={t(`subtitle.${actor.role}`)} />
      <QuotesView
        quotes={rows.value}
        customers={customers.value}
        products={products.value}
        role={actor.role}
        today={today}
      />
    </>
  );
}
