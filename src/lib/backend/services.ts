import "server-only";
import type { Role } from "@/lib/auth/roles";
import type {
  TaskCreateInput,
  TaskStatus,
  UserCreateOutput,
  UserUpdateInput,
} from "@/lib/schemas/directory";
import type {
  Actor,
  AuditAction,
  AuditEntry,
  OrgRef,
  Person,
  Settings,
  TaskView,
} from "@/lib/data/types";
import { AUDIT_ACTIONS } from "@/lib/data/types";
import { backendAuthed } from "./authed";
import type { BackendResult } from "./client";
import { memberToPerson, orgRef, taskToView } from "./mappers";
import type {
  BackendAnalytics,
  BackendAudit,
  BackendBranch,
  BackendDepartment,
  BackendInvitation,
  BackendMember,
  BackendOrg,
  BackendOrgCurrent,
  BackendStats,
  BackendTask,
  BackendTeamMember,
  BackendUserShort,
  Page,
} from "./types";

/**
 * Backend (FastAPI) bilan ishlovchi servis qatlami: sahifalar va API marshrutlari shu funksiyalarni
 * chaqiradi. Biznes qoidalari va ruxsatlar backendda; bu yerda faqat so'rov yuborish va javobni
 * UI turlariga (satr id'lar, camelCase) aylantirish. Boshqa tashkilot ma'lumoti backend tomonidan
 * sessiyadagi tashkilot bo'yicha ajratiladi, shuning uchun bu yerda tashkilot id'si yuborilmaydi.
 */

const map = <T, U>(
  result: BackendResult<T>,
  convert: (value: T) => U,
): BackendResult<U> => (result.ok ? { ok: true, value: convert(result.value) } : result);

/** Sahifa uchun: xato bo'lsa `error.tsx` chegarasi ko'rsatiladi (backend ruxsat bermagan sahifa ochilmaydi). */
export function orThrow<T>(result: BackendResult<T>): T {
  if (!result.ok) throw new Error(`backend: ${result.error} (${result.status})`);
  return result.value;
}

/** Yo'l ichiga qo'yiladigan id faqat raqam bo'lishi kerak (yo'l almashtirish hujumidan himoya). */
export const isBackendId = (value: string): boolean => /^\d{1,12}$/.test(value);

const notFound = { ok: false, error: "notFound", status: 404 } as const;

// ---------------------------------------------------------------- sahifalab olish

/** Backend sahifalab beradi (max 100): hammasini yig'ish kerak bo'lganda sahifalarni aylanib chiqadi. */
const PAGE_SIZE = 100;
const MAX_PAGES = 20;

async function fetchAll<T>(
  path: string,
  query: Record<string, string | undefined> = {},
): Promise<BackendResult<T[]>> {
  const items: T[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const result = await backendAuthed<Page<T>>(path, {
      query: { ...query, page, size: PAGE_SIZE },
    });
    if (!result.ok) return result;
    items.push(...result.value.items);
    if (page >= result.value.pages) break;
  }
  return { ok: true, value: items };
}

// ---------------------------------------------------------------- vazifalar

/** Joriy tashkilotda joriy foydalanuvchi ko'ra oladigan vazifalar (ruxsatni backend belgilaydi). */
export async function fetchTasks(): Promise<BackendResult<TaskView[]>> {
  return map(await fetchAll<BackendTask>("/tasks/"), (items) => items.map(taskToView));
}

/** Vazifa tayinlash mumkin bo'lgan odamlar. */
/** `GET /organizations/`: foydalanuvchi a'zo bo'lgan tashkilotlar (faqat o'zinikilar). */
export async function fetchOrganizations(): Promise<BackendResult<OrgRef[]>> {
  const result = await backendAuthed<BackendOrg[]>("/organizations/");
  return map(result, (orgs) => orgs.map(orgRef));
}

/** `GET /branches/`: faol tashkilot filiallari. */
export async function fetchBranches(): Promise<BackendResult<BackendBranch[]>> {
  return backendAuthed<BackendBranch[]>("/branches/");
}

export async function fetchAssignees(): Promise<
  BackendResult<{ id: string; name: string }[]>
> {
  const result = await backendAuthed<BackendUserShort[]>("/tasks/assignees");
  return map(result, (users) => users.map((u) => ({ id: String(u.id), name: u.name })));
}

export async function createTask(
  input: TaskCreateInput,
): Promise<BackendResult<TaskView>> {
  if (!isBackendId(input.assigneeId))
    return { ok: false, error: "invalidAssignee", status: 400 };
  const result = await backendAuthed<BackendTask>("/tasks/", {
    method: "POST",
    json: {
      title: input.title.trim(),
      description: input.description.trim(),
      assignee_id: Number(input.assigneeId),
      priority: input.priority,
      due: input.due,
    },
  });
  return map(result, taskToView);
}

