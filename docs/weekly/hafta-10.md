# Hafta 10: profil va umumiy sayqal

## Qilingan ishlar

- 01.12 Hisob menyusidagi til va mavzu tanlagichlari endi o'z o'lchamida (butun kenglikka cho'zilmaydi).
- 01.12 Profil: joriy parol noto'g'ri kiritilsa, uchala parol maydoni tozalanadi, fokus "Joriy parol"ga qaytadi va sababi yoziladi.
- 01.12 Profil sahifasi qayta loyihalandi: avatar va sarlavha kartasi (rol, bo'lim, rahbar), shaxsiy ko'rsatkichlar (ochiq, bajarilgan, kechikkan vazifalar va hujjatlar soni, ularga havola), interfeys sozlamalari (til va mavzu), parol kuchi ko'rsatkichi va talablar ro'yxati, parolni ko'rsatish/yashirish tugmasi.
- 01.12 Hamma sahifalar 3 rol, 3 til, telefon va kompyuter, yorug' va tungi rejimda aylanib chiqildi. Topilgan xatolar tuzatildi:
  - rus tilida "Tahlil" sahifasi telefonda ekrandan chiqib ketardi (grid ustuni kengayardi);
  - xodim AI Markazni ochganda har safar 403 xato so'rovi ketardi (xodim vazifalarni ko'rish huquqiga ega emas);
  - sayt belgisi (favicon) yo'q edi, brauzer 404 olardi;
  - AI Markaz yozish maydonidagi matn telefonda qirqilardi;
  - AI Markaz sarlavhasidagi texnik yozuv ("BFF API faol (/api/v1)") foydalanuvchiga tushunarli matnga almashtirildi;
  - "AI Tasks boshqaruvi" sarlavhasi o'zbekchaga o'tkazildi; AI vazifalar jadvalida telefonda ID ustuni yashirildi.
- 01.12 Yangi E2E testlar: profil (tozalash, kuch ko'rsatkichi, ko'rsatkichlar), menyu o'lchami, sayqal (403, ruscha/inglizcha tahlil, favicon).

## Ko'rinish

> Rasmlar ilovaning hozirgi versiyasidan 02.12 kuni olingan, shuning uchun oldingi haftalar rasmlarida keyinroq qo'shilgan menyu bandlari ham ko'rinishi mumkin.

![Yangi profil sahifasi](./img/h10-profil.png)
_Yangi profil sahifasi_

![Hisob menyusi (til va rejim tanlagichlar)](./img/h10-hisob-menyusi.png)
_Hisob menyusi (til va rejim tanlagichlar)_

![Profil telefonda (Dark)](./img/h10-profil-telefon-tungi.png)
_Profil telefonda (Dark)_

## Muammolar

- Profil sahifasida shaxsiy ko'rsatkichlar bor edi, lekin parol tozalanishi va menyu kengligi qo'lda ko'rinmasdan qolgan edi.

## Yechim

- Hamma sahifalarni skript bilan aylanib chiqish (konsol xatolari, 4xx/5xx javoblar, gorizontal siljish, nomsiz tugmalar) qaytariladigan tekshiruv sifatida ishlatildi.
