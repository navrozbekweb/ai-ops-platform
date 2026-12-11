import type { Role } from "@/lib/auth/roles";

/** Backend (FastAPI) javob shakllari: `snake_case`, id'lar son. Frontend ularni `mappers.ts` da aylantiradi. */
export type TokenResponse = {
  access_token: string;
  refresh_token: string;
  token_type: string;
  /** Access token umri, soniyada (900). */
  expires_in: number;
};

export type BackendOrg = { id: number; name: string; slug: string; role: Role };

export type MeResponse = {
  user: { id: number; name: string; email: string };
  organization: BackendOrg | null;
  organizations: BackendOrg[];
  membership: {
    branch_id: number | null;
    department_id: number | null;
    dept: string | null;
    manager_id: number | null;
    manager_name: string | null;
  } | null;
};

export type BackendMember = {
  id: number;
  membership_id: number;
  name: string;
  email: string;
  role: Role;
  branch_id: number | null;
  department_id: number | null;
  dept: string | null;
  manager_id: number | null;
  is_active: boolean;
  created_at: string;
};

export type BackendTask = {
  id: number;
  title: string;
  description: string;
  assignee_id: number;
  assignee_name: string;
  creator_id: number;
  creator_name: string;
  status: "todo" | "in_progress" | "review" | "done";
  priority: "low" | "medium" | "high";
  due: string;
  note: string | null;
  created_at: string;
  updated_at: string;
  can: { manage: boolean; advance: ("todo" | "in_progress" | "review" | "done")[] };
};

export type Page<T> = {
  items: T[];
  total: number;
  page: number;
  size: number;
  pages: number;
};

export type BackendUserShort = { id: number; name: string; email: string };

export type BackendTeamMember = BackendMember & {
  open: number;
  review: number;
  done: number;
};

export type BackendStats = {
  users: number;
  team_tasks: number;
  pending: number;
  late: number;
  my_tasks: number;
  done: number;
  done_week: number;
  sessions: number;
  team_rate: number;
  my_rate: number;
};

export type BackendAnalytics = {
  totals: { tasks: number; done: number; open: number; late: number; rate: number };
  by_status: { status: "todo" | "in_progress" | "review" | "done"; count: number }[];
  by_dept: { dept: string; open: number; done: number }[];
  by_person: { id: number; name: string; open: number; done: number; late: number }[];
};

export type BackendAudit = {
  id: number;
  actor_id: number | null;
  actor_name: string;
  action: string;
  target: string;
  created_at: string;
};

export type BackendOrgCurrent = {
  id: number;
  name: string;
  slug: string;
  ai_enabled?: boolean;
  email_notifications?: boolean;
};

export type BackendDepartment = { id: number; name: string; branch_id: number | null };

export type BackendInvitation = {
  id: number;
  email: string;
  role: Role;
  expires_at: string;
};

/** `GET /branches/` elementi. */
export type BackendBranch = {
  id: number;
  name: string;
  address: string;
  is_active: boolean;
  created_at: string;
};
