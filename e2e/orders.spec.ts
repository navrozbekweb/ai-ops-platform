import { expect, test } from "@playwright/test";
import { apiAs, loginAs } from "./helpers";

const stamp = () => Date.now().toString(36);

test.describe("Katalog, takliflar va buyurtmalar", () => {
  test("katalog: yaratish, SKU takrori, tahrirlash, ishlatilgan mahsulotni o'chirib bo'lmaydi", async ({
    page,
  }) => {
    await loginAs(page, "admin");
    await page.goto("/uz/catalog");
    await expect(
      page.getByRole("heading", { level: 1, name: "Mahsulot katalogi" }),
    ).toBeVisible();
    await expect(page.getByText("LED lampa 12 W")).toBeVisible();

    const sku = `T-${stamp()}`;
    const name = `Test mahsulot ${sku}`;
    await page.getByRole("button", { name: "Mahsulot qo'shish" }).click();
    let dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Qo'shish" }).click();
    await expect(dialog.getByText("Artikulni kiriting (kamida 2 belgi)")).toBeVisible();
    await dialog.getByLabel("Nomi").fill(name);
    await dialog.getByLabel("Artikul (SKU)").fill(sku);
    await dialog.getByLabel("Narxi (so'm)").fill("15000");
    await dialog.getByLabel("Ombordagi qoldiq").fill("5");
    await dialog.getByRole("button", { name: "Qo'shish" }).click();
    await expect(page.getByText("Mahsulot qo'shildi")).toBeVisible();

    await page.getByRole("searchbox").fill(sku);
    await expect(page.getByText(name, { exact: true })).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Mahsulotlar ro'yxati" }).getByText("Kam qolgan"),
    ).toBeVisible();

    // Takroriy SKU
    await page.getByRole("button", { name: "Mahsulot qo'shish" }).click();
    dialog = page.getByRole("dialog");
    await dialog.getByLabel("Nomi").fill("Boshqa nom");
    await dialog.getByLabel("Artikul (SKU)").fill(sku);
    await dialog.getByLabel("Narxi (so'm)").fill("1000");
    await dialog.getByLabel("Ombordagi qoldiq").fill("1");
    await dialog.getByRole("button", { name: "Qo'shish" }).click();
    await expect(dialog.getByText("Bu artikul (SKU) allaqachon mavjud.")).toBeVisible();
    await dialog.getByRole("button", { name: "Bekor qilish" }).click();

    // Tahrirlash
    await page.getByRole("button", { name: `Tahrirlash: ${name}` }).click();
    dialog = page.getByRole("dialog");
    await dialog.getByLabel("Ombordagi qoldiq").fill("500");
    await dialog.getByRole("button", { name: "Saqlash" }).click();
    await expect(page.getByText("Mahsulot saqlandi")).toBeVisible();
    await expect(page.getByText("500 dona")).toBeVisible();

    // O'chirish
    await page.getByRole("button", { name: `O'chirish: ${name}` }).click();
    await page.getByRole("dialog").getByRole("button", { name: "O'chirish" }).click();
    await expect(page.getByText("Mahsulot o'chirildi")).toBeVisible();
    await expect(page.getByText(name, { exact: true })).toHaveCount(0);

    // Taklif/buyurtmada ishlatilgan mahsulot o'chmaydi
    await page.getByRole("searchbox").fill("ELC-LED-12");
    await page.getByRole("button", { name: "O'chirish: LED lampa 12 W" }).click();
    dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "O'chirish" }).click();
    await expect(
      dialog.getByText("Bu yozuv ishlatilmoqda, o'chirib bo'lmaydi."),
    ).toBeVisible();
  });

  test("taklif yaratish, qabul qilish va undan buyurtma yaratish", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/uz/quotes");
    await expect(
      page.getByRole("heading", { level: 1, name: "Tijoriy takliflar" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Taklif yaratish" }).click();
    let dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Taklifni saqlash" }).click();
    await expect(dialog.getByText("Mijozni tanlang").last()).toBeVisible();
    await dialog.getByLabel("Mijoz").selectOption({ label: "Orient Savdo MChJ" });
    await dialog
      .getByLabel("1-qator: mahsulot")
      .selectOption({ label: "LED lampa 12 W (ELC-LED-12)" });
    await dialog.getByLabel("1-qator: miqdor").fill("100");
    await dialog.getByRole("button", { name: "Qator qo'shish" }).click();
    await dialog
      .getByLabel("2-qator: mahsulot")
      .selectOption({ label: "Ofis kreslosi (OFC-CHR-02)" });
    await dialog.getByLabel("2-qator: miqdor").fill("2");
    await dialog.getByLabel("Chegirma (%)").fill("10");
    // 100*24 000 + 2*890 000 = 4 180 000, -10% = 3 762 000
    await expect(dialog.getByText("3 762 000 so'm")).toBeVisible();
    await dialog.getByRole("button", { name: "Taklifni saqlash" }).click();
    await expect(page.getByText("Taklif yaratildi")).toBeVisible();

    const row = page.getByRole("row").filter({ hasText: "3 762 000 so'm" }).first();
    await expect(row).toBeVisible();
    const number = (await row.getByRole("button").first().innerText()).trim();
    expect(number).toMatch(/^QT-\d{4}$/);

    // Qoralama taklifdan buyurtma yaratib bo'lmaydi
    await page.getByRole("button", { name: `Ochish: ${number}` }).click();
    dialog = page.getByRole("dialog");
    await expect(
      dialog.getByText("Buyurtma faqat qabul qilingan takliflardan yaratiladi."),
    ).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Buyurtma yaratish" })).toHaveCount(
      0,
    );
    await dialog.getByRole("button", { name: "Yopish" }).first().click();

    // Qabul qilish
    await page.getByRole("button", { name: `Tahrirlash: ${number}` }).click();
    dialog = page.getByRole("dialog");
    await dialog.getByLabel("Holat").selectOption("accepted");
    await dialog.getByRole("button", { name: "Saqlash" }).click();
    await expect(page.getByText("Taklif saqlandi")).toBeVisible();

    // Buyurtma yaratish
    await page.getByRole("button", { name: `Ochish: ${number}` }).click();
    dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Buyurtma yaratish" }).click();
    await expect(page.getByText(`${number} asosida buyurtma yaratildi`)).toBeVisible();

    await page.goto("/uz/orders");
    await page.getByRole("searchbox").fill(number);
    const order = page.getByRole("row").filter({ hasText: "3 762 000 so'm" }).first();
    await expect(order).toBeVisible();
    await expect(order.getByText("Yangi", { exact: true })).toBeVisible();
    const orderNumber = (await order.getByRole("button").first().innerText()).trim();
    await page.getByRole("button", { name: `Ochish: ${orderNumber}` }).click();
    dialog = page.getByRole("dialog");
    await expect(dialog.getByText("LED lampa 12 W")).toBeVisible();
    await expect(dialog.getByText("Chegirma: 10%")).toBeVisible();
    await expect(dialog.getByText(number, { exact: true })).toBeVisible();
  });

  test("buyurtma web orqali yaratiladi; ombor yetmasa xato; holat o'zgaradi", async ({
    page,
  }) => {
    await loginAs(page, "manager");
    await page.goto("/uz/orders");
    await expect(
      page.getByRole("heading", { level: 1, name: "Buyurtmalar" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Buyurtma yaratish" }).first().click();
    let dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Buyurtmani yaratish" }).click();
    await expect(dialog.getByText("Mijozni tanlang").last()).toBeVisible();
    await dialog.getByLabel("Mijoz").selectOption({ label: "Orient Savdo MChJ" });
    await dialog
      .getByLabel("1-qator: mahsulot")
      .selectOption({ label: "Ofis stoli (OFC-DESK-01)" });
    await dialog.getByLabel("1-qator: miqdor").fill("100000");
    await dialog.getByRole("button", { name: "Buyurtmani yaratish" }).click();
    await expect(dialog.getByText("Omborda yetarli miqdor yo'q.")).toBeVisible();

    await dialog.getByLabel("1-qator: miqdor").fill("1");
    await expect(dialog.getByText("1 450 000 so'm").last()).toBeVisible();
    await dialog.getByRole("button", { name: "Buyurtmani yaratish" }).click();
    await expect(page.getByText("Buyurtma yaratildi")).toBeVisible();

    const row = page.getByRole("row").filter({ hasText: "1 450 000 so'm" }).first();
    await expect(row).toBeVisible();
    const number = (await row.getByRole("button").first().innerText()).trim();
    expect(number).toMatch(/^ORD-\d{4}$/);

    await page.getByRole("button", { name: `Tahrirlash: ${number}` }).click();
    dialog = page.getByRole("dialog");
    await dialog.getByLabel("Holat").selectOption("confirmed");
    await dialog.getByRole("button", { name: "Saqlash" }).click();
    await expect(page.getByText("Buyurtma saqlandi")).toBeVisible();
    await expect(
      page.getByRole("row").filter({ hasText: number }).getByText("Tasdiqlangan"),
    ).toBeVisible();
  });

  test("xodim: katalog faqat ko'rish, o'z hujjatlari; server ruxsatlarni tekshiradi", async ({
    page,
    playwright,
  }) => {
    await loginAs(page, "employee");
    await page.goto("/uz/catalog");
    await expect(page.getByText("LED lampa 12 W")).toBeVisible();
    await expect(page.getByRole("button", { name: "Mahsulot qo'shish" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Tahrirlash:/ })).toHaveCount(0);

    const employee = await apiAs(playwright, "employee");
    const admin = await apiAs(playwright, "admin");

    // Mahsulotni xodim o'zgartira olmaydi
    const create = await employee.post("/api/biz/products", {
      data: {
        sku: `X-${stamp()}`,
        name: "Ruxsatsiz",
        category: "",
        unit: "pcs",
        price: 1,
        stock: 1,
        active: true,
      },
    });
    expect(create.status()).toBe(403);

    // Xodim faqat o'z takliflarini ko'radi
    const mine = (await (await employee.get("/api/biz/quotes")).json()).items as {
      ownerEmail: string;
    }[];
    expect(mine.every((q) => q.ownerEmail === "employee@aiops.uz")).toBe(true);
    const all = (await (await admin.get("/api/biz/quotes")).json()).items as unknown[];
    expect(all.length).toBeGreaterThanOrEqual(mine.length);

    // Qabul qilinmagan taklifdan buyurtma yaratib bo'lmaydi (409)
    const quotes = all as {
      id: string;
      status: string;
      customerId: string;
      items: { productId: string; qty: number }[];
    }[];
    const draft = quotes.find((q) => q.status === "draft");
    expect(draft).toBeTruthy();
    const bad = await admin.post("/api/biz/orders", {
      data: {
        quoteId: draft!.id,
        customerId: draft!.customerId,
        items: draft!.items.map((i) => ({ productId: i.productId, qty: i.qty })),
        status: "new",
        dueDate: "2027-01-31",
      },
    });
    expect(bad.status()).toBe(409);
    expect((await bad.json()).error).toBe("quoteNotAccepted");

    // Xodim ro'yxatdagi buyurtmani o'chira olmaydi
    const orders = (await (await admin.get("/api/biz/orders")).json()).items as {
      id: string;
    }[];
    const del = await employee.delete(`/api/biz/orders/${orders[0].id}`);
    expect([403, 404]).toContain(del.status());
  });
});
