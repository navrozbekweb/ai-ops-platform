# ai-ops-platform

Korxona rahbari va xodimlari uchun AI biznes operatsion platformasi: rolga qarab ishlaydigan boshqaruv paneli. Next.js 16 (App Router), TypeScript `strict`, Tailwind CSS 4 va Ant Design 6 asosida. Uch rol (admin, rahbar, xodim), uch til (o'zbek, rus, ingliz), Light/Dark rejim, serverda tekshiriladigan ruxsatlar va mock backend.

## Hisobotlar

- [Hafta 1 — Poydevor: Next.js, dizayn tizimi, login, parolni tiklash, rollar, Light/Dark, 3 til](./docs/weekly/hafta-1.md)
- [Hafta 2 — Sidebar, Header, Navigation, rolli menyu, breadcrumb, qidiruv](./docs/weekly/hafta-2.md)
- [Hafta 3 — Modal, Table, Form komponentlari, vazifalar va foydalanuvchilar sahifalari](./docs/weekly/hafta-3.md)
- [Hafta 4 — Responsive, qulaylik (axe), xavfsizlik va yakuniy tekshiruv](./docs/weekly/hafta-4.md)
- [Hafta 5 — Profil, hujjatlar, AI yordamchi, tahlil, audit, sozlamalar, rollar matritsasi](./docs/weekly/hafta-5.md)
- [Hafta 6 — AI yordamchi haqiqiy Claude modeli bilan](./docs/weekly/hafta-6.md)
- [Hafta 7 — Hujjatlarga fayl yuklash va yuklab olish](./docs/weekly/hafta-7.md)
- [Hafta 8 — AI Command Center moduli: AI Markaz va AI vazifalar](./docs/weekly/hafta-8.md)
- [Hafta 9 — Yakuniy tekshiruv: xavfsizlik sarlavhalari, proksida CSRF](./docs/weekly/hafta-9.md)
- [Hafta 10 — Profil sahifasi, menyu, parol formasi va umumiy xatolar](./docs/weekly/hafta-10.md)
- [Hamma hisobotlar jadvali](./docs/weekly/README.md)
- [Backendchi uchun qo'llanma](./docs/BACKENDCHI-UCHUN.md)

## Loyiha tuzilmasi

```
src/
├── app/
│   ├── [locale]/(auth)/        # Login, parolni unutdim, yangi parol
│   ├── [locale]/(app)/         # Himoyalangan panel (dashboard, vazifalar, hujjatlar, AI, tahlil, audit, sozlamalar...)
│   └── api/
│       ├── auth/               # login, logout, forgot-password, reset-password, session-expired
│       ├── users/ tasks/       # Foydalanuvchilar va vazifalar API (mock, ruxsat serverda tekshiriladi)
│       ├── docs/ settings/     # Hujjatlar va tizim sozlamalari API
│       ├── profile/            # Profil va parolni almashtirish
│       └── ai/chat/            # AI yordamchi (mock javoblar)
├── components/
│   ├── ui/                     # Modal, ConfirmDialog, DataTable, forma maydonlari, Badge, Toast, Popover
│   ├── layout/                 # AppShell, Sidebar, Header, Breadcrumbs, CommandPalette, bildirishnomalar
│   ├── auth/                   # Login va parol formalari
│   ├── users/ tasks/ team/     # Sahifa komponentlari
│   ├── profile/ documents/ ai/ audit/ settings/  # Hafta 5 bo'limlari
│   └── providers/              # Mavzu va Ant Design provayderlari
├── i18n/                       # next-intl sozlamalari (uz, ru, en)
├── lib/
│   ├── auth/                   # Rollar, token, sessiya, Zod sxemalari
│   ├── api/                    # API himoyasi: aktyor, limit, javoblar
│   ├── data/                   # Mock ombor va servis (backend ulanganda almashtiriladi)
│   ├── ai/                     # AI yordamchi: haqiqiy Claude (live.ts, context.ts) va mock (mock.ts)
│   ├── mock/                   # Mock hisoblar va bildirishnomalar
│   └── schemas/                # Umumiy Zod sxemalari
├── messages/                   # uz.json, ru.json, en.json
└── proxy.ts                    # Til + sessiya + rol himoyasi
e2e/                            # Playwright testlari (kirish, navigatsiya, API, axe, responsive)
scripts/                        # check-i18n.mjs (tarjimalar to'liqligi)
docs/weekly/                    # Haftalik hisobotlar
```

## Ishni boshlash

1. Bog'liqliklarni o'rnatish:

   ```bash
   npm install
   ```

2. Sozlama faylini yaratish va maxfiy kalitni yozish (kamida 32 belgi):

   ```bash
   cp .env.example .env.local
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```

   Chiqqan kalitni `.env.local` dagi `SESSION_SECRET=` dan keyin qo'ying.

3. Tekshiruv:

   ```bash
   npm run typecheck
   npm run lint
   npm run check:i18n
   ```

4. Ilovani ishga tushirish:

   ```bash
   npm run dev
   ```

   Brauzerda `http://localhost:3000` ochiladi va `/uz/login` ga yo'naltiradi.

## Demo hisoblar (mock)

Rol login formasida tanlanmaydi, email va paroldan avtomatik aniqlanadi.

| Rol    | Email               | Parol           |
| ------ | ------------------- | --------------- |
| Admin  | `admin@aiops.uz`    | `Admin#2026`    |
| Rahbar | `manager@aiops.uz`  | `Manager#2026`  |
| Xodim  | `employee@aiops.uz` | `Employee#2026` |

Production build'da mock kirish faqat `MOCK_AUTH_ENABLED=true` bo'lganda ishlaydi Login sahifasidagi demo hisoblar ro'yxati sukut bo'yicha yashirin; ko'rsatish uchun `SHOW_DEMO_ACCOUNTS=true` qo'ying (hisoblar pastdagi jadvalda). **Ochiq internetga chiqariladigan muhitda buni o'chiring.**

## AI yordamchi sozlamasi

Chat ikki rejimda ishlaydi:

- **Namunaviy (standart):** `ANTHROPIC_API_KEY` yo'q bo'lsa, javoblar kalit so'zlar bo'yicha tuziladi.
- **Haqiqiy:** `ANTHROPIC_API_KEY` bo'lsa, javobni Claude (Anthropic API) beradi. Modelga faqat so'rayotgan foydalanuvchi o'zi ko'ra oladigan vazifalar, hujjatlar va ko'rsatkichlar beriladi; model hech narsani o'zgartira olmaydi.

```bash
# .env.local (yoki Vercel → Settings → Environment Variables, "Sensitive" qilib)
ANTHROPIC_API_KEY=sk-ant-...
AI_MODEL=claude-haiku-5-5   # ixtiyoriy; kuchliroq: claude-sonnet-5-5
```

Kalit faqat serverda o'qiladi va brauzerga yuborilmaydi. Xarajat nazorati: javob 600 tokengacha, suhbat tarixi 8 ta xabargacha, har foydalanuvchiga daqiqasiga 30 ta so'rov, administrator Tizim sozlamalarida AI'ni o'chira oladi. Vercel'da o'zgaruvchi qo'shilgach, loyihani qayta deploy qilish kerak.

## Rollar

- **Admin:** barcha bo'limlar, foydalanuvchilarni boshqarish, rollar va tizim sozlamalari.
- **Rahbar:** butun korxonani ko'radi (faqat o'qish), o'z jamoasiga vazifa tayinlaydi va tasdiqlaydi. Xodim qo'sha olmaydi.
- **Xodim:** o'z vazifalari, hujjatlari, AI yordamchi va profil.

## Bo'limlar (hafta 5)

| Bo'lim             | Kimga         | Nima qiladi                                                                                            |
| ------------------ | ------------- | ------------------------------------------------------------------------------------------------------ |
| Profil             | Hamma         | Ismni tahrirlash, joriy parolni tekshirib almashtirish                                                 |
| Hujjatlar          | Hamma         | Ro'yxat, qidirish, qo'shish va o'chirish; fayl biriktirish va yuklab olish; shaxsiy yoki umumiy ruxsat |
| AI yordamchi       | Hamma         | Chat: vazifalar, kechikishlar, hujjatlar va tasdiqlar haqida (mock javoblar)                           |
| Korxona tahlili    | Admin, rahbar | KPI, holat va bo'limlar bo'yicha grafiklar, xodimlar yuklamasi (faqat o'qish)                          |
| Audit jurnali      | Admin         | Foydalanuvchi, vazifa, hujjat va sozlamalardagi amallar tarixi                                         |
| Tizim sozlamalari  | Admin         | Kompaniya nomi, AI yordamchini yoqish/o'chirish, email bildirishnomalari                               |
| AI Markaz          | Hamma         | Suhbatlar tarixi, oqim bilan javob, fayl biriktirish (hafta 8)                                         |
| AI vazifalar       | Admin, rahbar | AI agentlari vazifalari, tasdiqlash yoki rad etish (hafta 8)                                           |
| Rollar va huquqlar | Admin         | Rol va bo'limlar matritsasi (faqat ko'rish)                                                            |

Ma'lumotlar xotirada saqlanadi (mock): server qayta ishga tushsa, boshlang'ich holatga qaytadi, parol almashtirish va yuklangan fayllar ham.

Hujjatga fayl: PDF, Word, Excel, PowerPoint, PNG/JPG, TXT, CSV; 2 MB gacha. Tur kengaytma va fayl boshidagi baytlar bo'yicha serverda tekshiriladi, yuklab olish faqat `attachment` sifatida va hujjatni ko'ra oladiganlarga beriladi.

Ruxsatlar bitta joyda: [`src/lib/auth/roles.ts`](./src/lib/auth/roles.ts). Himoya uch qatlamda: `src/proxy.ts` (har so'rovda), `(app)/layout.tsx` va har sahifada serverda qayta tekshiruv. API ham ruxsatni serverda tekshiradi.

## Skriptlar

| Buyruq               | Vazifa                                 |
| -------------------- | -------------------------------------- |
| `npm run dev`        | Ishlab chiqish serveri                 |
| `npm run build`      | Production build                       |
| `npm run lint`       | ESLint                                 |
| `npm run typecheck`  | TypeScript tekshiruvi                  |
| `npm run check:i18n` | Tarjimalar to'liqligi (uz, ru, en)     |
| `npm run format`     | Prettier                               |
| `npm run test:e2e`   | Playwright E2E (avval `npm run build`) |

E2E uchun bir marta `npx playwright install chromium` kerak. Tayyor Chromium bo'lsa, `PW_CHROMIUM_PATH=/yo'l/chrome` bilan ishga tushirish mumkin. Testlar production serverda (`next start`) ishlaydi. `git commit` oldidan Husky `lint-staged` va `typecheck` ni ishga tushiradi.

## Haqiqiy backend bilan ishlash

Asosiy platforma [CRM backend](https://github.com/ABUBAKR12u/CRM) (FastAPI, ko'p tashkilotli, `/api/v1`) ga ulangan. Brauzer faqat Next.js bilan gaplashadi (BFF); backend tokenlari imzolangan `httpOnly` `aiops_session` cookie'sida turadi va JavaScript'ga ko'rinmaydi.

1. Backend'ni ishga tushiring (`uvicorn app.main:app --port 8000`) va `.env.local` ga yozing:

   ```
   BACKEND_API_URL=http://127.0.0.1:8000/api/v1
   SESSION_SECRET=<kamida 32 belgi>
   ```

   Productionda `BACKEND_API_URL` majburiy. Backend login limiti IP bo'yicha bo'lgani uchun, Next.js backend oldida proxy bo'lsa, `BACKEND_TRUST_PROXY=true` qo'ying (backendning `TRUSTED_PROXIES` ro'yxatiga Next.js serveri manzili ham kiritilgan bo'lishi kerak).

2. Backend test hisoblari: `admin@aiops.uz` / `Admin#2026` (AI Ops), `admin@beta.uz` / `Admin#2026` (Beta Savdo).

| Funksiya            | Qanday ishlaydi                                                                                                      |
| ------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Login / Logout      | `POST /auth/login`, `POST /auth/logout`; logout backend sessiyasini ham yopadi                                       |
| Profil              | `GET /auth/me` (ism, email, rol, tashkilot), `PATCH /profile/`                                                       |
| Sessiya yangilash   | Access token 15 daqiqa. `proxy.ts` tugashiga 60 soniya qolganda, shuningdek 401 da refresh token bilan yangilaydi    |
| Refresh token       | Bir martalik (rotatsiya). Parallel so'rovlar bitta yangilashga birlashtiriladi (`src/lib/backend/refresh.ts`)        |
| Tashkilotlar        | `/auth/me` ro'yxati, almashtirish: `POST /auth/switch-organization`                                                  |
| Xodimlar, vazifalar | `/members/`, `/tasks/` va boshqalar (`src/lib/backend/services.ts`); tashkilot ma'lumoti backend sessiyasidan keladi |

Backend o'chiq bo'lsa foydalanuvchi tizimdan chiqarilmaydi: sahifa `503 unavailable` xabarini ko'rsatadi.

**Hali mock bo'lib qolganlar:** Hujjatlar moduli (backendda fayl yuklash yo'q), AI Markaz (xotirada, tashkilot+foydalanuvchi bo'yicha ajratilgan), parolni tiklash (`forgot-password`/`reset-password`) va taklifni qabul qilish sahifasi.

E2E testlar backendni talab qiladi (`e2e/global-setup.ts` backenddagi test ma'lumotlarini tekshiradi/tayyorlaydi); `BACKEND_API_URL` bilan ko'rsating.

## Keyingi qadamlar

1. Parolni tiklash va taklifni qabul qilish (`/auth/forgot-password`, `/auth/reset-password`, `/invitations/accept`) ni backendga ulash.
2. Hujjatlar uchun backendda fayl saqlash API'si paydo bo'lganda mock'ni almashtirish.
3. Production'da backend manzilini Vercel muhit o'zgaruvchisi sifatida (`BACKEND_API_URL`) kiriting va markaziy (Redis) limitdan foydalaning.
