import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers";

/** Hafta 10: sayqal berish: topilgan kichik xatolar uchun regressiya testlari. */
test.describe("sayqal", () => {
  test("xodim AI Markazni ochganda vazifalar so'rovi (403) yuborilmaydi", async ({
    page,
  }) => {
    await loginAs(page, "employee");
    const denied: string[] = [];
    page.on("response", (response) => {
      if (response.status() === 403) denied.push(response.url());
    });
    await page.goto("/uz/command-center");
    await expect(page.getByRole("textbox").last()).toBeVisible();
    await page.waitForTimeout(500);
    expect(denied).toEqual([]);
  });

  test.describe("telefonda tillar", () => {
    test.use({ viewport: { width: 390, height: 844 } });
    for (const locale of ["ru", "en"]) {
      test(`${locale}: tahlil sahifasi ekranga sig'adi`, async ({ page }) => {
        await loginAs(page, "admin");
        await page.goto(`/${locale}/analytics`);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
      });
    }
  });

  test("sayt belgisi (favicon) mavjud", async ({ request }) => {
    const response = await request.get("/icon.svg");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("svg");
    const login = await request.get("/uz/login");
    expect(await login.text()).toContain('rel="icon"');
  });
});
