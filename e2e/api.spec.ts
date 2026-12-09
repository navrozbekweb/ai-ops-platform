import { expect, test, type APIRequestContext } from "@playwright/test";
import { BASE_URL, apiAnonymous, apiAs } from "./helpers";

// Backend seed (AI Ops): 1 Aziza (admin), 2 Jasur (rahbar), 3 Dilnoza va 4 Bekzod (xodim, rahbari Jasur);
// Beta Savdo: 5 Bobur (admin), 6 Barno (xodim).
const DILNOZA = "3";
const BEKZOD = "4";
const BARNO = "6";

const task = (assigneeId: string, title = "API test vazifasi") => ({
  title,
  description: "",
  assigneeId,
  priority: "medium",
  due: "2030-01-15",
});

async function createAs(api: APIRequestContext, assigneeId: string, title?: string) {
  const response = await api.post("/api/tasks", { data: task(assigneeId, title) });
  expect(response.status()).toBe(200);
  return (await response.json()).task as { id: string };
}

test.describe("API: sessiya va ruxsatlar (backend qoidalari)", () => {
  test("sessiyasiz so'rovlar 401 qaytaradi", async ({ playwright }) => {
    const anon = await apiAnonymous(playwright);
    expect((await anon.get("/api/users")).status()).toBe(401);
    expect((await anon.get("/api/tasks")).status()).toBe(401);
    expect((await anon.post("/api/tasks", { data: task(DILNOZA) })).status()).toBe(401);
    expect((await anon.delete("/api/tasks/1")).status()).toBe(401);
    expect(
      (
        await anon.post("/api/auth/switch-organization", {
          data: { organizationId: "1" },
        })
      ).status(),
    ).toBe(401);
  });

  test("boshqa saytdan kelgan yozuvchi so'rov rad etiladi (CSRF)", async ({
    playwright,
  }) => {
    const admin = await apiAs(playwright, "admin");
    const response = await admin.post("/api/tasks", {
      headers: { Origin: "https://evil.example" },
      data: task(DILNOZA),
    });
    expect(response.status()).toBe(403);
  });

  test("xodim foydalanuvchilarni ko'ra olmaydi va taklif yubora olmaydi", async ({
    playwright,
  }) => {
    const employee = await apiAs(playwright, "employee");
    expect((await employee.get("/api/users")).status()).toBe(403);
    const created = await employee.post("/api/users", {
      data: { email: "hacker@aiops.uz", role: "admin", dept: "IT" },
    });
    expect(created.status()).toBe(403);
  });

  test("rahbar xodim qo'sha olmaydi va foydalanuvchini o'zgartira olmaydi", async ({
    playwright,
  }) => {
    const manager = await apiAs(playwright, "manager");
    expect((await manager.get("/api/users")).status()).toBe(403);
    expect(
      (
        await manager.post("/api/users", {
          data: { email: "x@aiops.uz", role: "employee", dept: "Savdo" },
        })
      ).status(),
    ).toBe(403);
    expect(
      (
        await manager.patch(`/api/users/${DILNOZA}`, { data: { role: "admin" } })
      ).status(),
    ).toBe(403);
    expect((await manager.delete(`/api/users/${DILNOZA}`)).status()).toBe(403);
  });

  test("admin o'zini bloklay, pastlata va tashkilotdan chiqara olmaydi", async ({
    playwright,
  }) => {
    const admin = await apiAs(playwright, "admin");
    for (const request of [
      () => admin.patch("/api/users/1", { data: { active: false } }),
      () => admin.patch("/api/users/1", { data: { role: "employee" } }),
      () => admin.delete("/api/users/1"),
    ]) {
      const response = await request();
      expect(response.status()).toBe(409);
      expect((await response.json()).error).toBe("selfAction");
    }
  });

  test("taklif: noto'g'ri tana 400, mavjud a'zo emaili 409", async ({ playwright }) => {
    const admin = await apiAs(playwright, "admin");
    expect(
      (
        await admin.post("/api/users", {
          data: { email: "yo'q", role: "employee", dept: "Savdo" },
        })
      ).status(),
    ).toBe(400);
    const duplicate = await admin.post("/api/users", {
      data: { email: "employee@aiops.uz", role: "employee", dept: "Savdo" },
    });
    expect(duplicate.status()).toBe(409);
    expect((await duplicate.json()).error).toBe("alreadyMember");
  });

  test("yo'l ichidagi id faqat raqam bo'lishi mumkin", async ({ playwright }) => {
    const admin = await apiAs(playwright, "admin");
    expect((await admin.delete("/api/tasks/..%2Fauth%2Flogout")).status()).toBe(404);
    expect(
      (await admin.patch("/api/users/abc", { data: { active: true } })).status(),
    ).toBe(404);
  });
});

