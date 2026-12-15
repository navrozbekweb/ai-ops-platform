import { emptyDb, nextId, nextNumber, type BizDb } from "./db";
import {
  lineTotal,
  type Customer,
  type LineItem,
  type Order,
  type Product,
  type Quote,
} from "./types";

/** Bugundan `offset` kun oldin (manfiy bo'lsa keyin), YYYY-MM-DD. */
const day = (offset: number): string =>
  new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const at = (offset: number, hour = 10): string => {
  const date = new Date(Date.now() + offset * 86_400_000);
  date.setUTCHours(hour, 0, 0, 0);
  return date.toISOString();
};

type Owner = { email: string; name: string };
const AZIZA: Owner = { email: "admin@aiops.uz", name: "Aziza Karimova" };
const JASUR: Owner = { email: "manager@aiops.uz", name: "Jasur Toshmatov" };
const DILNOZA: Owner = { email: "employee@aiops.uz", name: "Dilnoza Rahimova" };
const BEKZOD: Owner = { email: "bekzod@aiops.uz", name: "Bekzod Aliyev" };
const BOBUR: Owner = { email: "admin@beta.uz", name: "Bobur Qodirov" };

const own = (o: Owner) => ({ ownerEmail: o.email, ownerName: o.name });

function addCustomer(
  db: BizDb,
  c: Partial<Customer> & { name: string; owner: Owner },
  age: number,
): Customer {
  const row: Customer = {
    id: nextId(db, "c"),
    name: c.name,
    type: c.type ?? "company",
    contactPerson: c.contactPerson ?? "",
    phone: c.phone ?? "",
    email: c.email ?? "",
    city: c.city ?? "Toshkent",
    status: c.status ?? "active",
    source: c.source ?? "web",
    notes: c.notes ?? "",
    createdAt: at(-age),
    ...own(c.owner),
  };
  db.customers.push(row);
  return row;
}

function addProduct(
  db: BizDb,
  sku: string,
  name: string,
  category: string,
  unit: Product["unit"],
  price: number,
  stock: number,
): Product {
  const row: Product = {
    id: nextId(db, "p"),
    sku,
    name,
    category,
    unit,
    price,
    stock,
    active: true,
  };
  db.products.push(row);
  return row;
}

const items = (picks: [Product, number][]): LineItem[] =>
  picks.map(([p, qty]) => ({ productId: p.id, name: p.name, qty, price: p.price }));

function addQuote(
  db: BizDb,
  customer: Customer,
  picks: [Product, number][],
  discount: number,
  status: Quote["status"],
  owner: Owner,
  age: number,
) {
  const lines = items(picks);
  db.quotes.push({
    id: nextId(db, "q"),
    number: nextNumber(db, "QT"),
    customerId: customer.id,
    customerName: customer.name,
    items: lines,
    discount,
    status,
    validUntil: day(30 - age),
    total: lineTotal(lines, discount),
    createdAt: at(-age),
    ...own(owner),
  });
}

function addOrder(
  db: BizDb,
  customer: Customer,
  picks: [Product, number][],
  status: Order["status"],
  owner: Owner,
  age: number,
  quoteNumber = "",
) {
  const lines = items(picks);
  db.orders.push({
    id: nextId(db, "o"),
    number: nextNumber(db, "ORD"),
    customerId: customer.id,
    customerName: customer.name,
    items: lines,
    status,
    total: lineTotal(lines),
    quoteNumber,
    dueDate: day(14 - age),
    createdAt: at(-age),
    ...own(owner),
  });
}

