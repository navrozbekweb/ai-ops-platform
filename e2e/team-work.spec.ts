import { expect, test, type Page } from "@playwright/test";
import { apiAs, loginAs } from "./helpers";

const rowFor = (page: Page, text: string) =>
  page.getByRole("row").filter({ hasText: text }).first();

test.describe("Jamoa: xodimlar ish holati, muddatlar va faoliyat tarixi", () => {
  test("rahbar xodimga muddati o'tgan vazifa beradi: ish holati, kechikish va tarix ko'rinadi", async ({
    page,
    playwright,
  }) => {
    const title = `Muddatli vazifa ${Date.now().toString(36)}`;
    await loginAs(page, "manager");
    await page.goto("/uz/team");
    await expect(
      page.getByRole("heading", { level: 1, name: "Mening jamoam" }),
    ).toBeVisible();
    for (const label of [
      "Faol xodimlar",
      "Ochiq vazifalar",
      "Kechikkan vazifalar",
      "Bajarilgan vazifalar",
    ]) {
      await expect(page.getByText(label, { exact: true })).toBeVisible();
    }

    // Xodimga muddati o'tgan vazifa tayinlash
    await rowFor(page, "Bekzod Aliyev")
      .getByRole("button", { name: "Vazifa tayinlash: Bekzod Aliyev" })
      .click();
    const form = page.getByRole("dialog", { name: "Yangi vazifa" });
    await form.getByLabel(/^Sarlavha/).fill(title);
    await form.getByLabel(/^Muddat/).fill("2020-01-15");
    await form.getByRole("button", { name: "Yaratish" }).click();
    await expect(page.getByText("Vazifa yaratildi")).toBeVisible();

    // Ish holati va kechikish
    await page.reload();
    const row = rowFor(page, "Bekzod Aliyev");
    await expect(row.getByText("Kechikish bor")).toBeVisible();
    await expect(row.getByText("15.01.2020")).toBeVisible();

    // Faoliyat tarixi
    await row.getByRole("button", { name: "Faoliyat tarixi: Bekzod Aliyev" }).click();
    const dialog = page.getByRole("dialog", { name: "Bekzod Aliyev: faoliyat tarixi" });
    const entry = dialog.getByRole("listitem").filter({ hasText: title });
    await expect(entry).toBeVisible();
    await expect(entry.getByText("Kechikkan")).toBeVisible();
    await expect(entry.getByText("Muddat: 15.01.2020")).toBeVisible();
    await dialog.getByRole("button", { name: "Yopish" }).first().click();

    // Tozalash
    const manager = await apiAs(playwright, "manager");
    const tasks = (await (await manager.get("/api/tasks")).json()).tasks as {
      id: string;
      title: string;
    }[];
    const created = tasks.find((task) => task.title === title);
    expect(created).toBeTruthy();
    expect((await manager.delete(`/api/tasks/${created!.id}`)).status()).toBe(200);
  });

  test("xodimda faoliyat tarixi bo'sh bo'lmaydi; xodim jamoa sahifasiga kira olmaydi", async ({
    page,
  }) => {
    await loginAs(page, "manager");
    await page.goto("/uz/team");
    await page.getByRole("button", { name: "Faoliyat tarixi: Dilnoza Rahimova" }).click();
    const dialog = page.getByRole("dialog", {
      name: "Dilnoza Rahimova: faoliyat tarixi",
    });
    await expect(dialog.getByRole("listitem").first()).toBeVisible();
    await dialog.getByRole("button", { name: "Yopish" }).first().click();

    await page.context().clearCookies();
    await loginAs(page, "employee");
    await page.goto("/uz/team");
    await expect(page).toHaveURL(/\/uz\/dashboard/);
  });
});