test.describe("API: vazifalar (backend qoidalari)", () => {
  test("xodim vazifa yarata olmaydi va faqat o'zinikini ko'radi", async ({
    playwright,
  }) => {
    const employee = await apiAs(playwright, "employee");
    expect((await employee.post("/api/tasks", { data: task(DILNOZA) })).status()).toBe(
      403,
    );
    const { tasks } = await (await employee.get("/api/tasks")).json();
    expect(tasks.length).toBeGreaterThan(0);
    expect(tasks.every((t: { assigneeId: string }) => t.assigneeId === DILNOZA)).toBe(
      true,
    );
  });

  test("xodim o'z ishini o'zi tasdiqlay olmaydi", async ({ playwright }) => {
    const manager = await apiAs(playwright, "manager");
    const created = await createAs(manager, DILNOZA, "Tasdiq testi");
    const employee = await apiAs(playwright, "employee");
    expect(
      (
        await employee.patch(`/api/tasks/${created.id}`, {
          data: { status: "in_progress" },
        })
      ).status(),
    ).toBe(200);
    expect(
      (
        await employee.patch(`/api/tasks/${created.id}`, { data: { status: "review" } })
      ).status(),
    ).toBe(200);
    const self = await employee.patch(`/api/tasks/${created.id}`, {
      data: { status: "done" },
    });
    expect(self.status()).toBe(403);
    await manager.delete(`/api/tasks/${created.id}`);
  });

  test("rahbar faqat o'z jamoasi va o'z tashkiloti xodimiga vazifa tayinlaydi", async ({
    playwright,
  }) => {
    const manager = await apiAs(playwright, "manager");
    const own = await createAs(manager, BEKZOD, "Jamoa vazifasi");
    await manager.delete(`/api/tasks/${own.id}`);
    // Boshqa tashkilot xodimi (Barno) tayinlash mumkin bo'lganlar orasida emas.
    const foreign = await manager.post("/api/tasks", { data: task(BARNO) });
    expect(foreign.status()).toBe(400);
    expect((await foreign.json()).error).toBe("invalidAssignee");
  });

  test("boshqa tashkilot vazifasi ko'rinmaydi va unga tegib bo'lmaydi", async ({
    playwright,
  }) => {
    const admin = await apiAs(playwright, "admin");
    const { tasks } = await (await admin.get("/api/tasks")).json();
    expect(
      tasks.some((t: { title: string }) => t.title === "Ombor qoldig'ini sanash"),
    ).toBe(false);
    // Beta vazifasi (id 4) AI Ops adminiga "topilmadi".
    expect(
      (await admin.patch("/api/tasks/4", { data: { title: "Hujum" } })).status(),
    ).toBe(404);
    expect((await admin.delete("/api/tasks/4")).status()).toBe(404);
  });

  test("tekshiruvdan qaytarishda sabab majburiy", async ({ playwright }) => {
    const manager = await apiAs(playwright, "manager");
    const created = await createAs(manager, DILNOZA, "Qaytarish testi");
    const employee = await apiAs(playwright, "employee");
    await employee.patch(`/api/tasks/${created.id}`, { data: { status: "in_progress" } });
    await employee.patch(`/api/tasks/${created.id}`, { data: { status: "review" } });

    const noNote = await manager.patch(`/api/tasks/${created.id}`, {
      data: { status: "in_progress" },
    });
    expect(noNote.status()).toBe(400);
    expect((await noNote.json()).error).toBe("noteRequired");

    const withNote = await manager.patch(`/api/tasks/${created.id}`, {
      data: { status: "in_progress", note: "Raqamlar mos kelmadi" },
    });
    expect(withNote.status()).toBe(200);
    expect((await withNote.json()).task.note).toBe("Raqamlar mos kelmadi");
    await manager.delete(`/api/tasks/${created.id}`);
  });

  test("noto'g'ri tana 400 qaytaradi, juda katta tana 413", async ({ playwright }) => {
    const manager = await apiAs(playwright, "manager");
    expect((await manager.post("/api/tasks", { data: { title: "a" } })).status()).toBe(
      400,
    );
    expect(
      (
        await manager.post("/api/tasks", {
          data: { ...task(DILNOZA), due: "2030-13-45" },
        })
      ).status(),
    ).toBe(400);
    const huge = await manager.post("/api/tasks", {
      data: { ...task(DILNOZA), description: "x".repeat(9000) },
    });
    expect(huge.status()).toBe(413);
  });
});

test("API javoblari keshlanmaydi", async ({ playwright }) => {
  const admin = await apiAs(playwright, "admin");
  const response = await admin.get("/api/tasks");
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(BASE_URL).toContain("3100");
});
