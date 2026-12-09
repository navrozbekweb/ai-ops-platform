/** Backend seed hisoblari (backend `app/utils/seed.py`). */
export const ACCOUNTS_BACKEND = {
  admin: { email: "admin@aiops.uz", password: "Admin#2026", name: "Aziza Karimova" },
  manager: {
    email: "manager@aiops.uz",
    password: "Manager#2026",
    name: "Jasur Toshmatov",
  },
  employee: {
    email: "employee@aiops.uz",
    password: "Employee#2026",
    name: "Dilnoza Rahimova",
  },
  betaAdmin: { email: "admin@beta.uz", password: "Admin#2026", name: "Bobur Qodirov" },
} as const;
