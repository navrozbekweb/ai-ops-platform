import "server-only";
import { fetchStats, fetchTasks, fetchTeam } from "@/lib/backend/services";
import { todayIso } from "@/lib/data/service";
import { listDocs } from "@/lib/data/sections";
import type { Actor } from "@/lib/data/types";

/**
 * MOCK AI yordamchi: kalit so'zlar bo'yicha foydalanuvchining haqiqiy (xotiradagi) ma'lumotlaridan
 * javob tuzadi. Haqiqiy model ulanganda shu fayl LLM chaqiruviga almashtiriladi.
 * Matnlar bu yerda emas: faqat tarjima kaliti va parametrlar qaytadi.
 */
export type AiReply = { key: string; params: Record<string, string | number> };

const has = (text: string, words: string[]) => words.some((w) => text.includes(w));

export async function aiReply(actor: Actor, message: string): Promise<AiReply> {
  const text = message.toLowerCase();
  const statsResult = await fetchStats();
  const stats = statsResult.ok ? statsResult.value : { myTasks: 0, late: 0, pending: 0 };

  if (
    has(text, [
      "kechik",
      "muddati o'tgan",
      "muddati o‘tgan",
      "просроч",
      "overdue",
      "late",
    ])
  ) {
    const today = todayIso();
    const tasks = await fetchTasks();
    const late = (tasks.ok ? tasks.value : []).filter(
      (t) => t.status !== "done" && t.due < today,
    );
    if (late.length === 0) return { key: "noLate", params: {} };
    return {
      key: "late",
      params: {
        count: late.length,
        list: late
          .slice(0, 3)
          .map((t) => `«${t.title}»`)
          .join(", "),
      },
    };
  }
  if (has(text, ["tasdiq", "утверд", "approv"])) {
    return { key: "approvals", params: { count: stats.pending } };
  }
  if (has(text, ["vazifa", "задач", "task"])) {
    return { key: "tasks", params: { open: stats.myTasks, late: stats.late } };
  }
  if (has(text, ["hujjat", "документ", "document"])) {
    return { key: "docs", params: { count: listDocs(actor).length } };
  }
  if (has(text, ["jamoa", "команд", "team"]) && actor.role === "manager") {
    const team = await fetchTeam();
    return { key: "team", params: { count: team.ok ? team.value.length : 0 } };
  }
  if (has(text, ["yordam", "помощ", "help", "nima qila", "умеешь"])) {
    return { key: "help", params: {} };
  }
  if (has(text, ["salom", "assalom", "привет", "здравств", "hello", "hi "])) {
    return { key: "greeting", params: { name: actor.name.split(" ")[0] ?? "" } };
  }
  return { key: "fallback", params: {} };
}
