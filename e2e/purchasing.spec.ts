import { expect, test, type Page } from "@playwright/test";
import { apiAs, loginAs, newSession } from "./helpers";

const stamp = () => Date.now().toString(36);
const rowOf = (page: Page, text: string) =>
  page.getByRole("row").filter({ hasText: text }).first();

test.describe("Xaridlar va yetkazib beruvchilar", () => {
  test("yetkazib beruvchilar: yaratish, reyting, qidiruv, so'rovi bor bo'lsa o'chirib bo'lmaydi", async ({
    page,
  }) => {
    await loginAs(page, "admin");
    await page.goto("/uz/suppliers");
    await expect(
      page.getByRole("heading", { level: 1, name: "Yetkazib beruvchilar" }),
    ).toBeVisible();
    await expect(page.getByText("Metall Trade", { exact: true })).toBeVisible();

    const name = `Test yetkazuvchi ${stamp()}`;
    await page.getByRole("button", { name: "Yetkazib beruvchi qo'shish" }).click();
    let dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Qo'shish" }).click();
    await expect(dialog.getByText("Ismni kiriting")).toBeVisible();
    await dialog.getByLabel("Kompaniya nomi").fill(name);
    await dialog.getByLabel("Reyting (1-5)").fill("5");
    await dialog.getByRole("button", { name: "Qo'shish" }).click();
    await expect(page.getByText("Yetkazib beruvchi qo'shildi")).toBeVisible();

    await page.getByRole("searchbox").fill(name);
    const row = rowOf(page, name);
    await expect(row.getByRole("img", { name: "Reyting: 5 / 5" })).toBeVisible();

    await page.getByRole("button", { name: `Tahrirlash: ${name}` }).click();
    dialog = page.getByRole("dialog");
    await dialog.getByLabel("Reyting (1-5)").fill("2");
    await dialog.getByRole("button", { name: "Saqlash" }).click();
    await expect(page.getByText("Yetkazib beruvchi saqlandi")).toBeVisible();
    await expect(
      rowOf(page, name).getByRole("img", { name: "Reyting: 2 / 5" }),
    ).toBeVisible();

    await page.getByRole("button", { name: `O'chirish: ${name}` }).click();
    await page.getByRole("dialog").getByRole("button", { name: "O'chirish" }).click();
    await expect(page.getByText("Yetkazib beruvchi o'chirildi")).toBeVisible();

    // Xarid so'rovi bor yetkazib beruvchi o'chmaydi
    await page.getByRole("searchbox").fill("Toshkent Plastik");
    await page
      .getByRole("button", { name: "O'chirish: Toshkent Plastik Zavodi" })
      .click();
    dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "O'chirish" }).click();
    await expect(
      dialog.getByText("Bu yozuv ishlatilmoqda, o'chirib bo'lmaydi."),
    ).toBeVisible();
  });

  test("xarid jarayoni: rahbar so'rov yaratadi, admin tasdiqlaydi, buyurtma beradi va qabul qiladi", async ({
    browser,
  }) => {
    const title = `Test xarid ${stamp()}`;
    const manager = await newSession(browser, "manager");
    const admin = await newSession(browser, "admin");
    try {
      await manager.page.goto("/uz/purchases");
      await expect(
        manager.page.getByRole("heading", { level: 1, name: "Xarid so'rovlari" }),
      ).toBeVisible();
      await manager.page.getByRole("button", { name: "So'rov yaratish" }).click();
      const form = manager.page.getByRole("dialog");
      // Rahbar uchun faqat qoralama va kutilayotgan holat tanlanadi
      await expect(form.getByLabel("Holat").locator("option")).toHaveCount(2);
      await form.getByRole("button", { name: "Yaratish" }).click();
      await expect(form.getByText("Sarlavhani kiriting").first()).toBeVisible();
      await form.getByLabel("Nima xarid qilinadi").fill(title);
      await form.getByLabel("Yetkazib beruvchi").selectOption({ label: "Metall Trade" });
      await form.getByLabel("Holat").selectOption("pending");
      await form.getByLabel("Miqdor").fill("120");
      await form.getByLabel("Taxminiy narx (so'm)").fill("7500000");
      await form.getByLabel("Kerak muddati").fill("2027-02-01");
      await form.getByRole("button", { name: "Yaratish" }).click();
      await expect(manager.page.getByText("So'rov yaratildi")).toBeVisible();

      const managerRow = rowOf(manager.page, title);
      await expect(managerRow.getByText("Tasdiqlash kutilmoqda")).toBeVisible();
      // Rahbarda tasdiqlash tugmasi yo'q
      await expect(managerRow.getByRole("button", { name: /^Tasdiqlash:/ })).toHaveCount(
        0,
      );
      const number = (await managerRow.innerText()).match(/PR-\d{4}/)?.[0];
      expect(number).toBeTruthy();

      // Admin: tasdiqlash -> buyurtma -> qabul
      await admin.page.goto("/uz/purchases");
      await admin.page.getByRole("searchbox").fill(title);
      await admin.page.getByRole("button", { name: `Tasdiqlash: ${number}` }).click();
      await expect(admin.page.getByText(`${number} tasdiqlandi`)).toBeVisible();
      await expect(rowOf(admin.page, title).getByText("Tasdiqlangan")).toBeVisible();
      await admin.page
        .getByRole("button", { name: `Buyurtma berish: ${number}` })
        .click();
      await expect(
        admin.page.getByText(`${number} bo'yicha buyurtma berildi`),
      ).toBeVisible();
      await admin.page.getByRole("button", { name: `Qabul qilish: ${number}` }).click();
      await expect(admin.page.getByText(`${number} qabul qilindi`)).toBeVisible();
      await expect(rowOf(admin.page, title).getByText("Qabul qilingan")).toBeVisible();

      // Qabul qilingan so'rovni rahbar tahrirlay yoki o'chira olmaydi
      await manager.page.reload();
      await manager.page.getByRole("searchbox").fill(title);
      await expect(rowOf(manager.page, title).getByText("Qabul qilingan")).toBeVisible();
      await expect(
        manager.page.getByRole("button", { name: `Tahrirlash: ${number}` }),
      ).toHaveCount(0);
      await expect(
        manager.page.getByRole("button", { name: `O'chirish: ${number}` }),
      ).toHaveCount(0);
    } finally {
      await manager.context.close();
      await admin.context.close();
    }
  });

  test("xarid ruxsatlari: xodimga yopiq, rahbar tasdiqlay olmaydi", async ({
    page,
    playwright,
  }) => {
    await loginAs(page, "employee");
    await page.goto("/uz/purchases");
    await expect(page).toHaveURL(/\/uz\/dashboard/);
    await page.goto("/uz/suppliers");
    await expect(page).toHaveURL(/\/uz\/dashboard/);

    const employee = await apiAs(playwright, "employee");
    expect((await employee.get("/api/biz/purchases")).status()).toBe(403);
    expect((await employee.get("/api/biz/suppliers")).status()).toBe(403);

    const manager = await apiAs(playwright, "manager");
    const suppliers = (await (await manager.get("/api/biz/suppliers")).json()).items as {
      id: string;
    }[];
    const body = {
      title: `API so'rov ${stamp()}`,
      supplierId: suppliers[0]!.id,
      quantity: 1,
      unit: "pcs",
      estimatedCost: 1000,
      neededBy: "2027-03-01",
      status: "approved",
      note: "",
    };
    const denied = await manager.post("/api/biz/purchases", { data: body });
    expect(denied.status()).toBe(403);

    const created = await manager.post("/api/biz/purchases", {
      data: { ...body, status: "pending" },
    });
    expect(created.status()).toBe(200);
    const id = (await created.json()).item.id as string;
    const approve = await manager.patch(`/api/biz/purchases/${id}`, {
      data: { status: "approved" },
    });
    expect(approve.status()).toBe(403);

    const admin = await apiAs(playwright, "admin");
    const ok = await admin.patch(`/api/biz/purchases/${id}`, {
      data: { status: "approved" },
    });
    expect(ok.status()).toBe(200);
    // Tasdiqlangandan keyin rahbar o'chira olmaydi
    expect((await manager.delete(`/api/biz/purchases/${id}`)).status()).toBe(403);
    expect((await admin.delete(`/api/biz/purchases/${id}`)).status()).toBe(200);
  });
});
