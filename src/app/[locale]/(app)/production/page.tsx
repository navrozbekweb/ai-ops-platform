import { getTranslations, setRequestLocale } from "next-intl/server";
import { ProductionView } from "@/components/biz/ProductionView";
import { BarList, Panel, Stat, StatGrid } from "@/components/biz/stat-parts";
import { PageHeader } from "@/components/layout/PageHeader";
import { requirePageActor } from "@/lib/auth/actor-page";
import { formatNumber } from "@/lib/biz/money";
import { listEntity } from "@/lib/biz/service";
import { productionStats } from "@/lib/biz/stats";
import { ORDER_STATUSES, PRODUCTION_STATUSES } from "@/lib/biz/types";
import { todayIso } from "@/lib/data/service";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "nav" });
  return { title: t("production") };
}

export default async function ProductionPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const actor = await requirePageActor(locale, "production");
  const t = await getTranslations("biz.production");
  const tOrder = await getTranslations("biz.orders.status");
  const workshops = listEntity(actor, "workshops");
  const production = listEntity(actor, "production");
  const orders = listEntity(actor, "orders");
  if (!workshops.ok) throw new Error(workshops.error);
  if (!production.ok) throw new Error(production.error);
  if (!orders.ok) throw new Error(orders.error);

  const today = todayIso();
  const stats = productionStats(workshops.value, production.value, today);
  const orderCounts = Object.fromEntries(
    ORDER_STATUSES.map((s) => [s, orders.value.filter((o) => o.status === s).length]),
  ) as Record<(typeof ORDER_STATUSES)[number], number>;

  return (
    <>
      <PageHeader title={t("title")} subtitle={t(`subtitle.${actor.role}`)} />
      <StatGrid>
        <Stat
          label={t("stats.completion")}
          value={stats.completion === null ? "-" : `${stats.completion}%`}
          hint={t("stats.completionHint", {
            produced: formatNumber(stats.producedQty),
            planned: formatNumber(stats.plannedQty),
          })}
        />
        <Stat
          label={t("stats.defects")}
          value={stats.defectRate === null ? "-" : `${stats.defectRate}%`}
          hint={t("stats.defectsHint", { count: formatNumber(stats.defectQty) })}
        />
        <Stat
          label={t("stats.active")}
          value={String(stats.activeCount)}
          hint={t("stats.activeHint", { done: stats.byStatus.done })}
        />
        <Stat
          label={t("stats.late")}
          value={String(stats.lateCount)}
          hint={t("stats.lateHint")}
        />
      </StatGrid>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel id="production-status" title={t("statusPanel.title")}>
          <BarList
            empty={t("statusPanel.empty")}
            rows={PRODUCTION_STATUSES.map((s) => ({
              label: t(`status.${s}`),
              value: stats.byStatus[s],
              text: String(stats.byStatus[s]),
            }))}
          />
        </Panel>
        <Panel id="sales-orders-status" title={t("salesOrders.title")}>
          <p className="text-muted text-sm">{t("salesOrders.hint")}</p>
          <BarList
            empty={t("statusPanel.empty")}
            rows={ORDER_STATUSES.map((s) => ({
              label: tOrder(s),
              value: orderCounts[s],
              text: String(orderCounts[s]),
            }))}
          />
        </Panel>
      </div>

      <ProductionView
        workshops={workshops.value}
        production={production.value}
        stats={stats}
        role={actor.role}
        today={today}
      />
    </>
  );
}
