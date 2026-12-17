import { getTranslations, setRequestLocale } from "next-intl/server";
import { OrdersView } from "@/components/biz/OrdersView";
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
  return { title: t("orders") };
}

export default async function OrdersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const actor = await requirePageActor(locale, "orders");
  const t = await getTranslations("biz.orders");
  const rows = listEntity(actor, "orders");
  const customers = listEntity(actor, "customers");
  const products = listEntity(actor, "products");
  if (!rows.ok) throw new Error(rows.error);
  if (!customers.ok) throw new Error(customers.error);
  if (!products.ok) throw new Error(products.error);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <PageHeader title={t("title")} subtitle={t(`subtitle.${actor.role}`)} />
      <OrdersView
        orders={rows.value}
        customers={customers.value}
        products={products.value}
        role={actor.role}
        today={today}
      />
    </>
  );
}
