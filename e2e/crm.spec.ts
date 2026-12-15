import { expect, test, type Page } from "@playwright/test";
import { ACCOUNTS_BACKEND } from "./fixtures/accounts";
import { apiAs, loginAs } from "./helpers";

const rowFor = (page: Page, name: string) =>
  page
    .getByRole("row")
    .filter({ has: page.locator("td:first-child", { hasText: name }) });

const unique = (prefix: string) => `${prefix} ${Date.now().toString(36)}`;

async function openCustomers(page: Page) {
  await page.goto("/uz/customers");
  await expect(
    page.getByRole("heading", { level: 1, name: "Mijozlar (CRM)" }),
  ).toBeVisible();
}

test.describe("CRM: mijozlar", () => {
  test("ro'yxat, qidiruv va filtrlar", async ({ page }) => {
    await loginAs(page, "admin");
    await openCustomers(page);
    // Namuna ma'lumot bir sahifadan ko'p: hammasini ko'rish uchun sahifa o'lchamini kattalashtiramiz.
    await page.getByLabel("Sahifada", { exact: true }).selectOption("50");
    await expect(rowFor(page, "Orient Savdo MChJ")).toBeVisible();
    await expect(rowFor(page, "Navoiy Tekstil")).toBeVisible();

    // Qidiruv: nom bo'yicha
    await page.getByRole("searchbox").fill("orient");
    await expect(rowFor(page, "Orient Savdo MChJ")).toBeVisible();
    await expect(rowFor(page, "Navoiy Tekstil")).toHaveCount(0);
    await page.getByRole("searchbox").fill("");

    // Filtr: VIP
    await page.getByLabel("Holat", { exact: true }).selectOption("vip");
    await expect(rowFor(page, "Navoiy Tekstil")).toBeVisible();
    await expect(rowFor(page, "Samarqand Plastik")).toBeVisible();
    await expect(rowFor(page, "Orient Savdo MChJ")).toHaveCount(0);

    // Filtr: manba + turi birgalikda, mos kelmasa bo'sh holat
    await page.getByLabel("Turi", { exact: true }).selectOption("person");
    await expect(page.getByText("Filtrga mos mijoz topilmadi")).toBeVisible();
  });

  test("yaratish, tahrirlash va o'chirish", async ({ page }) => {
    await loginAs(page, "admin");
    await openCustomers(page);
    const name = unique("Test Mijoz");

    await page.getByRole("button", { name: "Mijoz qo'shish" }).first().click();
    const dialog = page.getByRole("dialog");
    // Bo'sh forma tekshiruvdan o'tmaydi
    await dialog.getByRole("button", { name: "Qo'shish" }).click();
    await expect(dialog.getByText("Ismni kiriting")).toBeVisible();

    await dialog.getByLabel("Nomi / ism").fill(name);
    await dialog.getByLabel("Telefon").fill("abc");
    await dialog.getByRole("button", { name: "Qo'shish" }).click();
    await expect(dialog.getByText("Telefon raqami noto'g'ri")).toBeVisible();

    await dialog.getByLabel("Telefon").fill("+998 90 000 11 22");
    await dialog.getByLabel("Shahar").fill("Qarshi");
    await dialog.getByRole("button", { name: "Qo'shish" }).click();
    await expect(page.getByText("Mijoz qo'shildi")).toBeVisible();
    const row = rowFor(page, name);
    await expect(row).toBeVisible();
    await expect(row.getByText("Potensial")).toBeVisible();
    await expect(row.getByText("Dilnoza Rahimova")).toHaveCount(0);
    await expect(row.getByText("Aziza Karimova")).toBeVisible();

    // Tahrirlash
    await row.getByRole("button", { name: `Tahrirlash: ${name}` }).click();
    const edit = page.getByRole("dialog");
    await edit.getByLabel("Holat").selectOption("vip");
    await edit.getByRole("button", { name: "Saqlash" }).click();
    await expect(page.getByText("Mijoz yangilandi")).toBeVisible();
    await expect(rowFor(page, name).getByText("VIP")).toBeVisible();

    // O'chirish
    await rowFor(page, name)
      .getByRole("button", { name: `O'chirish: ${name}` })
      .click();
    await page.getByRole("dialog").getByRole("button", { name: "O'chirish" }).click();
    await expect(page.getByText("Mijoz o'chirildi")).toBeVisible();
    await expect(rowFor(page, name)).toHaveCount(0);
  });

  test("bog'liq yozuvi bor mijozni o'chirib bo'lmaydi", async ({ page }) => {
    await loginAs(page, "admin");
    await openCustomers(page);
    await page.getByRole("searchbox").fill("Orient");
    await rowFor(page, "Orient Savdo MChJ")
      .getByRole("button", { name: "O'chirish: Orient Savdo MChJ" })
      .click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "O'chirish" }).click();
    await expect(dialog.getByText(/bog'liq lead, taklif yoki buyurtmalar/)).toBeVisible();
  });

  test("xodim faqat o'z mijozlarini ko'radi va o'chira olmaydi", async ({ page }) => {
    await loginAs(page, "employee");
    await openCustomers(page);
    await expect(rowFor(page, "Sardor Yusupov")).toBeVisible();
    await expect(rowFor(page, "Orient Savdo MChJ")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^O'chirish:/ })).toHaveCount(0);
  });

  test("API: huquqlar va tashkilotlar ajratilgani", async ({ playwright }) => {
    const employee = await apiAs(playwright, "employee");
    const list = await (await employee.get("/api/biz/customers")).json();
    expect(list.items.length).toBeGreaterThan(0);
    expect(
      list.items.every(
        (c: { ownerEmail: string }) => c.ownerEmail === "employee@aiops.uz",
      ),
    ).toBe(true);
    // Xodim ruxsatsiz bo'limlarni (xaridlar) API orqali ham ko'ra olmaydi
    expect((await employee.get("/api/biz/suppliers")).status()).toBe(403);
    // Noma'lum yozuv turi
    expect((await employee.get("/api/biz/unknown")).status()).toBe(404);
    // Boshqa xodimning mijozini tahrirlay olmaydi (topilmadi)
    const admin = await apiAs(playwright, "admin");
    const all = (await (await admin.get("/api/biz/customers")).json()).items;
    const foreign = all.find(
      (c: { ownerEmail: string }) => c.ownerEmail === "manager@aiops.uz",
    );
    const patch = await employee.patch(`/api/biz/customers/${foreign.id}`, {
      data: { city: "Hack" },
    });
    expect(patch.status()).toBe(404);
    const del = await employee.delete(`/api/biz/customers/${foreign.id}`);
    expect(del.status()).toBe(404);
  });

  test("boshqa tashkilot mijozlari ko'rinmaydi", async ({ page, playwright }) => {
    // Beta Savdo admini faqat o'z mijozlarini ko'radi
    await page.goto("/uz/login");
    await page.getByLabel("Email").fill(ACCOUNTS_BACKEND.betaAdmin.email);
    await page
      .getByLabel("Parol", { exact: true })
      .fill(ACCOUNTS_BACKEND.betaAdmin.password);
    await page.getByRole("button", { name: "Kirish", exact: true }).click();
    await expect(page).toHaveURL(/\/uz\/dashboard$/);
    await openCustomers(page);
    await expect(rowFor(page, "Oasis Market")).toBeVisible();
    await expect(rowFor(page, "Orient Savdo MChJ")).toHaveCount(0);

    // Aziza ikkala tashkilotda: almashtirilganda ma'lumot ham almashadi
    const aziza = await apiAs(playwright, "admin");
    const inAiOps = (await (await aziza.get("/api/biz/customers")).json()).items;
    expect(inAiOps.some((c: { name: string }) => c.name === "Orient Savdo MChJ")).toBe(
      true,
    );
    const switched = await aziza.post("/api/auth/switch-organization", {
      data: { organizationId: "2" },
    });
    expect(switched.status()).toBe(200);
    const inBeta = (await (await aziza.get("/api/biz/customers")).json()).items;
    expect(inBeta.some((c: { name: string }) => c.name === "Oasis Market")).toBe(true);
    expect(inBeta.some((c: { name: string }) => c.name === "Orient Savdo MChJ")).toBe(
      false,
    );
    await aziza.post("/api/auth/switch-organization", { data: { organizationId: "1" } });
  });
});
