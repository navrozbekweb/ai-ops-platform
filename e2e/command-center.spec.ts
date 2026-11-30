import { expect, test, type APIRequestContext } from "@playwright/test";
import { BASE_URL, apiAnonymous, apiAs, loginAs, newSession } from "./helpers";

/**
 * Hafta 8: AI Command Center (suhbat, oqim, fayl, AI vazifalar) va uning /api/v1 mock backendi.
 * Server holati testlar orasida umumiy: yaratilgan suhbatlar oxirida o'chiriladi.
 */
const PLACEHOLDER = "Savol yozing yoki topshiriq bering...";

async function readStream(api: APIRequestContext, data: Record<string, unknown>) {
  const response = await api.post("/api/v1/chat/stream", { data });
  return { response, text: await response.text() };
}

test.describe("AI Markaz: interfeys", () => {
  test("xabar yuboriladi, javob oqim bilan keladi va qayta yuklaganda saqlanadi", async ({
    page,
  }) => {
    await loginAs(page, "employee");
    const listed = page.waitForResponse(
      (r) => r.url().includes("/api/v1/chats") && r.ok(),
    );
    await page.goto("/uz/command-center");
    await listed;
    await page.waitForLoadState("networkidle");

    const box = page.getByRole("textbox", { name: PLACEHOLDER });
    await box.fill("Salom, bu e2e sinov xabari");
    await page.getByRole("button", { name: "Yuborish" }).click();
    await expect(page.getByText("AI Ops Agent").first()).toBeVisible();
    await expect(page.getByText("Salom, bu e2e sinov xabari").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Nusxalash" }).first()).toBeVisible();

    // Server suhbatni saqlagan: sahifa qayta yuklanganda ham ko'rinadi.
    await page.reload();
    await expect(page.getByText("Salom, bu e2e sinov xabari").first()).toBeVisible();
  });

  test("matnli fayl biriktiriladi va xabar bilan yuboriladi", async ({ page }) => {
    await loginAs(page, "manager");
    const listed = page.waitForResponse(
      (r) => r.url().includes("/api/v1/chats") && r.ok(),
    );
    await page.goto("/uz/command-center");
    await listed;
    await page.waitForLoadState("networkidle");

    await page.locator('input[type="file"]').setInputFiles({
      name: "eslatma.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Bu sinov fayli.\nIkkinchi qator."),
    });
    await expect(page.getByText("eslatma.txt").first()).toBeVisible();
    await page.getByRole("textbox", { name: PLACEHOLDER }).fill("Faylni ko'rib chiq");
    await expect(page.getByRole("button", { name: "Yuborish" })).toBeEnabled();
    await page.getByRole("button", { name: "Yuborish" }).click();
    await expect(page.getByText(/1 ta fayl biriktirildi: eslatma\.txt/)).toBeVisible();
  });

  test("xavfli HTML va javascript: havolalari DOM'ga tushmaydi", async ({ page }) => {
    await loginAs(page, "employee");
    const listed = page.waitForResponse(
      (r) => r.url().includes("/api/v1/chats") && r.ok(),
    );
    await page.goto("/uz/command-center");
    await listed;
    await page.waitForLoadState("networkidle");

    const payload =
      "Salom <script>window.__xss=1</script> <img src=x onerror=alert(1)> [Bosing](javascript:alert(1))";
    await page.getByRole("textbox", { name: PLACEHOLDER }).fill(payload);
    await page.getByRole("button", { name: "Yuborish" }).click();
    await expect(page.getByText("AI Ops Agent").first()).toBeVisible();

    expect(
      await page.evaluate(() => (window as unknown as { __xss?: number }).__xss),
    ).toBeUndefined();
    await expect(page.locator('main img[src="x"]')).toHaveCount(0);
    await expect(page.locator('main a[href^="javascript:"]')).toHaveCount(0);
  });

  test("AI vazifalar: xodim kira olmaydi, rahbar tasdiqlaydi", async ({ browser }) => {
    const employee = await newSession(browser, "employee");
    await employee.page.goto("/uz/ai-tasks");
    await expect(employee.page).toHaveURL(/\/uz\/dashboard$/);
    await expect(employee.page.getByRole("link", { name: "AI Markaz" })).toBeVisible();
    await expect(employee.page.getByRole("link", { name: "AI vazifalar" })).toHaveCount(
      0,
    );
    await employee.context.close();

    const manager = await newSession(browser, "manager");
    await manager.page.goto("/uz/ai-tasks");
    await expect(manager.page.getByRole("heading", { level: 1 })).toContainText(
      "AI vazifalar boshqaruvi",
    );
    await expect(manager.page.getByText("Haftalik vazifalar hisoboti")).toBeVisible();
    await manager.context.close();
  });
});

