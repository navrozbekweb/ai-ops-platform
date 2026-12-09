/**
 * Backend (FastAPI) bilan to'g'ridan-to'g'ri ishlovchi test yordamchilari. Testlar haqiqiy
 * backendga qarshi ishlaydi; backend seed qilingan bo'lishi kerak (`python -m app.utils.seed`).
 */
export const BACKEND_API_URL =
  process.env.BACKEND_API_URL ?? "http://127.0.0.1:8000/api/v1";

export type BackendTokens = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
};

export async function backendLogin(
  email: string,
  password: string,
): Promise<BackendTokens> {
  const response = await fetch(`${BACKEND_API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ username: email, password }),
  });
  if (!response.ok) throw new Error(`backend login ${email}: ${response.status}`);
  return response.json();
}

export async function backendCall<T = unknown>(
  token: string,
  path: string,
  init: { method?: string; json?: unknown } = {},
): Promise<{ status: number; body: T }> {
  const response = await fetch(`${BACKEND_API_URL}${path}`, {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.json !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: init.json !== undefined ? JSON.stringify(init.json) : undefined,
  });
  const body = (await response.json().catch(() => null)) as T;
  return { status: response.status, body };
}

/**
 * Admin nomidan tashkilotga yangi a'zo qo'shadi (taklif yuborib, qabul qiladi). Qaytarilgan
 * `cleanup` uni tashkilotdan chiqaradi.
 */
export async function createMember(
  adminToken: string,
  {
    email,
    name,
    password = "Test#2026pass",
    role = "employee",
    managerId = null,
  }: {
    email: string;
    name: string;
    password?: string;
    role?: "admin" | "manager" | "employee";
    managerId?: number | null;
  },
) {
  const invite = await backendCall<{ token?: string }>(adminToken, "/invitations/", {
    method: "POST",
    json: { email, role, manager_id: managerId, locale: "uz" },
  });
  if (!invite.body?.token) throw new Error(`taklif yaratilmadi: ${invite.status}`);
  const accepted = await fetch(`${BACKEND_API_URL}/invitations/accept`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: invite.body.token, password, name }),
  });
  if (!accepted.ok) throw new Error(`taklif qabul qilinmadi: ${accepted.status}`);
  const members = await backendCall<{ items: { id: number; email: string }[] }>(
    adminToken,
    "/members/?size=100",
  );
  const member = members.body.items.find((m) => m.email === email);
  if (!member) throw new Error("yangi a'zo ro'yxatda yo'q");
  return {
    id: member.id,
    email,
    password,
    cleanup: () => backendCall(adminToken, `/members/${member.id}`, { method: "DELETE" }),
  };
}

/** Kutilayotgan taklifni email bo'yicha topib, bekor qiladi (testdan keyin tozalash). */
export async function cancelInvitation(adminToken: string, email: string) {
  const list = await backendCall<{ id: number; email: string }[]>(
    adminToken,
    "/invitations/",
  );
  for (const item of list.body ?? []) {
    if (item.email === email) {
      await backendCall(adminToken, `/invitations/${item.id}`, { method: "DELETE" });
    }
  }
}

export async function pendingInvitationEmails(adminToken: string): Promise<string[]> {
  const list = await backendCall<{ email: string }[]>(adminToken, "/invitations/");
  return (list.body ?? []).map((i) => i.email);
}
