"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Badge, type Tone } from "@/components/ui/Badge";
import type { TeamRow } from "@/lib/backend/services";
import type { TaskView } from "@/lib/data/types";
import { formatDate } from "@/lib/client/api";
import { memberWork, type MemberWork, type WorkState } from "@/lib/team/work";
import { TaskFormModal, type AssigneeOption } from "@/components/tasks/TaskFormModal";
import { MemberActivity } from "./MemberActivity";

const WORK_TONE: Record<WorkState, Tone> = {
  inactive: "neutral",
  late: "danger",
  busy: "warning",
  active: "info",
  idle: "success",
};

/** Rahbarning jamoasi: faqat o'qish + vazifa tayinlash. Xodim qo'shish/o'chirish yo'q. */
export function TeamView({
  rows,
  tasks,
  assignees,
  today,
}: {
  rows: TeamRow[];
  tasks: TaskView[];
  assignees: AssigneeOption[];
  today: string;
}) {
  const t = useTranslations("team");
  const [assignTo, setAssignTo] = useState<string | null>(null);
  const [activityOf, setActivityOf] = useState<TeamRow | null>(null);

  const work = useMemo(() => {
    const map = new Map<string, MemberWork>();
    for (const row of rows) map.set(row.id, memberWork(row.id, row.active, tasks, today));
    return map;
  }, [rows, tasks, today]);
  const workOf = (id: string) => work.get(id)!;

  const columns: Column<TeamRow>[] = [
    {
      id: "name",
      header: t("columns.member"),
      sortValue: (p) => p.name,
      cell: (p) => (
        <div className="flex min-w-0 flex-col">
          <span className="font-medium">{p.name}</span>
          <span className="text-muted truncate text-xs">{p.email}</span>
        </div>
      ),
    },
    {
      id: "dept",
      header: t("columns.dept"),
      showFrom: "md",
      sortValue: (p) => p.dept,
      cell: (p) => p.dept,
    },
    {
      id: "state",
      header: t("columns.state"),
      sortValue: (p) => workOf(p.id).state,
      cell: (p) => (
        <Badge tone={WORK_TONE[workOf(p.id).state]}>
          {t(`work.${workOf(p.id).state}`)}
        </Badge>
      ),
    },
    {
      id: "open",
      header: t("columns.open"),
      sortValue: (p) => p.open,
      cell: (p) => p.open,
    },
    {
      id: "review",
      header: t("columns.review"),
      showFrom: "md",
      sortValue: (p) => p.review,
      cell: (p) => p.review,
    },
    {
      id: "overdue",
      header: t("columns.overdue"),
      sortValue: (p) => workOf(p.id).overdue,
      cell: (p) =>
        workOf(p.id).overdue > 0 ? (
          <span className="text-danger font-medium">{workOf(p.id).overdue}</span>
        ) : (
          0
        ),
    },
    {
      id: "nextDue",
      header: t("columns.nextDue"),
      showFrom: "lg",
      sortValue: (p) => workOf(p.id).nextDue ?? "9999-12-31",
      cell: (p) => {
        const due = workOf(p.id).nextDue;
        return due ? <span className="whitespace-nowrap">{formatDate(due)}</span> : "-";
      },
    },
    {
      id: "done",
      header: t("columns.done"),
      showFrom: "lg",
      sortValue: (p) => p.done,
      cell: (p) => p.done,
    },
    {
      id: "actions",
      header: t("columns.actions"),
      hiddenHeader: true,
      mobileInline: true,
      cell: (p) => (
        <div className="flex justify-end gap-2">
          <Button
            size="sm"
            variant="ghost"
            aria-label={t("activityAria", { name: p.name })}
            onClick={() => setActivityOf(p)}
          >
            {t("activity.open")}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label={t("assignAria", { name: p.name })}
            onClick={() => setAssignTo(p.id)}
          >
            {t("assign")}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <DataTable
        caption={t("caption")}
        rows={rows}
        columns={columns}
        getRowId={(p) => p.id}
        searchText={(p) => `${p.name} ${p.email} ${p.dept}`}
        initialSort={{ id: "name", dir: "asc" }}
        empty={{ title: t("empty.title"), text: t("empty.text") }}
      />
      <MemberActivity
        member={activityOf}
        tasks={tasks}
        today={today}
        onClose={() => setActivityOf(null)}
      />
      <TaskFormModal
        open={assignTo !== null}
        onClose={() => setAssignTo(null)}
        editing={null}
        assignees={assignees}
        defaultAssigneeId={assignTo ?? undefined}
        today={today}
      />
    </>
  );
}
