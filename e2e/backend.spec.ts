import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { SignJWT } from "jose";
import { ACCOUNTS_BACKEND } from "./fixtures/accounts";
import {
  BACKEND_API_URL,
  backendCall,
  backendLogin,
  type BackendTokens,
} from "./fixtures/backend";
import { BASE_URL, loginAs } from "./helpers";

/**
 * 3-bosqich, 1-topshiriq qabul shartlari: web-platforma haqiqiy backendga ulangan.
 * Testlar backend (FastAPI) ishlab turishini talab qiladi; ma'lumotlar backend seed'idan.
 */
const SECRET = "e2e-test-secret-with-more-than-thirty-two-characters";

type Forge = { accessToken: string; accessExp: number };

/** Sessiya cookie'sini qo'lda yasaydi (access token holatini boshqarish uchun). */
async function forgeSession(
  context: BrowserContext,
  tokens: BackendTokens,
  { accessToken, accessExp }: Forge,
) {
  const account = ACCOUNTS_BACKEND.admin;
  const jwt = await new SignJWT({
    role: "admin",
    name: account.name,
    email: account.email,
    dept: "Boshqaruv",
    org: "1",
    at: accessToken,
    rt: tokens.refresh_token,
    ae: accessExp,
    typ: "session",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject("1")
    .setIssuer("ai-ops-platform")
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(new TextEncoder().encode(SECRET));
  await context.addCookies([
    { name: "aiops_session", value: jwt, url: BASE_URL, httpOnly: true, sameSite: "Lax" },
  ]);
}

const sessionCookie = async (context: BrowserContext) =>
  (await context.cookies(BASE_URL)).find((c) => c.name === "aiops_session");

async function openAccountMenu(page: Page) {
  await page.getByRole("button", { name: "Hisob menyusi" }).click();
  return page.getByRole("dialog", { name: "Hisob menyusi" });
}

test.describe("1-2-3. API manzili, login va backend hisobi", () => {
  test("noto'g'ri parol rad etiladi, to'g'ri parol bilan kiriladi, tokenlar JS'ga ko'rinmaydi", async ({
    page,
    context,
  }) => {
    await page.goto("/uz/login");
    await page.getByLabel("Email").fill(ACCOUNTS_BACKEND.admin.email);
    await page.getByLabel("Parol", { exact: true }).fill("Noto'g'ri#2026");
    await page.getByRole("button", { name: "Kirish", exact: true }).click();
    await expect(page.getByText("Email yoki parol noto'g'ri")).toBeVisible();
    await expect(page).toHaveURL(/\/uz\/login/);

    await page.getByLabel("Parol", { exact: true }).fill(ACCOUNTS_BACKEND.admin.password);
    await page.getByRole("button", { name: "Kirish", exact: true }).click();
    await expect(page).toHaveURL(/\/uz\/dashboard/);

    const cookie = await sessionCookie(context);
    expect(cookie?.httpOnly).toBe(true);
    expect(await page.evaluate(() => document.cookie)).not.toContain("aiops_session");
    // Backend tokenlari sahifa HTML'iga ham chiqmaydi.
    const html = await page.content();
    expect(html).not.toMatch(/eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}/);
  });
});

test.describe("4. profil backenddan", () => {
  test("ism, email va rol backenddan keladi (backenddagi o'zgarish sahifada ko'rinadi)", async ({
    page,
  }) => {
    const admin = ACCOUNTS_BACKEND.admin;
    const tokens = await backendLogin(admin.email, admin.password);
    const renamed = `${admin.name} (sinov)`;
    try {
      await backendCall(tokens.access_token, "/profile/", {
        method: "PATCH",
        json: { name: renamed },
      });
      await loginAs(page, "admin");
      await page.goto("/uz/profile");
      const hero = page.getByRole("region", { name: "Profil xulosasi" });
      await expect(hero).toContainText(renamed);
      await expect(hero).toContainText(admin.email);
      await expect(hero.getByText("Admin", { exact: true })).toBeVisible();
      // Tashkilot (GET /organizations/ ro'yxati) va filial (GET /branches/) backenddan.
      await expect(hero.getByText("AI Ops", { exact: true })).toBeVisible();
      await expect(hero.getByText("Bosh ofis", { exact: true })).toBeVisible();
    } finally {
      await backendCall(tokens.access_token, "/profile/", {
        method: "PATCH",
        json: { name: admin.name },
      });
    }
  });

  test("profildagi ismni o'zgartirish backendga yoziladi", async ({ page }) => {
    const employee = ACCOUNTS_BACKEND.employee;
    const tokens = await backendLogin(employee.email, employee.password);
    const next = `${employee.name} Y`;
    try {
      await loginAs(page, "employee");
      await page.goto("/uz/profile");
      // Forma gidratsiyadan oldin to'ldirilsa, qiymat eski defaultValue bilan qo'shilib ketadi.
      await page.waitForLoadState("networkidle");
      await page.getByLabel(/^To'liq ism/).fill(next);
      await page.getByRole("button", { name: "Saqlash" }).first().click();
      await expect
        .poll(async () => {
          const me = await backendCall<{ user: { name: string } }>(
            tokens.access_token,
            "/auth/me",
          );
          return me.body.user.name;
        })
        .toBe(next);
    } finally {
      await backendCall(tokens.access_token, "/profile/", {
        method: "PATCH",
        json: { name: employee.name },
      });
    }
  });
});

test.describe("5. sessiya: sahifa yangilanishi va refresh token", () => {
  test("sahifa yangilanganda sessiya saqlanadi", async ({ page }) => {
    await loginAs(page, "manager");
    await page.reload();
    await expect(page).toHaveURL(/\/uz\/dashboard/);
    await page.goto("/uz/tasks");
    await page.reload();
    await expect(
      page.getByRole("heading", { level: 1, name: "Vazifalar" }),
    ).toBeVisible();
  });

  test("access token muddati tugaganda sahifa oldidan refresh token bilan yangilanadi", async ({
    browser,
  }) => {
    const context = await browser.newContext({ baseURL: BASE_URL });
    const page = await context.newPage();
    try {
      const tokens = await backendLogin(
        ACCOUNTS_BACKEND.admin.email,
        ACCOUNTS_BACKEND.admin.password,
      );
      const now = Math.floor(Date.now() / 1000);
      // Access token muddati o'tgan (accessExp o'tmishda), refresh token esa yaroqli.
      await forgeSession(context, tokens, {
        accessToken: "expired.token.value",
        accessExp: now - 60,
      });
      const before = (await sessionCookie(context))?.value;

      await page.goto("/uz/profile");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page).toHaveURL(/\/uz\/profile/);
      const after = (await sessionCookie(context))?.value;
      expect(after).toBeTruthy();
      expect(after).not.toBe(before); // yangi tokenlar bilan cookie almashtirildi

      // Yangilangan sessiya sahifalarni ochishda davom etadi.
      await page.goto("/uz/tasks");
      await expect(
        page.getByRole("heading", { level: 1, name: "Vazifalar" }),
      ).toBeVisible();

      // Refresh token bir martalik: eskisi endi yaroqsiz, ya'ni haqiqatan backend aylantirgan
      // (eski tokenni qayta ishlatish backend sessiyasini yopadi, shuning uchun eng oxirida tekshiriladi).
      const reuse = await fetch(`${BACKEND_API_URL}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: tokens.refresh_token }),
      });
      expect(reuse.status).toBe(401);
    } finally {
      await context.close();
    }
  });

  test("API so'rovida 401 kelsa, token yangilanib so'rov qayta yuboriladi", async ({
    browser,
  }) => {
    const context = await browser.newContext({ baseURL: BASE_URL });
    try {
      const tokens = await backendLogin(
        ACCOUNTS_BACKEND.admin.email,
        ACCOUNTS_BACKEND.admin.password,
      );
      const now = Math.floor(Date.now() / 1000);
      // Muddati hali tugamagan ko'rinadi, lekin backend tokenni rad etadi.
      await forgeSession(context, tokens, {
        accessToken: "rejected.by.backend",
        accessExp: now + 600,
      });
      const response = await context.request.get("/api/tasks");
      expect(response.status()).toBe(200);
      const { tasks } = await response.json();
      expect(tasks.length).toBeGreaterThan(0);
    } finally {
      await context.close();
    }
  });

  test("yaroqsiz refresh token: login sahifasiga yo'naltiriladi va cookie tozalanadi", async ({
    browser,
  }) => {
    const context = await browser.newContext({ baseURL: BASE_URL });
    const page = await context.newPage();
    try {
      const tokens = await backendLogin(
        ACCOUNTS_BACKEND.admin.email,
        ACCOUNTS_BACKEND.admin.password,
      );
      const now = Math.floor(Date.now() / 1000);
      await forgeSession(
        context,
        { ...tokens, refresh_token: "invalid.refresh.token" },
        { accessToken: "expired.token.value", accessExp: now - 60 },
      );
      await page.goto("/uz/profile");
      await expect(page).toHaveURL(/\/uz\/login/);
      await expect(page.getByText("Sessiya tugagan")).toBeVisible();
      expect(await sessionCookie(context)).toBeUndefined();
    } finally {
      await context.close();
    }
  });
});

test.describe("6. logout backendga ulangan", () => {
  test("chiqish backend sessiyasini yopadi: eski tokenlar yaroqsiz", async ({
    page,
    context,
  }) => {
    await loginAs(page, "manager");
    // Brauzer ko'rmaydigan cookie ichidagi backend tokenlarini sinov uchun ajratib olamiz.
    const cookie = await sessionCookie(context);
    const payload = JSON.parse(
      Buffer.from(cookie!.value.split(".")[1], "base64url").toString(),
    ) as { at: string; rt: string };
    expect((await backendCall(payload.at, "/auth/me")).status).toBe(200);

    await page
      .getByRole("complementary")
      .getByRole("button", { name: "Chiqish" })
      .click();
    await expect(page).toHaveURL(/\/uz\/login/);

    expect((await backendCall(payload.at, "/auth/me")).status).toBe(401);
    const refresh = await fetch(`${BACKEND_API_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: payload.rt }),
    });
    expect(refresh.status).toBe(401);
    await page.goto("/uz/dashboard");
    await expect(page).toHaveURL(/\/uz\/login/);
  });
});

