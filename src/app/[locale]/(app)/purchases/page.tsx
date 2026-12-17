import { getTranslations, setRequestLocale } from "next-intl/server";
import { PurchasesView } from "@/components/biz/PurchasesView";
import { Stat, StatGrid } from "@/components/biz/stat-parts";
import { PageHeader } from "@/components/layout/PageHeader";
import { requirePageActor } from "@/lib/auth/actor-page";
import { formatNumber } from "@/lib/biz/money";
import { listEntity } from "@/lib/biz/service";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "nav" });
  return { title: t("purchases") };
}

export default async function PurchasesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const actor = await requirePageActor(locale, "purchases");
  const t = await getTranslations("biz.purchases");
  const tc = await getTranslations("biz.common");
  const purchases = listEntity(actor, "purchases");
  const suppliers = listEntity(actor, "suppliers");
  if (!purchases.ok) throw new Error(purchases.error);
  if (!suppliers.ok) throw new Error(suppliers.error);

  const money = (n: number) => `${formatNumber(n)} ${tc("currency")}`;
  const sum = (status: string[]) =>
    purchases.value
      .filter((p) => status.includes(p.status))
      .reduce((total, p) => total + p.estimatedCost, 0);
  const count = (status: string[]) =>
    purchases.value.filter((p) => status.includes(p.status)).length;

  return (
    <>
      <PageHeader title={t("title")} subtitle={t(`subtitle.${actor.role}`)} />
      <StatGrid>
        <Stat
          label={t("stats.pending")}
          value={String(count(["pending"]))}
          hint={money(sum(["pending"]))}
        />
        <Stat
          label={t("stats.inProgress")}
          value={String(count(["approved", "ordered"]))}
          hint={money(sum(["approved", "ordered"]))}
        />
        <Stat
          label={t("stats.received")}
          value={String(count(["received"]))}
          hint={money(sum(["received"]))}
        />
        <Stat label={t("stats.rejected")} value={String(count(["rejected"]))} />
      </StatGrid>
      <PurchasesView
        purchases={purchases.value}
        suppliers={suppliers.value}
        role={actor.role}
      />
    </>
  );
}