test.describe("/api/v1 mock backend", () => {
  test("sessiyasiz so'rovlar 401, tizim konfiguratsiyasi ochiq", async ({
    playwright,
  }) => {
    const anon = await apiAnonymous(playwright);
    const chats = await anon.get("/api/v1/chats");
    expect(chats.status()).toBe(401);
    expect((await chats.json()).error.code).toBe("UNAUTHENTICATED");

    const session = await (await anon.get("/api/v1/auth/session")).json();
    expect(session.authenticated).toBe(false);

    const config = await (await anon.get("/api/v1/system/config")).json();
    expect(config.maxFileSizeBytes).toBe(4 * 1024 * 1024);
    expect(config.allowedExtensions).toContain("pdf");
  });

  test("sessiya roldan kelib chiqadi", async ({ playwright }) => {
    const admin = await (
      await (await apiAs(playwright, "admin")).get("/api/v1/auth/session")
    ).json();
    expect(admin.permissions).toMatchObject({ canViewTasks: true, canDecideTasks: true });
    const employee = await (
      await (await apiAs(playwright, "employee")).get("/api/v1/auth/session")
    ).json();
    expect(employee.permissions).toMatchObject({
      canAccessCommandCenter: true,
      canViewTasks: false,
      canDecideTasks: false,
    });
  });

  test("suhbat: yaratish, nomini o'zgartirish, o'chirish; boshqa foydalanuvchi ko'rmaydi", async ({
    playwright,
  }) => {
    const employee = await apiAs(playwright, "employee");
    const created = await employee.post("/api/v1/chats", {
      data: { id: "chat_e2e_private", organizationId: "org_main", title: "Maxfiy" },
    });
    expect(created.status()).toBe(201);

    const renamed = await employee.patch("/api/v1/chats/chat_e2e_private", {
      data: { title: "Yangi nom" },
    });
    expect((await renamed.json()).chat.title).toBe("Yangi nom");

    const manager = await apiAs(playwright, "manager");
    const list = await (
      await manager.get("/api/v1/chats?organizationId=org_main")
    ).json();
    expect(list.chats.some((c: { id: string }) => c.id === "chat_e2e_private")).toBe(
      false,
    );
    expect((await manager.delete("/api/v1/chats/chat_e2e_private")).status()).toBe(404);
    expect(
      (
        await manager.patch("/api/v1/chats/chat_e2e_private", {
          data: { title: "Hujum" },
        })
      ).status(),
    ).toBe(404);

    expect((await employee.delete("/api/v1/chats/chat_e2e_private")).status()).toBe(200);
    // Noto'g'ri id va boshqa Origin.
    expect((await employee.delete("/api/v1/chats/a%20b")).status()).toBe(400);
    const cross = await employee.post("/api/v1/chats", {
      data: { title: "x" },
      headers: { Origin: "https://evil.example" },
    });
    expect(cross.status()).toBe(403);
  });

  test("SSE: meta, delta va done hodisalari; AI o'chirilsa 409", async ({
    playwright,
  }) => {
    const employee = await apiAs(playwright, "employee");
    const { response, text } = await readStream(employee, {
      chatId: "chat_e2e_stream",
      message: "Salom",
      history: [],
      attachments: [],
      locale: "uz",
    });
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("text/event-stream");
    expect(text).toContain("event: meta");
    expect(text).toContain("event: delta");
    expect(text.trim().endsWith("event: done\ndata: {}")).toBe(true);

    // Til so'ralgan tilda qaytadi.
    const en = await readStream(employee, {
      chatId: "chat_e2e_stream",
      message: "hello",
      history: [],
      attachments: [],
      locale: "en",
    });
    expect(en.text).toContain("Hello");

    // Noto'g'ri tana.
    const bad = await employee.post("/api/v1/chat/stream", {
      data: { chatId: "x y", message: "" },
    });
    expect(bad.status()).toBe(400);

    const admin = await apiAs(playwright, "admin");
    const current = await admin.patch("/api/settings", {
      data: { companyName: "AI Ops", aiEnabled: false, emailNotifications: true },
    });
    try {
      expect(current.status()).toBe(200);
      const off = await readStream(employee, {
        chatId: "chat_e2e_stream",
        message: "Salom",
        history: [],
        attachments: [],
        locale: "uz",
      });
      expect(off.response.status()).toBe(409);
    } finally {
      await admin.patch("/api/settings", {
        data: { companyName: "AI Ops", aiEnabled: true, emailNotifications: true },
      });
    }
    await employee.delete("/api/v1/chats/chat_e2e_stream");
  });

  test("fayl yuklash: tur, hajm va soxta fayl rad etiladi; faqat egasi ko'radi", async ({
    playwright,
  }) => {
    const employee = await apiAs(playwright, "employee");
    const upload = (name: string, buffer: Buffer, mimeType = "text/plain") =>
      employee.post("/api/v1/files/upload", {
        multipart: { organizationId: "org_main", file: { name, mimeType, buffer } },
      });

    expect(
      (await upload("zararli.html", Buffer.from("<script>1</script>"))).status(),
    ).toBe(415);
    expect(
      (await upload("soxta.pdf", Buffer.from("bu pdf emas"), "application/pdf")).status(),
    ).toBe(415);
    expect(
      (await upload("katta.txt", Buffer.alloc(4 * 1024 * 1024 + 10, 97))).status(),
    ).toBe(413);
    expect((await upload("nolinchi.txt", Buffer.alloc(0))).status()).toBe(400);

    const ok = await upload("hisobot.csv", Buffer.from("a,b\n1,2\n"), "text/csv");
    expect(ok.status()).toBe(201);
    const { attachment } = await ok.json();
    expect(attachment).toMatchObject({
      fileName: "hisobot.csv",
      extension: "csv",
      status: "ready",
      hasExtractedContent: true,
    });
    expect(attachment.sha256).toHaveLength(64);

    const preview = await (
      await employee.get(`/api/v1/files/${attachment.id}/preview`)
    ).json();
    expect(preview.extractedText).toBe("a,b\n1,2\n");

    const manager = await apiAs(playwright, "manager");
    expect((await manager.get(`/api/v1/files/${attachment.id}/preview`)).status()).toBe(
      404,
    );
  });

  test("AI vazifalar: faqat admin/rahbar ko'radi va hal qiladi; qayta qaror 409", async ({
    playwright,
  }) => {
    const employee = await apiAs(playwright, "employee");
    expect((await employee.get("/api/v1/tasks?organizationId=org_main")).status()).toBe(
      403,
    );
    expect(
      (
        await employee.post("/api/v1/tasks/aitask_2/decision", {
          data: { decision: "approve" },
        })
      ).status(),
    ).toBe(403);

    const manager = await apiAs(playwright, "manager");
    const { tasks } = await (
      await manager.get("/api/v1/tasks?organizationId=org_main")
    ).json();
    const waiting = tasks.find(
      (t: { status: string; requiresHumanApproval: boolean }) =>
        t.status === "Awaiting Approval" && t.requiresHumanApproval,
    );
    test.skip(
      !waiting,
      "Server holati avvalgi ishga tushirishda allaqachon hal qilingan",
    );

    // Noto'g'ri qaror shakli.
    expect(
      (
        await manager.post(`/api/v1/tasks/${waiting.id}/decision`, {
          data: { decision: "maybe" },
        })
      ).status(),
    ).toBe(400);
    expect(
      (
        await manager.post("/api/v1/tasks/nope/decision", {
          data: { decision: "approve" },
        })
      ).status(),
    ).toBe(404);

    const decided = await manager.post(`/api/v1/tasks/${waiting.id}/decision`, {
      data: { decision: "approve", note: "Mos" },
    });
    expect(decided.status()).toBe(200);
    expect((await decided.json()).task).toMatchObject({
      status: "Completed",
      approvalNote: "Mos",
      requiresHumanApproval: false,
    });
    expect(
      (
        await manager.post(`/api/v1/tasks/${waiting.id}/decision`, {
          data: { decision: "reject" },
        })
      ).status(),
    ).toBe(409);

    // Audit jurnaliga tushadi.
    const admin = await apiAs(playwright, "admin");
    const page = await admin.get(`${BASE_URL}/uz/audit`);
    expect(await page.text()).toContain(waiting.title);
  });
});
