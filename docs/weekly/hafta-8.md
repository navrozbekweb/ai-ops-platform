# Hafta 8: AI Command Center moduli

## Qilingan ishlar

- 29.11 Alohida tayyorlangan AI Command Center moduli (zip) loyihaga qo'shildi: `src/features/command-center`. Yangi bo'limlar: **AI Markaz** (hamma rol) va **AI vazifalar** (admin, rahbar).
- 29.11 Modul dizayni bizning dizayn tokenlariga o'tkazildi (rang, Light/Dark): navy/oltin ranglar o'rniga panelning o'zining ranglari; kod bloki har ikkala rejimda to'q.
- 29.11 `/api/v1/*` mock backend: suhbatlar (har foydalanuvchiga alohida), SSE oqimli javob, fayl biriktirish (TXT/CSV mazmuni AI'ga o'qiladi), AI vazifalarni tasdiqlash/rad etish (audit jurnaliga yoziladi). Javoblar AI uchun mavjud `src/lib/ai` (Claude yoki namunaviy rejim) orqali.
- 29.11 `FASTAPI_BACKEND_URL` sozlansa, `/api/v1/*` o'sha FastAPI backendga proksi bo'ladi (modulning asl rejimi); sozlanmasa mock ishlaydi.
- 29.11 Chiqishda (logout) brauzerdagi AI suhbat keshi tozalanadi: umumiy kompyuterda keyingi foydalanuvchi ko'rmaydi.
- 29.11 10 ta yangi E2E test (jami 144 ta): interfeys, 401/403/404, boshqa foydalanuvchi suhbati va fayli, SSE, fayl rad etish, XSS (HTML va `javascript:` havola), tasdiqlash qoidalari. Eski testlar yangi bo'limlarga moslandi.

## Zip'dan nima olindi va nima olinmadi

- Olindi: chat sahifasi, AI vazifalar sahifasi, xavfsiz Markdown, API klient, fayl tekshiruvi, tarjimalar (uz, ru, en), BFF proksi.
- Olinmadi: modulning o'z `PlatformShell`, Bosh sahifa (Overview) va Sozlamalar sahifalari: panelda ularning o'zi bor. Vite/Express qoldiqlari, `public/assets/aistudio` va modulning o'z testlari (vitest) ham kiritilmadi.

## Ko'rinish

> Rasmlar ilovaning hozirgi versiyasidan 02.12 kuni olingan, shuning uchun oldingi haftalar rasmlarida keyinroq qo'shilgan menyu bandlari ham ko'rinishi mumkin.

![AI Markaz](./img/h8-ai-markaz.png)
_AI Markaz_

![AI vazifalar boshqaruvi](./img/h8-ai-vazifalar.png)
_AI vazifalar boshqaruvi_

![AI Markaz telefonda (Dark)](./img/h8-ai-markaz-telefon-tungi.png)
_AI Markaz telefonda (Dark)_

## Muammolar

- Modul Frontend 1'dan alohida yozilgan: o'z i18n tizimi (`TRANSLATIONS`), o'z API klienti va boshqa dizayni bor.
- Modul xatosi: yangi suhbat yaratilganda server javobi mahalliy (hali yozilgan) xabarlarni o'chirib yuborardi, shuning uchun birinchi xabar ekrandan yo'qolardi.
- Fayl hajmi: modulda 10 MB edi, Vercel serverless so'rovi taxminan 4,5 MB bilan cheklangan.

## Yechim

- Modul o'z tarjimalarini saqlab qoldi (til kodlari bilan bir xil: uz, ru, en), panel matnlari esa `next-intl` da. Ikki tizimni birlashtirish keyingi ish.
- Suhbat yaratish javobi endi mahalliy sarlavha va xabarlarni saqlab qoladi (moduldagi tuzatish).
- Fayl chegarasi 4 MB qilindi (interfeys matnlari va server tekshiruvi bir xil); haqiqiy backendda obyekt ombori bilan oshirilishi mumkin.

## Cheklovlar

- Suhbatlar, fayllar va AI vazifalar xotirada: server qayta ishga tushsa yo'qoladi.
- "Oqim" mock'da tayyor javobni bo'laklab yuboradi; haqiqiy token oqimi FastAPI backendda bo'ladi.
- AI vazifalar namunaviy ma'lumot (o'zbek tilida); haqiqiy agentlar backendda yaratiladi.
