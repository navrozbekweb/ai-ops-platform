import type { TaskView } from "@/lib/data/types";

export type WorkState = "inactive" | "late" | "busy" | "active" | "idle";

/** Shu sondan ko'p ochiq vazifasi bor xodim "band" hisoblanadi. */
export const BUSY_OPEN = 5;

export type MemberWork = {
  /** Bajarilmagan (done emas) vazifalar. */
  openCount: number;
  overdue: number;
  /** Eng yaqin tugamagan vazifa muddati (YYYY-MM-DD) yoki null. */
  nextDue: string | null;
  state: WorkState;
};

/** Xodimning ish holati: faol emas, kechikish bor, band, ishlamoqda yoki bo'sh. */
export function memberWork(
  memberId: string,
  active: boolean,
  tasks: TaskView[],
  today: string,
): MemberWork {
  const pending = tasks.filter((t) => t.assigneeId === memberId && t.status !== "done");
  const overdue = pending.filter((t) => t.due < today).length;
  const due = pending.map((t) => t.due).sort();
  const state: WorkState = !active
    ? "inactive"
    : overdue > 0
      ? "late"
      : pending.length >= BUSY_OPEN
        ? "busy"
        : pending.length > 0
          ? "active"
          : "idle";
  return {
    openCount: pending.length,
    overdue,
    nextDue: due[0] ?? null,
    state,
  };
}

export type ActivityItem = { kind: "task"; id: string; at: string; task: TaskView };

/** Xodim faoliyati: unga tayinlangan vazifalarning oxirgi yangilanishlari, eng yangisi birinchi. */
export function memberActivity(memberId: string, tasks: TaskView[]): ActivityItem[] {
  return tasks
    .filter((t) => t.assigneeId === memberId)
    .map((task) => ({
      kind: "task" as const,
      id: `t${task.id}`,
      at: task.updatedAt,
      task,
    }))
    .sort((a, b) => b.at.localeCompare(a.at));
}
