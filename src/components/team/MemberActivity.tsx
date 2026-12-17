"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/tasks/shared";
import { formatDate, formatDateTime } from "@/lib/client/api";
import type { TeamRow } from "@/lib/backend/services";
import { memberActivity } from "@/lib/team/work";
import type { TaskView } from "@/lib/data/types";

/** Xodimning faoliyat tarixi: vazifalardagi o'zgarishlar va . */
export function MemberActivity({
  member,
  tasks,
  today,
  onClose,
}: {
  member: TeamRow | null;
  tasks: TaskView[];
  today: string;
  onClose: () => void;
}) {
  const t = useTranslations("team.activity");
  const items = member ? memberActivity(member.id, tasks) : [];

  return (
    <Modal
      open={member !== null}
      onClose={onClose}
      title={member ? t("title", { name: member.name }) : ""}
      description={t("description")}
      size="lg"
    >
      {items.length === 0 ? (
        <p className="text-muted pb-4 text-sm">{t("empty")}</p>
      ) : (
        <ol aria-label={t("listLabel")} className="flex flex-col gap-0 pb-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="border-border flex flex-col gap-1.5 border-l-2 py-2 pl-4"
            >
              <span className="text-muted text-xs">{formatDateTime(item.at)}</span>
              <span className="text-sm font-medium">{item.task.title}</span>
              <span className="flex flex-wrap items-center gap-2 text-xs">
                <StatusBadge status={item.task.status} />
                <span className="text-muted">
                  {t("due", { date: formatDate(item.task.due) })}
                </span>
                {item.task.status !== "done" && item.task.due < today ? (
                  <Badge tone="danger">{t("overdue")}</Badge>
                ) : null}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Modal>
  );
}
