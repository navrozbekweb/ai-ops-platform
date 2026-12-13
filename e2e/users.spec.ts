import { expect, test, type Page } from "@playwright/test";
import { ACCOUNTS_BACKEND } from "./fixtures/accounts";
import {
  backendLogin,
  cancelInvitation,
  createMember,
  pendingInvitationEmails,
} from "./fixtures/backend";
import { loginAs } from "./helpers";

// Boshqa qatorlarning "rahbar" ustunida ham ism uchrashi mumkin, shuning uchun nom katagi bo'yicha.
const rowFor = (page: Page, name: string) =>
  page
    .getByRole("row")
    .filter({ has: page.locator("td:first-child", { hasText: name }) });

async function adminToken() {
  const { email, password } = ACCOUNTS_BACKEND.admin;
  return (await backendLogin(email, password)).access_token;
}

async function openUsers(page: Page) {
  await loginAs(page, "admin");
  await page.goto("/uz/users");
  await expect(
    page.getByRole("heading", { level: 1, name: "Foydalanuvchilar" }),
  ).toBeVisible();
}

test.describe("foydalanuvchilar jadvali (backenddan)", () => {
  test("rolsiz sahifaga kirish bosh sahifaga qaytaradi", async ({ page }) => {
    await loginAs(page, "manager");
    await page.goto("/uz/users");
    await expect(page).toHaveURL(/\/uz\/dashboard$/);
  });

  test("ro'yxat faqat joriy tashkilot a'zolari; qidiruv, filtr va bo'sh natija", async ({
    page,
  }) => {
    await openUsers(page);
    for (const name of [
      "Aziza Karimova",
      "Jasur Toshmatov",
      "Dilnoza Rahimova",
      "Bekzod Aliyev",
    ]) {
      await expect(rowFor(page, name)).toBeVisible();
    }
    // Boshqa tashkilot (Beta Savdo) a'zolari ko'rinmaydi.
    await expect(rowFor(page, "Bobur Qodirov")).toHaveCount(0);
    await expect(rowFor(page, "Barno Yusupova")).toHaveCount(0);

    await page.getByRole("searchbox", { name: "Qidirish" }).fill("bekzod");
    await expect(rowFor(page, "Bekzod Aliyev")).toBeVisible();
    await expect(rowFor(page, "Dilnoza Rahimova")).toHaveCount(0);
    await page.getByRole("searchbox", { name: "Qidirish" }).fill("zzzzzz");
    await expect(page.getByText("Hech narsa topilmadi")).toBeVisible();
    await page.getByRole("button", { name: "Qidiruvni tozalash" }).click();

    await page.getByLabel(/^Rol\b/).selectOption("manager");
    await expect(rowFor(page, "Jasur Toshmatov")).toBeVisible();
    await expect(rowFor(page, "Dilnoza Rahimova")).toHaveCount(0);
  });

  test("o'z qatorida bloklash va o'chirish tugmalari yo'q", async ({ page }) => {
    await openUsers(page);
    const own = rowFor(page, "admin@aiops.uz");
    await expect(own.getByRole("button", { name: /Tahrirlash/ })).toBeVisible();
    await expect(own.getByRole("button", { name: /Bloklash/ })).toHaveCount(0);
    await expect(own.getByRole("button", { name: /O'chirish/ })).toHaveCount(0);
  });
});

test.describe("xodim qo'shish (taklif), tahrirlash, bloklash, chiqarish", () => {
  test("taklif yuboriladi: forma tekshiruvi, takroriy email, backenddagi taklif", async ({
    page,
  }) => {
    const email = `e2e.${Date.now()}@aiops.uz`;
    await openUsers(page);

    await page.getByRole("button", { name: "Foydalanuvchi qo'shish" }).click();
    const dialog = page.getByRole("dialog", { name: "Yangi foydalanuvchi" });
    await expect(dialog.getByLabel("To'liq ism")).toHaveCount(0); // ismni o'zi kiritadi
    await dialog.getByRole("button", { name: "Taklif yuborish" }).click();
    await expect(dialog.getByText("Emailni kiriting")).toBeVisible();
    await expect(dialog.getByText("Bo'limni kiriting").first()).toBeVisible();

    await dialog.getByLabel("Email").fill("noto'g'ri");
    await dialog.getByLabel("Bo'lim").fill("Marketing");
    await dialog.getByRole("button", { name: "Taklif yuborish" }).click();
    await expect(dialog.getByText("Email noto'g'ri")).toBeVisible();

    // Mavjud a'zoning emaili backend tomonidan rad etiladi.
    await dialog.getByLabel("Email").fill(ACCOUNTS_BACKEND.employee.email);
    await dialog.getByRole("button", { name: "Taklif yuborish" }).click();
    await expect(dialog.getByRole("alert")).toContainText("allaqachon");

    await dialog.getByLabel("Email").fill(email);
    await dialog.getByRole("button", { name: "Taklif yuborish" }).click();
    await expect(page.getByText(`Taklif ${email} manziliga yuborildi`)).toBeVisible();

    const token = await adminToken();
    expect(await pendingInvitationEmails(token)).toContain(email);
    await cancelInvitation(token, email);
  });

  test("tahrirlash, bloklash, qayta faollashtirish va tashkilotdan chiqarish", async ({
    page,
  }) => {
    const stamp = Date.now();
    const name = `Sinov Xodim ${stamp}`;
    const member = await createMember(await adminToken(), {
      email: `member.${stamp}@aiops.uz`,
      name,
    });
    try {
      await openUsers(page);
      await page.getByRole("searchbox", { name: "Qidirish" }).fill(String(stamp));
      const row = rowFor(page, name);
      await expect(row).toBeVisible();

      await row.getByRole("button", { name: `Tahrirlash: ${name}` }).click();
      const edit = page.getByRole("dialog", { name: "Foydalanuvchini tahrirlash" });
      await expect(edit.getByLabel("Email")).toBeDisabled();
      await expect(edit.getByLabel("To'liq ism")).toHaveAttribute("readonly", "");
      await edit.getByLabel("Bo'lim").fill("Marketing");
      await edit.getByRole("button", { name: "Saqlash" }).click();
      await expect(page.getByText(`${name} yangilandi`)).toBeVisible();
      await expect(rowFor(page, name).getByText("Marketing")).toBeVisible();

      await rowFor(page, name)
        .getByRole("button", { name: `Bloklash: ${name}` })
        .click();
      await page
        .getByRole("dialog", { name: "Hisobni bloklaymizmi?" })
        .getByRole("button", { name: "Bloklash" })
        .click();
      await expect(rowFor(page, name).getByText("Bloklangan")).toBeVisible();
      await rowFor(page, name)
        .getByRole("button", { name: `Blokdan chiqarish: ${name}` })
        .click();
      await expect(rowFor(page, name).getByText("Faol", { exact: true })).toBeVisible();

      await rowFor(page, name)
        .getByRole("button", { name: `O'chirish: ${name}` })
        .click();
      await page
        .getByRole("dialog", { name: "Foydalanuvchini o'chiramizmi?" })
        .getByRole("button", { name: "O'chirish" })
        .click();
      await expect(page.getByText(`${name} o'chirildi`)).toBeVisible();
      await expect(rowFor(page, name)).toHaveCount(0);
    } finally {
      await member.cleanup();
    }
  });

  test("bloklangan foydalanuvchi kira olmaydi, mavjud sessiyasi tugaydi", async ({
    browser,
    page,
  }) => {
    const stamp = Date.now();
    const name = `Blok Xodim ${stamp}`;
    const member = await createMember(await adminToken(), {
      email: `blok.${stamp}@aiops.uz`,
      name,
    });
    const context = await browser.newContext({ baseURL: "http://localhost:3100" });
    const victim = await context.newPage();
    try {
      await victim.goto("/uz/login");
      await victim.getByLabel("Email").fill(member.email);
      await victim.getByLabel("Parol", { exact: true }).fill(member.password);
      await victim.getByRole("button", { name: "Kirish", exact: true }).click();
      await expect(victim).toHaveURL(/\/uz\/dashboard/);

      await openUsers(page);
      await page.getByRole("searchbox", { name: "Qidirish" }).fill(String(stamp));
      await rowFor(page, name)
        .getByRole("button", { name: `Bloklash: ${name}` })
        .click();
      await page
        .getByRole("dialog", { name: "Hisobni bloklaymizmi?" })
        .getByRole("button", { name: "Bloklash" })
        .click();
      await expect(rowFor(page, name).getByText("Bloklangan")).toBeVisible();

      // Mavjud sessiya keyingi so'rovdayoq tugaydi.
      await victim.goto("/uz/tasks");
      await expect(victim).toHaveURL(/\/uz\/login/);
      // Qayta kirishga ham ruxsat yo'q.
      await victim.getByLabel("Email").fill(member.email);
      await victim.getByLabel("Parol", { exact: true }).fill(member.password);
      await victim.getByRole("button", { name: "Kirish", exact: true }).click();
      await expect(victim.getByText("faol tashkilotingiz yo'q").first()).toBeVisible();
    } finally {
      await context.close();
      await member.cleanup();
    }
  });

  test("telefonda modal ekranga sig'adi, jadval sahifani kengaytirmaydi", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      baseURL: "http://localhost:3100",
      viewport: { width: 390, height: 780 },
    });
    const page = await context.newPage();
    await openUsers(page);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await page.getByRole("button", { name: "Foydalanuvchi qo'shish" }).click();
    const dialog = page.getByRole("dialog", { name: "Yangi foydalanuvchi" });
    await expect(
      dialog.getByRole("button", { name: "Taklif yuborish" }),
    ).toBeInViewport();
    await context.close();
  });
});
