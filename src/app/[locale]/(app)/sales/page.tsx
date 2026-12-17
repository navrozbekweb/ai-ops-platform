import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { BarList, ColumnChart, Panel, Stat, StatGrid } from "@/components/biz/stat-parts";
import { PageHeader } from "@/components/layout/PageHeader";
import { requirePageActor } from "@/lib/auth/actor-page";
import { formatCompact, formatNumber } from "@/lib/biz/money";
import { listEntity } from "@/lib/biz/service";
import { salesStats } from "@/lib/biz/stats";
import { LEAD_STAGES, ORDER_STATUSES } from "@/lib/biz/types";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "nav" });
  return { title: t("sales") };
}

export default async function SalesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const actor = await requirePageActor(locale, "sales");
  const t = await getTranslations("biz.sales");
  const tc = await getTranslations("biz.common");
  const tStage = await getTranslations("biz.pipeline.stage");
  const tOrder = await getTranslations("biz.orders.status");
  const format = await getFormatter();

  const leads = listEntity(actor, "leads");
  const customers = listEntity(actor, "customers");
  const orders = listEntity(actor, "orders");
  if (!leads.ok || !customers.ok || !orders.ok) throw new Error("forbidden");
  const stats = salesStats(leads.value, orders.value, customers.value);

  const money = (n: number) => `${formatNumber(n)} ${tc("currency")}`;
  const compact = (n: number) => formatCompact(n, t("unit.million"), t("unit.billion"));

  return (
    <>
      <PageHeader title={t("title")} subtitle={t(`subtitle.${actor.role}`)} />
      <StatGrid>
        <Stat
          label={t("stats.won")}
          value={money(stats.wonAmount)}
          hint={t("stats.wonHint", { won: stats.wonCount, lost: stats.lostCount })}
        />
        <Stat
          label={t("stats.winRate")}
          value={stats.winRate === null ? "-" : `${stats.winRate}%`}
        />
        <Stat
          label={t("stats.open")}
          value={money(stats.openAmount)}
          hint={t("stats.openHint", { count: stats.openCount })}
        />
        <Stat label={t("stats.avgDeal")} value={money(stats.avgDeal)} />
      </StatGrid>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel id="sales-months" title={t("months.title")}>
          <ColumnChart
            label={t("months.title")}
            columns={stats.months.map((m) => ({
              key: m.key,
              label: format.dateTime(new Date(`${m.key}-01T00:00:00Z`), {
                month: "short",
                timeZone: "UTC",
              }),
              value: m.amount,
              text: m.amount ? compact(m.amount) : "0",
            }))}
          />
        </Panel>

        <Panel id="sales-funnel" title={t("funnel.title")}>
          <BarList
            empty={t("empty")}
            rows={LEAD_STAGES.map((stage) => {
              const row = stats.stages.find((s) => s.stage === stage)!;
              return {
                label: tStage(stage),
                value: row.count,
                text: t("funnel.count", { count: row.count }),
                sub: money(row.amount),
              };
            })}
          />
        </Panel>

        <Panel id="sales-top" title={t("top.title")}>
          <BarList
            empty={t("empty")}
            rows={stats.topCustomers.map((c) => ({
              label: c.name,
              value: c.amount,
              text: money(c.amount),
              sub: t("top.deals", { count: c.count }),
            }))}
          />
        </Panel>

        <Panel id="sales-orders" title={t("orders.title")}>
          <p className="text-sm">
            {t("orders.summary", {
              count: stats.orders.count,
              revenue: money(stats.orders.revenue),
            })}
          </p>
          <BarList
            empty={t("empty")}
            rows={ORDER_STATUSES.map((status) => ({
              label: tOrder(status),
              value: stats.orders.byStatus[status],
              text: String(stats.orders.byStatus[status]),
            }))}
          />
        </Panel>
      </div>

      {actor.role !== "employee" && stats.owners.length > 0 ? (
        <Panel id="sales-owners" title={t("owners.title")} className="mt-6">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">{t("owners.title")}</caption>
              <thead className="text-muted text-xs uppercase">
                <tr>
                  <th scope="col" className="py-2 pr-4 font-medium">
                    {t("owners.name")}
                  </th>
                  <th scope="col" className="py-2 pr-4 font-medium">
                    {t("owners.won")}
                  </th>
                  <th scope="col" className="py-2 pr-4 font-medium">
                    {t("owners.deals")}
                  </th>
                  <th scope="col" className="py-2 pr-4 font-medium">
                    {t("owners.open")}
                  </th>
                  <th scope="col" className="py-2 font-medium">
                    {t("owners.winRate")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {stats.owners.map((o) => (
                  <tr key={o.email} className="border-border border-t">
                    <th scope="row" className="py-2.5 pr-4 font-medium">
                      {o.name}
                    </th>
                    <td className="py-2.5 pr-4">{money(o.won)}</td>
                    <td className="py-2.5 pr-4">{o.wonCount}</td>
                    <td className="py-2.5 pr-4">{money(o.open)}</td>
                    <td className="py-2.5">
                      {o.winRate === null ? "-" : `${o.winRate}%`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : null}
    </>
  );
}
