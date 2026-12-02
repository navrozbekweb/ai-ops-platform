# Hafta 9: yakuniy tekshiruv

## Qilingan ishlar

- 30.11 `npm audit`: 0 ta zaiflik (ishlab chiqarish va dev bog'liqliklari).
- 30.11 Kodda xavfli andozalar qidirildi (`innerHTML`, `eval`, `console.log`): faqat tema skripti uchun bitta o'zgarmas `dangerouslySetInnerHTML` bor, foydalanuvchi matni hech qachon unga tushmaydi.
- 30.11 Xavfsizlik sarlavhalari kengaytirildi: `Strict-Transport-Security`, `Content-Security-Policy` (`frame-ancestors`, `base-uri`, `form-action`, `object-src`). To'liq CSP qo'yilmadi: Ant Design va tema skripti inline ishlatadi.
- 30.11 Topilgan kamchilik: `FASTAPI_BACKEND_URL` sozlanganda `/api/v1/*` proksisi yozuvchi so'rovlarda `Origin` tekshirmasdi. Endi begona saytdan kelgan POST/PATCH/PUT/DELETE 403 oladi, o'z saytidan kelgani o'tadi (soxta backend bilan qo'lda tekshirildi).
- 30.11 Backendchi qo'llanmasiga yozildi: proksi kirishni o'zi tekshirmaydi, FastAPI sessiyani o'zi tekshirishi shart.
- 30.11 To'liq E2E to'plam: 144 ta test o'tdi.

## Ko'rinish

Bu hafta ko'rinadigan o'zgarish yo'q: ish xavfsizlik sarlavhalari va proksi orqali yozuvlarda CSRF himoyasi bo'yicha edi, shuning uchun rasm qo'shilmadi.

## Muammolar

- To'liq CSP (`script-src`) hozircha yo'q.
- Production'da `MOCK_AUTH_ENABLED=true`: demo hisoblar bilan kirish ochiq.

## Yechim

- CSP'ni nonce bilan qat'iylashtirish backend ulangach alohida ish bo'ladi.
- Haqiqiy ma'lumotga o'tishdan oldin `MOCK_AUTH_ENABLED` ni o'chirish (qo'llanmada yozilgan).
