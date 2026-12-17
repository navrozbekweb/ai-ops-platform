import { expect, test, type Page } from "@playwright/test";
import { apiAs, loginAs } from "./helpers";

const stamp = () => Date.now().toString(36);
const rowOf = (page: Page, text: string) =>
  page.getByRole("row").filter({ hasText: text }).first();

test.describe("Ishlab chiqarish (direktor)", () => {
  test("KPI, sexlar va buyurtmalar holati ko'rinadi", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/uz/production");
    await expect(
      page.getByRole("heading", { level: 1, name: "Ishlab chiqarish" }),
    ).toBeVisible();

    for (const label of [
      "Reja bajarilishi",
      "Brak darajasi",
      "Faol buyurtmalar",
      "Kechikayotganlar",
    ]) {
      await expect(page.getByText(label, { exact: true })).toBeVisible();
    }
    // Sexlar va yuklama
    const shops = page.getByRole("region", { name: "Sexlar" });
    await expect(shops.getByRole("heading", { name: "Mebel sexi" })).toBeVisible();
    await expect(
      shops.getByRole("progressbar", { name: "Mebel sexi yuklamasi" }),
    ).toHaveAttribute("aria-valuenow", "72");
    await expect(shops.getByText("Ta'mirda", { exact: true })).toBeVisible();
    // Holat panellari
    await expect(
      page.getByRole("region", { name: "Savdo buyurtmalari holati" }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Ishlab chiqarish buyurtmalari holati" }),
    ).toBeVisible();
    // Buyurtmalar jadvali: kechikkan buyurtma muddati o'tgan deb belgilanadi
    const late = rowOf(page, "Yog'och taxta 20 mm");
    await expect(late.getByText("Kechikdi")).toBeVisible();
    await expect(late.getByText("Muddati o'tgan")).toBeVisible();
    await expect(
      rowOf(page, "Plastik quvur 50 mm").getByRole("progressbar"),
    ).toHaveAttribute("aria-valuenow", "65");

    // Filtr
    await page.getByLabel("Holat", { exact: true }).selectOption("done");
    await expect(page.getByRole("row").filter({ hasText: "Jarayonda" })).toHaveCount(0);
    await expect(rowOf(page, "Ofis kreslosi")).toBeVisible();
  });

  test("sex va ishlab chiqarish buyurtmasi: yaratish, bajarilish, cheklovlar", async ({
    page,
  }) => {
    await loginAs(page, "admin");
    await page.goto("/uz/production");

    const shop = `Test sex ${stamp()}`;
    await page.getByRole("button", { name: "Sex qo'shish" }).click();
    let dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Qo'shish" }).click();
    await expect(dialog.getByText("Ismni kiriting")).toBeVisible();
    await dialog.getByLabel("Sex nomi").fill(shop);
    await dialog.getByLabel("Mas'ul").fill("Test Ustoz");
    await dialog.getByLabel("Yuklama (%)").fill("40");
    await dialog.getByRole("button", { name: "Qo'shish" }).click();
    await expect(page.getByText("Sex qo'shildi")).toBeVisible();
    const shops = page.getByRole("region", { name: "Sexlar" });
    await expect(shops.getByRole("heading", { name: shop })).toBeVisible();

    // Buyurtma qo'shish
    const product = `Test mahsulot ${stamp()}`;
    await page.getByRole("button", { name: "Buyurtma qo'shish" }).click();
    dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Qo'shish" }).click();
    await expect(
      dialog.getByRole("alert").filter({ hasText: "Sexni tanlang" }),
    ).toBeVisible();
    await dialog.getByLabel("Mahsulot").fill(product);
    await dialog.getByLabel(/^Sex\*?$/).selectOption({ label: shop });
    await dialog.getByLabel("Reja (dona)").fill("100");
    await dialog.getByLabel("Holat").selectOption("in_progress");
    await dialog.getByLabel("Muddat").fill("2027-02-15");
    await dialog.getByRole("button", { name: "Qo'shish" }).click();
    await expect(page.getByText("Buyurtma qo'shildi")).toBeVisible();

    await page.getByRole("searchbox").fill(product);
    const row = rowOf(page, product);
    await expect(row.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
    const number = (await row.innerText()).match(/PO-\d{4}/)?.[0];
    expect(number).toBeTruthy();

    // Tayyor soni rejadan oshsa xato
    await page.getByRole("button", { name: `Tahrirlash: ${number}` }).click();
    dialog = page.getByRole("dialog");
    await dialog.getByLabel("Tayyor (dona)").fill("150");
    await dialog.getByRole("button", { name: "Saqlash" }).click();
    await expect(
      dialog.getByText(
        "Tayyor miqdor rejadan oshmasligi va brak tayyor sondan ko'p bo'lmasligi kerak.",
      ),
    ).toBeVisible();
    await dialog.getByLabel("Tayyor (dona)").fill("60");
    await dialog.getByLabel("Brak (dona)").fill("3");
    await dialog.getByRole("button", { name: "Saqlash" }).click();
    await expect(page.getByText("Buyurtma saqlandi")).toBeVisible();
    await expect(rowOf(page, product).getByText("60 / 100 (60%)")).toBeVisible();
    await expect(rowOf(page, product).getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "60",
    );

    // Buyurtmasi bor sexni o'chirib bo'lmaydi
    await page.getByRole("button", { name: `O'chirish: ${shop}` }).click();
    dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "O'chirish" }).click();
    await expect(
      dialog.getByText("Bu yozuv ishlatilmoqda, o'chirib bo'lmaydi."),
    ).toBeVisible();
    await dialog.getByRole("button", { name: "Bekor qilish" }).click();

    // Buyurtmani, so'ng sexni o'chirish
    await page.getByRole("button", { name: `O'chirish: ${number}` }).click();
    await page.getByRole("dialog").getByRole("button", { name: "O'chirish" }).click();
    await expect(page.getByText("Buyurtma o'chirildi")).toBeVisible();
    await page.getByRole("button", { name: `O'chirish: ${shop}` }).click();
    await page.getByRole("dialog").getByRole("button", { name: "O'chirish" }).click();
    await expect(page.getByText("Sex o'chirildi")).toBeVisible();
    await expect(shops.getByRole("heading", { name: shop })).toHaveCount(0);
  });

  test("rahbar sexlarni boshqara olmaydi, xodimga bo'lim yopiq", async ({
    page,
    playwright,
  }) => {
    await loginAs(page, "manager");
    await page.goto("/uz/production");
    await expect(
      page.getByRole("heading", { level: 1, name: "Ishlab chiqarish" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Sex qo'shish" })).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /^Tahrirlash: Mebel sexi/ }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Buyurtma qo'shish" }).first(),
    ).toBeVisible();

    const manager = await apiAs(playwright, "manager");
    const denied = await manager.post("/api/biz/workshops", {
      data: { name: "Ruxsatsiz sex", head: "", capacity: 10, load: 0, status: "idle" },
    });
    expect(denied.status()).toBe(403);

    const employee = await apiAs(playwright, "employee");
    expect((await employee.get("/api/biz/production")).status()).toBe(403);
    expect((await employee.get("/api/biz/workshops")).status()).toBe(403);
  });

  test("xodim /production sahifasiga kira olmaydi", async ({ page }) => {
    await loginAs(page, "employee");
    await page.goto("/uz/production");
    await expect(page).toHaveURL(/\/uz\/dashboard/);
  });
});
