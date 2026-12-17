import { getTranslations, setRequestLocale } from "next-intl/server";
import { Stat, StatGrid } from "@/components/biz/stat-parts";
import { PageHeader } from "@/components/layout/PageHeader";
import { TeamView } from "@/components/team/TeamView";
import { requirePageActor } from "@/lib/auth/actor-page";
import { fetchTasks, fetchTeam, orThrow } from "@/lib/backend/services";
import { todayIso } from "@/lib/data/service";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "nav" });
  return { title: t("team") };
}

export default async function TeamPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageActor(locale, "team");
  const t = await getTranslations("team");
  const [teamResult, taskResult] = await Promise.all([fetchTeam(), fetchTasks()]);
  const rows = orThrow(teamResult);
  const memberIds = new Set(rows.map((r) => r.id));
  const tasks = orThrow(taskResult).filter((task) => memberIds.has(task.assigneeId));
  const today = todayIso();
  const pending = tasks.filter((task) => task.status !== "done");

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <StatGrid>
        <Stat
          label={t("stats.members")}
          value={String(rows.filter((r) => r.active).length)}
        />
        <Stat
          label={t("stats.open")}
          value={String(pending.length)}
          hint={t("stats.openHint", {
            review: pending.filter((task) => task.status === "review").length,
          })}
        />
        <Stat
          label={t("stats.overdue")}
          value={String(pending.filter((task) => task.due < today).length)}
          hint={t("stats.overdueHint")}
        />
        <Stat
          label={t("stats.done")}
          value={String(tasks.filter((task) => task.status === "done").length)}
        />
      </StatGrid>
      <TeamView
        rows={rows}
        tasks={tasks}
        assignees={rows.filter((r) => r.active).map(({ id, name }) => ({ id, name }))}
        today={today}
      />
    </>
  );
}
