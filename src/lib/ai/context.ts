import "server-only";
import {
  fetchAnalytics,
  fetchStats,
  fetchTasks,
  fetchTeam,
} from "@/lib/backend/services";
import { todayIso } from "@/lib/data/service";
import type { Actor } from "@/lib/data/types";

const MAX_TASKS = 40;

/** Foydalanuvchi kiritgan matn (sarlavha, ism) bitta qatorda va qisqa bo'lsin: promptni buzmasligi uchun. */
const clean = (value: string, max = 120) =>
  value
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

/**
 * Modelga beriladigan ma'lumotlar (backenddan). Faqat so'rayotgan foydalanuvchi joriy tashkilotda
 * o'zi ko'ra oladigan narsalar (backend rol va tashkilot bo'yicha filtrlaydi), shuning uchun AI
 * orqali boshqaning yoki boshqa tashkilotning yopiq ma'lumotiga yetib bo'lmaydi.
 * Hujjatlar hozircha backendga ulanmagan, shuning uchun kontekstga kiritilmaydi.
 */
export async function buildContext(actor: Actor): Promise<string> {
  const today = todayIso();
  const statsResult = await fetchStats();
  const stats = statsResult.ok ? statsResult.value : { myTasks: 0, late: 0, pending: 0 };
  const lines: string[] = [`Today: ${today}`];

  lines.push(
    `Summary: active tasks assigned to the user=${stats.myTasks}, overdue among visible tasks=${stats.late}, ` +
      `waiting for the user's approval=${stats.pending}.`,
  );

  const tasksResult = await fetchTasks();
  const tasks = tasksResult.ok ? tasksResult.value : [];
  lines.push(
    `Visible tasks (${tasks.length}${tasks.length > MAX_TASKS ? `, first ${MAX_TASKS}` : ""}):`,
  );
  for (const task of tasks.slice(0, MAX_TASKS)) {
    const overdue = task.status !== "done" && task.due < today ? " OVERDUE" : "";
    lines.push(
      `- "${clean(task.title)}" | status=${task.status} | priority=${task.priority} | ` +
        `due=${task.due}${overdue} | assignee=${clean(task.assigneeName, 60)}`,
    );
  }

  if (actor.role === "manager") {
    const teamResult = await fetchTeam();
    const team = teamResult.ok ? teamResult.value : [];
    lines.push(
      `Team members (${team.length}): ${team.map((p) => clean(p.name, 60)).join(", ") || "none"}`,
    );
  }

  if (actor.role !== "employee") {
    const report = await fetchAnalytics();
    if (report.ok) {
      const { totals, byDept } = report.value;
      lines.push(
        `Company analytics: tasks=${totals.tasks}, done=${totals.done}, active=${totals.open}, ` +
          `overdue=${totals.late}, completion=${totals.rate}%`,
      );
      lines.push(
        `By department: ${byDept.map((d) => `${clean(d.dept, 40)} (active ${d.open}, done ${d.done})`).join("; ")}`,
      );
    }
  }

  return lines.join("\n");
}