test.describe("7-8. tashkilotlar ro'yxati va almashtirish", () => {
  test("ro'yxat backenddan; almashtirilganda tegishli ma'lumot chiqadi, boshqa tashkilotniki ko'rinmaydi", async ({
    page,
  }) => {
    await loginAs(page, "admin");

    // AI Ops: o'z vazifalari bor, Beta Savdo vazifasi yo'q.
    await page.goto("/uz/tasks");
    await expect(
      page.getByRole("row").filter({ hasText: "Yangi narxlar ro'yxati" }),
    ).toBeVisible();
    await expect(
      page.getByRole("row").filter({ hasText: "Ombor qoldig'ini sanash" }),
    ).toHaveCount(0);

    let menu = await openAccountMenu(page);
    const list = menu.getByRole("list", { name: "Tashkilot" });
    await expect(list.getByRole("listitem")).toHaveCount(2);
    await expect(list.getByRole("button", { name: /AI Ops/ })).toHaveAttribute(
      "aria-current",
      "true",
    );
    await list.getByRole("button", { name: /Beta Savdo/ }).click();
    await expect(page).toHaveURL(/\/uz\/dashboard/);

    // Beta Savdo: Aziza u yerda rahbar va jamoasi bo'sh; AI Ops vazifalari ko'rinmaydi.
    await page.goto("/uz/tasks");
    await expect(
      page.getByRole("heading", { level: 1, name: "Vazifalar" }),
    ).toBeVisible();
    await expect(
      page.getByRole("row").filter({ hasText: "Yangi narxlar ro'yxati" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("row").filter({ hasText: "Mijozlar bazasini yangilash" }),
    ).toHaveCount(0);

    // Sahifa yangilanganda tanlangan tashkilot saqlanadi.
    await page.reload();
    await expect(
      page.getByRole("row").filter({ hasText: "Yangi narxlar ro'yxati" }),
    ).toHaveCount(0);
    menu = await openAccountMenu(page);
    await expect(
      menu
        .getByRole("list", { name: "Tashkilot" })
        .getByRole("button", { name: /Beta Savdo/ }),
    ).toHaveAttribute("aria-current", "true");

    // Rol tashkilotga qarab o'zgaradi: Beta'da Aziza rahbar, shuning uchun foydalanuvchilar bo'limi yopiq.
    await page.keyboard.press("Escape");
    await page.goto("/uz/users");
    await expect(page).toHaveURL(/\/uz\/dashboard$/);
    await page.goto("/uz/team");
    await expect(page).toHaveURL(/\/uz\/team$/);
    await expect(page.getByRole("row").filter({ hasText: "Barno Yusupova" })).toHaveCount(
      0,
    ); // Aziza jamoasida emas

    // Qaytib o'tish: AI Ops ma'lumotlari qaytadi.
    menu = await openAccountMenu(page);
    await menu
      .getByRole("list", { name: "Tashkilot" })
      .getByRole("button", { name: /AI Ops/ })
      .click();
    await expect(page).toHaveURL(/\/uz\/dashboard$/); // almashtirish tugadi
    await page.goto("/uz/users");
    await expect(
      page.getByRole("row").filter({ hasText: "Bekzod Aliyev" }),
    ).toBeVisible();
    await expect(page.getByRole("row").filter({ hasText: "Barno Yusupova" })).toHaveCount(
      0,
    );
  });

  test("faqat a'zo bo'lgan tashkilotga o'tish mumkin", async ({ playwright }) => {
    const api = await playwright.request.newContext({
      baseURL: BASE_URL,
      extraHTTPHeaders: { Origin: BASE_URL },
    });
    // Bir tashkilotli foydalanuvchi (xodim) ikkinchisiga o'ta olmaydi.
    expect(
      (
        await api.post("/api/auth/login", {
          data: { ...ACCOUNTS_BACKEND.employee, locale: "uz" },
        })
      ).status(),
    ).toBe(200);
    const foreign = await api.post("/api/auth/switch-organization", {
      data: { organizationId: "2" },
    });
    expect(foreign.status()).toBe(404);
    expect((await foreign.json()).error).toBe("notFound");
    expect(
      (
        await api.post("/api/auth/switch-organization", {
          data: { organizationId: "abc" },
        })
      ).status(),
    ).toBe(400);
    // Sessiya buzilmaydi: o'z tashkilot ma'lumoti hamon keladi.
    const { tasks } = await (await api.get("/api/tasks")).json();
    expect(
      tasks.some((t: { title: string }) => t.title === "Ombor qoldig'ini sanash"),
    ).toBe(false);
    expect(tasks.length).toBeGreaterThan(0);
  });
});

test.describe("9. xodimlar va vazifalar backenddan, mock'siz", () => {
  test("jadvallardagi ma'lumot backend bilan bir xil", async ({ page }) => {
    const admin = ACCOUNTS_BACKEND.admin;
    const tokens = await backendLogin(admin.email, admin.password);
    const members = await backendCall<{ items: { name: string }[] }>(
      tokens.access_token,
      "/members/?size=100",
    );
    const tasks = await backendCall<{ items: { title: string }[] }>(
      tokens.access_token,
      "/tasks/?size=100",
    );

    await loginAs(page, "admin");
    await page.goto("/uz/users");
    for (const member of members.body.items) {
      await expect(
        page.getByRole("row").filter({ hasText: member.name }).first(),
      ).toBeVisible();
    }
    await page.goto("/uz/tasks");
    for (const task of tasks.body.items) {
      await expect(page.getByRole("row").filter({ hasText: task.title })).toBeVisible();
    }
    // Mock ma'lumotlardan hech biri chiqmaydi.
    await expect(page.getByText("Narxlar ro'yxatini yangilash")).toHaveCount(0);
  });
});