function seedAiOps(): BizDb {
  const db = emptyDb();
  const orient = addCustomer(
    db,
    {
      name: "Orient Savdo MChJ",
      contactPerson: "Rustam Ergashev",
      phone: "+998 90 123 45 67",
      email: "rustam@orient.uz",
      source: "referral",
      owner: JASUR,
      notes: "Doimiy mijoz, oylik buyurtma beradi.",
    },
    170,
  );
  const navoiy = addCustomer(
    db,
    {
      name: "Navoiy Tekstil",
      contactPerson: "Gulnora Saidova",
      phone: "+998 93 555 12 12",
      email: "info@navoiytekstil.uz",
      status: "vip",
      city: "Navoiy",
      source: "event",
      owner: JASUR,
    },
    150,
  );
  const sardor = addCustomer(
    db,
    {
      name: "Sardor Yusupov",
      type: "person",
      phone: "+998 91 777 00 11",
      status: "prospect",
      source: "web",
      owner: DILNOZA,
    },
    20,
  );
  const silk = addCustomer(
    db,
    {
      name: "Silk Road Logistics",
      contactPerson: "Anvar Qosimov",
      phone: "+998 71 200 30 40",
      email: "anvar@silkroad.uz",
      source: "ads",
      owner: BEKZOD,
    },
    110,
  );
  const malika = addCustomer(
    db,
    {
      name: "Malika Rahimova",
      type: "person",
      phone: "+998 97 400 20 20",
      email: "malika.r@mail.uz",
      source: "event",
      owner: DILNOZA,
    },
    60,
  );
  const fargona = addCustomer(
    db,
    {
      name: "Farg'ona Agro",
      contactPerson: "Olim Hamidov",
      phone: "+998 73 244 11 22",
      city: "Farg'ona",
      status: "prospect",
      source: "cold",
      owner: BEKZOD,
    },
    12,
  );
  const buxoro = addCustomer(
    db,
    {
      name: "Buxoro Mebel",
      contactPerson: "Dilshod Raxmatov",
      phone: "+998 65 221 00 99",
      city: "Buxoro",
      owner: JASUR,
      source: "referral",
    },
    130,
  );
  const samarqand = addCustomer(
    db,
    {
      name: "Samarqand Plastik",
      contactPerson: "Zafar Nurmatov",
      phone: "+998 66 233 45 45",
      email: "zafar@splastik.uz",
      status: "vip",
      city: "Samarqand",
      source: "referral",
      owner: AZIZA,
    },
    175,
  );
  addCustomer(
    db,
    {
      name: "Andijon Oziq-ovqat",
      contactPerson: "Kamola Ismoilova",
      phone: "+998 74 222 33 77",
      city: "Andijon",
      status: "inactive",
      source: "ads",
      owner: DILNOZA,
    },
    160,
  );
  const timur = addCustomer(
    db,
    {
      name: "Timur Karimov",
      type: "person",
      phone: "+998 90 909 09 09",
      status: "prospect",
      source: "web",
      owner: DILNOZA,
    },
    6,
  );
  const namangan = addCustomer(
    db,
    {
      name: "Namangan Qurilish",
      contactPerson: "Jamshid Aliyev",
      phone: "+998 69 227 14 14",
      city: "Namangan",
      owner: BEKZOD,
      source: "cold",
    },
    90,
  );
  const xorazm = addCustomer(
    db,
    {
      name: "Xorazm Paxta",
      contactPerson: "Sherzod Matkarimov",
      phone: "+998 62 224 80 80",
      city: "Urganch",
      status: "prospect",
      source: "event",
      owner: JASUR,
    },
    30,
  );

  const desk = addProduct(db, "OFC-DESK-01", "Ofis stoli", "Mebel", "pcs", 1_450_000, 42);
  const chair = addProduct(
    db,
    "OFC-CHR-02",
    "Ofis kreslosi",
    "Mebel",
    "pcs",
    890_000,
    65,
  );
  const pipe = addProduct(
    db,
    "PLS-PIP-50",
    "Plastik quvur 50 mm",
    "Qurilish",
    "m",
    18_500,
    3200,
  );
  const box = addProduct(
    db,
    "PKG-BOX-10",
    "Qadoqlash qutisi",
    "Qadoqlash",
    "box",
    7_200,
    1800,
  );
  const fabric = addProduct(
    db,
    "TXT-CTN-01",
    "Paxta mato",
    "To'qimachilik",
    "m",
    42_000,
    980,
  );
  const board = addProduct(
    db,
    "WOD-BRD-20",
    "Yog'och taxta 20 mm",
    "Qurilish",
    "pcs",
    135_000,
    410,
  );
  const profile = addProduct(
    db,
    "MTL-PRF-40",
    "Metall profil",
    "Qurilish",
    "m",
    28_000,
    1500,
  );
  const paint = addProduct(
    db,
    "PNT-WHT-10",
    "Bo'yoq (oq, 10 l)",
    "Qurilish",
    "pcs",
    310_000,
    75,
  );
  const lamp = addProduct(
    db,
    "ELC-LED-12",
    "LED lampa 12 W",
    "Elektr",
    "pcs",
    24_000,
    600,
  );
  db.products.push({
    id: nextId(db, "p"),
    sku: "ELC-CBL-25",
    name: "Elektr kabeli 2.5 mm",
    category: "Elektr",
    unit: "m",
    price: 9_800,
    stock: 0,
    active: false,
  });

  type L = [string, Customer, string, number, number, number | null, string, Owner];
  // [sarlavha, mijoz, bosqich, summa, kutilgan yopilish(kun), yopilgan(kun oldin), sabab, egasi]
  const leads: L[] = [
    ["Ofis mebellari to'plami", orient, "negotiation", 38_000_000, 10, null, "", JASUR],
    ["Yillik mato shartnomasi", navoiy, "proposal", 120_000_000, 25, null, "", JASUR],
    ["Uy jihozlari buyurtmasi", sardor, "new", 6_500_000, 30, null, "", DILNOZA],
    ["Logistika qutilari", silk, "contacted", 24_000_000, 18, null, "", BEKZOD],
    ["Quvur ta'minoti", samarqand, "negotiation", 76_000_000, 7, null, "", AZIZA],
    ["Agro qadoqlash", fargona, "new", 15_000_000, 40, null, "", BEKZOD],
    ["Mebel partiyasi", buxoro, "proposal", 52_000_000, 21, null, "", JASUR],
    ["Qurilish materiallari", namangan, "contacted", 33_000_000, 28, null, "", BEKZOD],
    ["Oylik buyurtma (noyabr)", orient, "won", 41_000_000, -35, 35, "", JASUR],
    ["Mato partiyasi", navoiy, "won", 98_000_000, -70, 70, "", JASUR],
    ["Quvur (sentabr)", samarqand, "won", 64_000_000, -100, 100, "", AZIZA],
    ["LED yoritish", malika, "won", 8_900_000, -20, 20, "", DILNOZA],
    ["Mebel (avgust)", buxoro, "won", 47_000_000, -130, 130, "", JASUR],
    [
      "Katta tender",
      xorazm,
      "lost",
      150_000_000,
      -45,
      45,
      "Narx raqobatchidan baland",
      JASUR,
    ],
    [
      "Kichik buyurtma",
      timur,
      "lost",
      3_000_000,
      -15,
      15,
      "Mijoz javob bermadi",
      DILNOZA,
    ],
    ["Bo'yoq va profil", silk, "won", 29_000_000, -160, 160, "", BEKZOD],
  ];
  for (const [title, customer, stage, amount, close, closed, reason, owner] of leads) {
    db.leads.push({
      id: nextId(db, "l"),
      title,
      customerId: customer.id,
      customerName: customer.name,
      stage: stage as never,
      amount,
      expectedClose: day(close),
      createdAt: at(-(closed ?? 20) - 14),
      closedAt: closed === null ? null : at(-closed),
      lostReason: reason,
      ...own(owner),
    });
  }

  const log: [Customer, "call" | "meeting" | "email" | "note", string, number, Owner][] =
    [
      [orient, "call", "Narx bo'yicha bog'landik, 5% chegirma so'radi.", 9, JASUR],
      [orient, "meeting", "Ofisida uchrashuv: namuna mebellar ko'rsatildi.", 4, JASUR],
      [orient, "email", "Tijoriy taklif yuborildi (QT-0001).", 2, JASUR],
      [navoiy, "call", "Yillik shartnoma shartlari muhokama qilindi.", 6, JASUR],
      [navoiy, "email", "Mato namunalari va narx jadvali yuborildi.", 3, JASUR],
      [
        sardor,
        "note",
        "Saytdan so'rov qoldirgan, ertaga qo'ng'iroq qilish kerak.",
        1,
        DILNOZA,
      ],
      [silk, "call", "Qutilar hajmi bo'yicha aniqlik kiritildi.", 5, BEKZOD],
      [silk, "meeting", "Ombor ko'rigi o'tkazildi.", 12, BEKZOD],
      [
        samarqand,
        "meeting",
        "Quvur ta'minoti shartlari: yetkazib berish 10 kun.",
        3,
        AZIZA,
      ],
      [samarqand, "call", "Shartnoma loyihasi yuborildi.", 1, AZIZA],
      [malika, "email", "Buyurtma tasdiqlandi, rahmat xati yuborildi.", 20, DILNOZA],
      [fargona, "note", "Ko'rgazmada tanishdik, qadoqlash qiziqtirdi.", 8, BEKZOD],
      [buxoro, "call", "Mebel partiyasi muddati so'raldi.", 5, JASUR],
      [namangan, "email", "Qurilish materiallari narxnomasi yuborildi.", 7, BEKZOD],
      [timur, "call", "Telefon ko'tarmadi, qayta urinish.", 2, DILNOZA],
      [xorazm, "meeting", "Tender bo'yicha uchrashuv: narxga e'tiroz.", 46, JASUR],
    ];
  for (const [customer, kind, summary, ago, author] of log) {
    db.interactions.push({
      id: nextId(db, "i"),
      customerId: customer.id,
      kind,
      summary,
      at: at(-ago, 9 + (ago % 8)),
      authorEmail: author.email,
      authorName: author.name,
    });
  }

  addQuote(
    db,
    orient,
    [
      [desk, 20],
      [chair, 20],
    ],
    5,
    "sent",
    JASUR,
    2,
  );
  addQuote(db, navoiy, [[fabric, 2000]], 8, "draft", JASUR, 3);
  addQuote(db, samarqand, [[pipe, 4000]], 0, "accepted", AZIZA, 9);
  addQuote(
    db,
    buxoro,
    [
      [board, 120],
      [paint, 20],
    ],
    3,
    "sent",
    JASUR,
    5,
  );
  addQuote(db, xorazm, [[fabric, 5000]], 0, "rejected", JASUR, 50);

  addOrder(
    db,
    orient,
    [
      [desk, 12],
      [chair, 12],
    ],
    "delivered",
    JASUR,
    40,
    "",
  );
  addOrder(db, samarqand, [[pipe, 4000]], "in_production", AZIZA, 6, "QT-0003");
  addOrder(db, navoiy, [[fabric, 1500]], "shipped", JASUR, 12);
  addOrder(db, malika, [[lamp, 120]], "confirmed", DILNOZA, 3);
  addOrder(
    db,
    silk,
    [
      [box, 3000],
      [profile, 400],
    ],
    "new",
    BEKZOD,
    1,
  );
  addOrder(db, buxoro, [[board, 80]], "cancelled", JASUR, 25);
  addOrder(
    db,
    namangan,
    [
      [profile, 900],
      [paint, 15],
    ],
    "delivered",
    BEKZOD,
    55,
  );

  type S = [string, string, string, string, string, number, "active" | "inactive"];
  const suppliers: S[] = [
    [
      "Toshkent Plastik Zavodi",
      "Akmal Rustamov",
      "+998 71 111 22 33",
      "sales@tplastik.uz",
      "Plastik",
      5,
      "active",
    ],
    [
      "Sirdaryo Paxta",
      "Nodira Yusupova",
      "+998 67 222 11 00",
      "info@sirpaxta.uz",
      "Xomashyo",
      4,
      "active",
    ],
    [
      "Metall Trade",
      "Bahrom Qodirov",
      "+998 90 330 44 55",
      "bahrom@metalltrade.uz",
      "Metall",
      4,
      "active",
    ],
    ["Qadoq Servis", "Sevara Aliyeva", "+998 93 400 66 77", "", "Qadoqlash", 3, "active"],
    [
      "Elektro Import",
      "Rahim Tursunov",
      "+998 97 500 12 12",
      "rahim@elektroimport.uz",
      "Elektr",
      2,
      "inactive",
    ],
    [
      "Yog'och Invest",
      "Hasan Ergashev",
      "+998 91 600 90 90",
      "hasan@yochoch.uz",
      "Yog'och",
      5,
      "active",
    ],
  ];
  for (const [name, contact, phone, email, category, rating, status] of suppliers) {
    db.suppliers.push({
      id: nextId(db, "s"),
      name,
      contactPerson: contact,
      phone,
      email,
      category,
      rating,
      status,
    });
  }

  type P = [
    string,
    number,
    number,
    "pcs" | "kg" | "m" | "l" | "box",
    number,
    number,
    "draft" | "pending" | "approved" | "ordered" | "received" | "rejected",
    string,
    Owner,
  ];
  // [nom, yetkazuvchi indeksi, miqdor, birlik, taxminiy summa, kerak (kun), holat, izoh, so'rovchi]
  const purchases: P[] = [
    [
      "Plastik granulalar",
      0,
      2000,
      "kg",
      36_000_000,
      10,
      "pending",
      "Quvur ishlab chiqarish uchun.",
      JASUR,
    ],
    ["Paxta tolasi", 1, 5000, "kg", 85_000_000, 20, "approved", "", JASUR],
    [
      "Metall list 2 mm",
      2,
      300,
      "pcs",
      54_000_000,
      15,
      "ordered",
      "Yetkazish 7 kun.",
      AZIZA,
    ],
    ["Karton qutilar", 3, 10_000, "pcs", 22_000_000, 8, "received", "", BEKZOD],
    [
      "Elektr kabeli",
      4,
      1500,
      "m",
      14_700_000,
      12,
      "rejected",
      "Yetkazuvchi faol emas.",
      BEKZOD,
    ],
    ["Yog'och taxta", 5, 600, "pcs", 72_000_000, 30, "draft", "", JASUR],
    ["Bo'yoq tarkibi", 0, 200, "l", 9_000_000, 18, "pending", "", DILNOZA],
  ];
  purchases.forEach(
    ([title, s, quantity, unit, cost, need, status, note, requester], index) => {
      db.purchases.push({
        id: nextId(db, "pr"),
        number: nextNumber(db, "PR"),
        title,
        supplierId: db.suppliers[s]!.id,
        supplierName: db.suppliers[s]!.name,
        quantity,
        unit,
        estimatedCost: cost,
        neededBy: day(need),
        status,
        note,
        requesterEmail: requester.email,
        requesterName: requester.name,
        createdAt: at(-(index + 1) * 3),
      });
    },
  );

  const shops: [string, string, number, number, "running" | "idle" | "maintenance"][] = [
    ["Plastik quvur sexi", "Ulug'bek Sodiqov", 500, 86, "running"],
    ["Mebel sexi", "Farhod Normatov", 40, 72, "running"],
    ["To'qimachilik sexi", "Dildora Azimova", 800, 35, "running"],
    ["Qadoqlash sexi", "Behzod Tojiyev", 1200, 0, "maintenance"],
  ];
  for (const [name, head, capacity, load, status] of shops) {
    db.workshops.push({ id: nextId(db, "w"), name, head, capacity, load, status });
  }

  type PO = [
    string,
    string,
    number,
    number,
    number,
    number,
    "queued" | "in_progress" | "done" | "delayed",
    number,
  ];
  // [mahsulot, buyurtma, miqdor, tayyor, brak, sex indeksi, holat, muddat(kun)]
  const production: PO[] = [
    ["Plastik quvur 50 mm", "ORD-0002", 4000, 2600, 52, 0, "in_progress", 5],
    ["Ofis stoli", "ORD-0001", 12, 12, 0, 1, "done", -30],
    ["Ofis kreslosi", "ORD-0001", 12, 12, 1, 1, "done", -30],
    ["Paxta mato", "ORD-0003", 1500, 1500, 18, 2, "done", -8],
    ["Paxta mato", "", 3000, 900, 21, 2, "in_progress", 14],
    ["Yog'och taxta 20 mm", "", 80, 20, 2, 1, "delayed", -3],
    ["Qadoqlash qutisi", "ORD-0005", 3000, 0, 0, 3, "queued", 9],
    ["Plastik quvur 32 mm", "", 2500, 2500, 25, 0, "done", -12],
  ];
  production.forEach(([product, order, quantity, produced, defects, w, status, due]) => {
    db.production.push({
      id: nextId(db, "po"),
      number: nextNumber(db, "PO"),
      orderNumber: order,
      product,
      quantity,
      produced,
      defects,
      workshopId: db.workshops[w]!.id,
      workshopName: db.workshops[w]!.name,
      status,
      due: day(due),
    });
  });
  return db;
}