type TaskFields = Partial<TaskCreateInput>;

/** Maydonlarni tahrirlash (tekshiruvchi: admin/rahbar). */
export async function updateTaskFields(
  id: string,
  fields: TaskFields,
): Promise<BackendResult<TaskView>> {
  if (!isBackendId(id)) return notFound;
  const json: Record<string, unknown> = {};
  if (fields.title !== undefined) json.title = fields.title.trim();
  if (fields.description !== undefined) json.description = fields.description.trim();
  if (fields.priority !== undefined) json.priority = fields.priority;
  if (fields.due !== undefined) json.due = fields.due;
  if (fields.assigneeId !== undefined) {
    if (!isBackendId(fields.assigneeId))
      return { ok: false, error: "invalidAssignee", status: 400 };
    json.assignee_id = Number(fields.assigneeId);
  }
  return map(
    await backendAuthed<BackendTask>(`/tasks/${id}`, { method: "PATCH", json }),
    taskToView,
  );
}

/** Holat o'zgartirish. Ruxsat (kim qaysi holatga o'tkaza oladi) backendda tekshiriladi. */
export async function updateTaskStatus(
  id: string,
  status: TaskStatus,
  note?: string,
): Promise<BackendResult<TaskView>> {
  if (!isBackendId(id)) return notFound;
  const result = await backendAuthed<BackendTask>(`/tasks/${id}/status`, {
    method: "PATCH",
    json: { status, ...(note ? { note } : {}) },
  });
  return map(result, taskToView);
}

export async function deleteTask(id: string): Promise<BackendResult<unknown>> {
  if (!isBackendId(id)) return notFound;
  return backendAuthed(`/tasks/${id}`, { method: "DELETE" });
}

// ---------------------------------------------------------------- a'zolar (xodimlar)

/** Joriy tashkilot a'zolari (faqat admin). */
export async function fetchMembers(): Promise<BackendResult<Person[]>> {
  return map(await fetchAll<BackendMember>("/members/"), (items) =>
    items.map(memberToPerson),
  );
}

/** Bo'lim nomini id ga aylantiradi; tashkilotda yo'q bo'lsa yaratadi (admin). */
async function resolveDepartmentId(name: string): Promise<BackendResult<number>> {
  const wanted = name.trim();
  const list = await backendAuthed<BackendDepartment[]>("/departments/");
  if (!list.ok) return list;
  const found = list.value.find((d) => d.name.toLowerCase() === wanted.toLowerCase());
  if (found) return { ok: true, value: found.id };
  return map(
    await backendAuthed<BackendDepartment>("/departments/", {
      method: "POST",
      json: { name: wanted },
    }),
    (department) => department.id,
  );
}

const optionalId = (value: string | null | undefined) =>
  value && isBackendId(value) ? Number(value) : null;

/**
 * Yangi xodim qo'shish backendda TAKLIF orqali: foydalanuvchi emailga kelgan havola bilan o'zi
 * ism va parol belgilaydi, shundan keyingina a'zolar ro'yxatiga qo'shiladi.
 */
export async function inviteMember(
  input: UserCreateOutput,
  locale: string,
): Promise<BackendResult<{ id: string; email: string; role: Role }>> {
  const department = await resolveDepartmentId(input.dept);
  if (!department.ok) return department;
  const result = await backendAuthed<BackendInvitation>("/invitations/", {
    method: "POST",
    json: {
      email: input.email,
      role: input.role,
      department_id: department.value,
      manager_id: input.role === "employee" ? optionalId(input.managerId) : null,
      locale,
    },
  });
  return map(result, (invitation) => ({
    id: String(invitation.id),
    email: invitation.email,
    role: invitation.role,
  }));
}

/** A'zoni tahrirlash. Ism foydalanuvchining o'ziga tegishli (profil), shuning uchun yuborilmaydi. */
export async function updateMember(
  id: string,
  patch: UserUpdateInput,
): Promise<BackendResult<Person>> {
  if (!isBackendId(id)) return notFound;
  const json: Record<string, unknown> = {};
  if (patch.role !== undefined) json.role = patch.role;
  if (patch.active !== undefined) json.is_active = patch.active;
  if (patch.managerId !== undefined) json.manager_id = optionalId(patch.managerId);
  if (patch.dept !== undefined) {
    const department = await resolveDepartmentId(patch.dept);
    if (!department.ok) return department;
    json.department_id = department.value;
  }
  return map(
    await backendAuthed<BackendMember>(`/members/${id}`, { method: "PATCH", json }),
    memberToPerson,
  );
}

