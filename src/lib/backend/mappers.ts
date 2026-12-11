import type { Actor, OrgRef, Person, TaskView } from "@/lib/data/types";
import type { BackendMember, BackendOrg, BackendTask, MeResponse } from "./types";

/** Backend id'lari son, frontendda satr; `snake_case` → `camelCase`. */
export const orgRef = (org: BackendOrg): OrgRef => ({
  id: String(org.id),
  name: org.name,
  slug: org.slug,
  role: org.role,
});

/** `/auth/me` → Actor. Tashkilotsiz foydalanuvchi panelga kira olmaydi (null). */
export function meToActor(me: MeResponse): Actor | null {
  if (!me.organization) return null;
  const org = orgRef(me.organization);
  return {
    id: String(me.user.id),
    name: me.user.name,
    email: me.user.email,
    role: org.role,
    dept: me.membership?.dept ?? "",
    managerId:
      me.membership?.manager_id != null ? String(me.membership.manager_id) : null,
    managerName: me.membership?.manager_name ?? null,
    branchId: me.membership?.branch_id != null ? String(me.membership.branch_id) : null,
    active: true,
    organization: org,
    organizations: me.organizations.map(orgRef),
  };
}

export function memberToPerson(member: BackendMember): Person {
  return {
    id: String(member.id),
    name: member.name,
    email: member.email,
    role: member.role,
    dept: member.dept ?? "",
    managerId: member.manager_id != null ? String(member.manager_id) : null,
    active: member.is_active,
  };
}

export function taskToView(task: BackendTask): TaskView {
  return {
    id: String(task.id),
    title: task.title,
    description: task.description,
    assigneeId: String(task.assignee_id),
    assigneeName: task.assignee_name,
    creatorId: String(task.creator_id),
    creatorName: task.creator_name,
    status: task.status,
    priority: task.priority,
    due: task.due,
    note: task.note,
    updatedAt: task.updated_at,
    can: { manage: task.can.manage, advance: task.can.advance },
  };
}