function seedBeta(): BizDb {
  const db = emptyDb();
  const oasis = addCustomer(
    db,
    {
      name: "Oasis Market",
      contactPerson: "Laylo Yusupova",
      phone: "+998 90 800 10 10",
      email: "laylo@oasis.uz",
      source: "referral",
      owner: BOBUR,
    },
    80,
  );
  const baraka = addCustomer(
    db,
    {
      name: "Baraka Do'koni",
      contactPerson: "Murod Tursunov",
      phone: "+998 91 811 22 33",
      status: "prospect",
      city: "Qo'qon",
      source: "cold",
      owner: BOBUR,
    },
    10,
  );
  const rice = addProduct(
    db,
    "RIC-25-KG",
    "Guruch (25 kg qop)",
    "Oziq-ovqat",
    "box",
    380_000,
    240,
  );
  const oil = addProduct(
    db,
    "OIL-5-L",
    "O'simlik moyi 5 l",
    "Oziq-ovqat",
    "pcs",
    95_000,
    520,
  );
  addProduct(db, "SGR-50-KG", "Shakar (50 kg)", "Oziq-ovqat", "box", 560_000, 90);
  db.leads.push(
    {
      id: nextId(db, "l"),
      title: "Haftalik yetkazib berish",
      customerId: oasis.id,
      customerName: oasis.name,
      stage: "negotiation",
      amount: 18_000_000,
      expectedClose: day(9),
      createdAt: at(-12),
      closedAt: null,
      lostReason: "",
      ...own(BOBUR),
    },
    {
      id: nextId(db, "l"),
      title: "Birinchi partiya",
      customerId: baraka.id,
      customerName: baraka.name,
      stage: "new",
      amount: 4_200_000,
      expectedClose: day(20),
      createdAt: at(-3),
      closedAt: null,
      lostReason: "",
      ...own(BOBUR),
    },
  );
  db.interactions.push({
    id: nextId(db, "i"),
    customerId: oasis.id,
    kind: "call",
    summary: "Haftalik hajm va to'lov shartlari kelishildi.",
    at: at(-2),
    authorEmail: BOBUR.email,
    authorName: BOBUR.name,
  });
  addOrder(
    db,
    oasis,
    [
      [rice, 20],
      [oil, 40],
    ],
    "confirmed",
    BOBUR,
    4,
  );
  db.suppliers.push({
    id: nextId(db, "s"),
    name: "Agro Don",
    contactPerson: "Karim Aliyev",
    phone: "+998 93 700 00 11",
    email: "",
    category: "Don mahsulotlari",
    rating: 4,
    status: "active",
  });
  db.workshops.push({
    id: nextId(db, "w"),
    name: "Qadoqlash punkti",
    head: "Nigora Sobirova",
    capacity: 300,
    load: 40,
    status: "running",
  });
  return db;
}

/** Namuna ma'lumotli tashkilotlar (slug bo'yicha); boshqa tashkilotlar bo'sh boshlanadi. */
export function seedFor(slug: string): BizDb {
  if (slug === "ai-ops") return seedAiOps();
  if (slug === "beta-savdo") return seedBeta();
  return emptyDb();
}