/** Foydalanuvchini tashkilotdan chiqaradi (hisobning o'zi o'chmaydi). */
export async function removeMember(id: string): Promise<BackendResult<unknown>> {
  if (!isBackendId(id)) return notFound;
  return backendAuthed(`/members/${id}`, { method: "DELETE" });
}

// ---------------------------------------------------------------- jamoa, panel, tahlil

export type TeamRow = Person & { open: number; review: number; done: number };

/** Rahbarning jamoasi (faqat rahbar). */
export async function fetchTeam(): Promise<BackendResult<TeamRow[]>> {
  const result = await backendAuthed<BackendTeamMember[]>("/team/");
  return map(result, (rows) =>
    rows.map((row) => ({
      ...memberToPerson(row),
      open: row.open,
      review: row.review,
      done: row.done,
    })),
  );
}

export type Stats = {
  users: number;
  teamTasks: number;
  pending: number;
  late: number;
  myTasks: number;
  done: number;
  doneWeek: number;
  sessions: number;
  teamRate: number;
  myRate: number;
};

export async function fetchStats(): Promise<BackendResult<Stats>> {
  const result = await backendAuthed<BackendStats>("/dashboard/stats");
  return map(result, (s) => ({
    users: s.users,
    teamTasks: s.team_tasks,
    pending: s.pending,
    late: s.late,
    myTasks: s.my_tasks,
    done: s.done,
    doneWeek: s.done_week,
    sessions: s.sessions,
    teamRate: s.team_rate,
    myRate: s.my_rate,
  }));
}

export type Analytics = {
  totals: BackendAnalytics["totals"];
  byStatus: BackendAnalytics["by_status"];
  byDept: BackendAnalytics["by_dept"];
  byPerson: { id: string; name: string; open: number; done: number; late: number }[];
};

export async function fetchAnalytics(): Promise<BackendResult<Analytics>> {
  const result = await backendAuthed<BackendAnalytics>("/dashboard/analytics");
  return map(result, (a) => ({
    totals: a.totals,
    byStatus: a.by_status,
    byDept: a.by_dept,
    byPerson: a.by_person.map((p) => ({ ...p, id: String(p.id) })),
  }));
}

export type ProfileStats = { open: number; done: number; late: number };

/** Profil sahifasidagi shaxsiy ko'rsatkichlar: o'ziga biriktirilgan vazifalar. */
export async function fetchProfileStats(actor: Actor): Promise<ProfileStats> {
  const result = await fetchTasks();
  const mine = result.ok ? result.value.filter((t) => t.assigneeId === actor.id) : [];
  const today = new Date().toISOString().slice(0, 10);
  return {
    open: mine.filter((t) => t.status !== "done").length,
    done: mine.filter((t) => t.status === "done").length,
    late: mine.filter((t) => t.status !== "done" && t.due < today).length,
  };
}

// ---------------------------------------------------------------- audit va sozlamalar

const AUDIT_SET: ReadonlySet<string> = new Set(AUDIT_ACTIONS);

/** Audit jurnali (faqat admin, faqat joriy tashkilot). */
export async function fetchAudit(): Promise<BackendResult<AuditEntry[]>> {
  const result = await fetchAll<BackendAudit>("/audit/");
  return map(result, (items) =>
    items.map((entry) => ({
      id: String(entry.id),
      at: entry.created_at,
      actorId: entry.actor_id != null ? String(entry.actor_id) : "",
      actorName: entry.actor_name,
      action: (AUDIT_SET.has(entry.action)
        ? entry.action
        : "settings_update") as AuditAction,
      target: entry.target,
    })),
  );
}

const toSettings = (org: BackendOrgCurrent): Settings => ({
  companyName: org.name,
  aiEnabled: org.ai_enabled ?? true,
  emailNotifications: org.email_notifications ?? true,
});

export async function fetchSettings(): Promise<BackendResult<Settings>> {
  return map(
    await backendAuthed<BackendOrgCurrent>("/organizations/current"),
    toSettings,
  );
}

export async function saveSettings(input: Settings): Promise<BackendResult<Settings>> {
  const result = await backendAuthed<BackendOrgCurrent>("/organizations/current", {
    method: "PUT",
    json: {
      name: input.companyName.trim(),
      ai_enabled: input.aiEnabled,
      email_notifications: input.emailNotifications,
    },
  });
  return map(result, toSettings);
}
