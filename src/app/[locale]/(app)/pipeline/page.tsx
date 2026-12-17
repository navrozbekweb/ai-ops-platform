import { getTranslations, setRequestLocale } from "next-intl/server";
import { PipelineView } from "@/components/biz/PipelineView";
import { Stat, StatGrid } from "@/components/biz/stat-parts";
import { PageHeader } from "@/components/layout/PageHeader";
import { requirePageActor } from "@/lib/auth/actor-page";
import { formatNumber } from "@/lib/biz/money";
import { listEntity } from "@/lib/biz/service";
import { salesStats } from "@/lib/biz/stats";
import { todayIso } from "@/lib/data/service";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "nav" });
  return { title: t("pipeline") };
}

export default async function PipelinePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const actor = await requirePageActor(locale, "pipeline");
  const t = await getTranslations("biz.pipeline");
  const tc = await getTranslations("biz.common");
  const leads = listEntity(actor, "leads");
  const customers = listEntity(actor, "customers");
  const orders = listEntity(actor, "orders");
  if (!leads.ok || !customers.ok || !orders.ok) throw new Error("forbidden");
  const stats = salesStats(leads.value, orders.value, customers.value);
  const money = (n: number) => `${formatNumber(n)} ${tc("currency")}`;

  return (
    <>
      <PageHeader title={t("title")} subtitle={t(`subtitle.${actor.role}`)} />
      <StatGrid>
        <Stat label={t("stats.open")} value={String(stats.openCount)} />
        <Stat label={t("stats.openAmount")} value={money(stats.openAmount)} />
        <Stat
          label={t("stats.won")}
          value={money(stats.wonAmount)}
          hint={t("stats.wonCount", { count: stats.wonCount })}
        />
        <Stat
          label={t("stats.winRate")}
          value={stats.winRate === null ? "-" : `${stats.winRate}%`}
        />
      </StatGrid>
      <PipelineView
        leads={leads.value}
        customers={customers.value}
        role={actor.role}
        today={todayIso()}
      />
    </>
  );
}
