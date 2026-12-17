import { expect, test, type Page } from "@playwright/test";
import { ACCOUNTS_BACKEND } from "./fixtures/accounts";
import { apiAs, loginAs } from "./helpers";

const unique = (prefix: string) => `${prefix} ${Date.now().toString(36)}`;
const column = (page: Page, stage: string) =>
  page.getByRole("region", { name: stage, exact: true });

test.describe("Lead pipeline", () => {
  test("doska, yaratish, bosqichni o'zgartirish, tahrirlash va o'chirish", async ({
    page,
  }) => {
    await loginAs(page, "admin");
    await page.goto("/uz/pipeline");
    await expect(
      page.getByRole("heading", { level: 1, name: "Lead pipeline" }),
    ).toBeVisible();
    // Seed: "Muzokara" ustunida Quvur ta'minoti bor
    await expect(
      column(page, "Muzokara").getByText("Quvur ta'minoti", { exact: true }),
    ).toBeVisible();
    await expect(
      column(page, "Yutildi").getByText("Mato partiyasi", { exact: true }),
    ).toBeVisible();
    await expect(
      column(page, "Yo'qotildi").getByText("Narx raqobatchidan baland"),
    ).toBeVisible();

    const title = unique("Test lead");
    await page.getByRole("button", { name: "Lead qo'shish" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Qo'shish" }).click();
    await expect(dialog.getByText("Sarlavhani kiriting")).toBeVisible();
    await dialog.getByLabel("Lead nomi").fill(title);
    await dialog.getByLabel("Mijoz").selectOption({ label: "Orient Savdo MChJ" });
    await dialog.getByLabel("Summa (so'm)").fill("12500000");
    await dialog.getByRole("button", { name: "Qo'shish" }).click();
    await expect(page.getByText("Lead qo'shildi")).toBeVisible();
    const card = column(page, "Yangi").getByRole("listitem").filter({ hasText: title });
    await expect(card).toBeVisible();
    await expect(card.getByText("12 500 000 so'm")).toBeVisible();

    // Bosqichni o'zgartirish
    await card.getByLabel(`Bosqichni o'zgartirish: ${title}`).selectOption("negotiation");
    await expect(page.getByText("Lead «Muzokara» bosqichiga o'tdi")).toBeVisible();
    const moved = column(page, "Muzokara")
      .getByRole("listitem")
      .filter({ hasText: title });
    await expect(moved).toBeVisible();
    await expect(column(page, "Yangi").getByText(title)).toHaveCount(0);

    // Yo'qotildi + sabab
    await moved.getByRole("button", { name: `Tahrirlash: ${title}` }).click();
    const edit = page.getByRole("dialog");
    await edit.getByLabel("Bosqich").selectOption("lost");
    await edit.getByLabel("Yo'qotish sababi").fill("Byudjet yetmadi");
    await edit.getByRole("button", { name: "Saqlash" }).click();
    await expect(page.getByText("Lead yangilandi")).toBeVisible();
    const lost = column(page, "Yo'qotildi")
      .getByRole("listitem")
      .filter({ hasText: title });
    await expect(lost.getByText("Byudjet yetmadi")).toBeVisible();

    // O'chirish
    await lost.getByRole("button", { name: `O'chirish: ${title}` }).click();
    await page.getByRole("dialog").getByRole("button", { name: "O'chirish" }).click();
    await expect(page.getByText("Lead o'chirildi")).toBeVisible();
    await expect(page.getByText(title)).toHaveCount(0);
  });

  test("xodim faqat o'z leadlarini ko'radi, o'chira olmaydi, boshqa tashkilot ko'rinmaydi", async ({
    page,
    playwright,
  }) => {
    await loginAs(page, "employee");
    await page.goto("/uz/pipeline");
    await expect(
      column(page, "Yangi").getByText("Uy jihozlari buyurtmasi", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Quvur ta'minoti", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^O'chirish:/ })).toHaveCount(0);
    await expect(page.getByLabel("Mas'ul")).toHaveCount(0);

    const employee = await apiAs(playwright, "employee");
    const admin = await apiAs(playwright, "admin");
    const all = (await (await admin.get("/api/biz/leads")).json()).items;
    const foreign = all.find(
      (l: { ownerEmail: string }) => l.ownerEmail !== "employee@aiops.uz",
    );
    expect(
      (
        await employee.patch(`/api/biz/leads/${foreign.id}`, { data: { stage: "won" } })
      ).status(),
    ).toBe(404);
    expect((await employee.delete(`/api/biz/leads/${foreign.id}`)).status()).toBe(404);
    // Xodim boshqaning mijoziga lead yarata olmaydi
    const customers = (await (await admin.get("/api/biz/customers")).json()).items;
    const others = customers.find(
      (c: { ownerEmail: string }) => c.ownerEmail !== "employee@aiops.uz",
    );
    const created = await employee.post("/api/biz/leads", {
      data: {
        title: "Begona mijoz",
        customerId: others.id,
        stage: "new",
        amount: 1000,
        expectedClose: "2027-01-01",
        lostReason: "",
      },
    });
    expect(created.status()).toBe(400);
    expect((await created.json()).error).toBe("invalidReference");
    // Noto'g'ri summa
    const bad = await employee.post("/api/biz/leads", {
      data: {
        title: "X lead",
        customerId: "c3",
        stage: "new",
        amount: -5,
        expectedClose: "2027-01-01",
        lostReason: "",
      },
    });
    expect(bad.status()).toBe(400);
  });
});

test.describe("Aloqa tarixi (mijoz kartochkasi)", () => {
  test("tarixni ko'rish, yozuv qo'shish va o'chirish", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/uz/customers");
    await page.getByRole("searchbox").fill("Orient");
    await page.getByRole("button", { name: "Orient Savdo MChJ", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Aloqa tarixi" })).toBeVisible();
    await expect(
      dialog.getByText("Narx bo'yicha bog'landik, 5% chegirma so'radi."),
    ).toBeVisible();
    await expect(dialog.getByText("Oylik buyurtma (noyabr)")).toBeVisible();

    const text = unique("Yangi muzokara");
    await dialog.getByRole("button", { name: "Yozuv qo'shish" }).click();
    await expect(dialog.getByText("Mazmunni yozing (kamida 3 belgi)")).toBeVisible();
    await dialog.getByLabel("Aloqa turi").selectOption("meeting");
    await dialog.getByLabel("Nima haqida gaplashildi").fill(text);
    await dialog.getByRole("button", { name: "Yozuv qo'shish" }).click();
    await expect(page.getByText("Aloqa yozuvi qo'shildi")).toBeVisible();
    // Eng yangisi tepada
    await expect(
      dialog.getByRole("listitem").filter({ hasText: text }).first(),
    ).toBeVisible();
    const first = dialog.locator("ol > li").first();
    await expect(first).toContainText(text);
    await expect(first).toContainText("Aziza Karimova");

    await first.getByRole("button", { name: /Aloqa yozuvini o'chirish/ }).click();
    await expect(dialog.getByText(text)).toHaveCount(0);
  });

  test("xodim tarix yozuvini o'chira olmaydi, lekin qo'sha oladi", async ({ page }) => {
    await loginAs(page, "employee");
    await page.goto("/uz/customers");
    await page.getByRole("button", { name: "Sardor Yusupov", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Saytdan so'rov qoldirgan")).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: /Aloqa yozuvini o'chirish/ }),
    ).toHaveCount(0);
    const text = unique("Qayta qo'ng'iroq");
    await dialog.getByLabel("Nima haqida gaplashildi").fill(text);
    await dialog.getByRole("button", { name: "Yozuv qo'shish" }).click();
    await expect(dialog.getByText(text)).toBeVisible();
  });
});

test.describe("Savdo statistikasi", () => {
  test("rahbar butun tashkilotni ko'radi, xodimga yopiq; tashkilotlar ajratilgan", async ({
    page,
    browser,
  }) => {
    await loginAs(page, "admin");
    await page.goto("/uz/sales");
    await expect(
      page.getByRole("heading", { level: 1, name: "Savdo statistikasi" }),
    ).toBeVisible();
    await expect(page.getByText("Yutilgan: 6, yo'qotilgan: 2")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Menejerlar natijalari" }),
    ).toBeVisible();
    await expect(page.getByRole("row", { name: /Jasur Toshmatov/ })).toBeVisible();
    await expect(page.getByText("Navoiy Tekstil")).toBeVisible();

    const emp = await browser.newContext({ baseURL: "http://localhost:3100" });
    const employee = await emp.newPage();
    await loginAs(employee, "employee");
    // Savdo statistikasi bo'limi xodim uchun yopiq: bosh sahifaga qaytariladi.
    await employee.goto("/uz/sales");
    await expect(employee).toHaveURL(/\/uz\/dashboard$/);
    // Xodim o'z ko'rsatkichlarini pipeline sahifasida ko'radi (faqat o'z leadlari).
    await employee.goto("/uz/pipeline");
    await expect(employee.getByText("1 ta bitim")).toBeVisible();
    await emp.close();

    const beta = await browser.newContext({ baseURL: "http://localhost:3100" });
    const betaPage = await beta.newPage();
    await betaPage.goto("/uz/login");
    await betaPage.getByLabel("Email").fill(ACCOUNTS_BACKEND.betaAdmin.email);
    await betaPage
      .getByLabel("Parol", { exact: true })
      .fill(ACCOUNTS_BACKEND.betaAdmin.password);
    await betaPage.getByRole("button", { name: "Kirish", exact: true }).click();
    await expect(betaPage).toHaveURL(/\/uz\/dashboard$/);
    await betaPage.goto("/uz/sales");
    await expect(betaPage.getByText("Yutilgan: 0, yo'qotilgan: 0")).toBeVisible();
    await expect(betaPage.getByText("Navoiy Tekstil")).toHaveCount(0);
    await beta.close();
  });
});
