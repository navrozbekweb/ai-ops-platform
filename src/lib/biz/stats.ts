import {
  LEAD_STAGES,
  OPEN_STAGES,
  type Customer,
  type Lead,
  type LeadStage,
  type Order,
  type OrderStatus,
  type ProductionOrder,
  type ProductionStatus,
  type Workshop,
} from "./types";

export type SalesStats = {
  wonAmount: number;
  wonCount: number;
  lostCount: number;
  /** Yutilgan / (yutilgan + yo'qotilgan), foizda; hali yopilgan lead bo'lmasa null. */
  winRate: number | null;
  openAmount: number;
  openCount: number;
  avgDeal: number;
  /** Oxirgi 6 oy: yutilgan leadlar summasi, `key` = YYYY-MM. */
  months: { key: string; amount: number; count: number }[];
  stages: { stage: LeadStage; count: number; amount: number }[];
  topCustomers: { customerId: string; name: string; amount: number; count: number }[];
  owners: {
    email: string;
    name: string;
    won: number;
    wonCount: number;
    open: number;
    winRate: number | null;
  }[];
  orders: {
    count: number;
    revenue: number;
    byStatus: Record<OrderStatus, number>;
  };
};

const monthKey = (date: Date) => date.toISOString().slice(0, 7);

/** Ko'rinadigan (ruxsat berilgan) leadlar va buyurtmalar bo'yicha savdo statistikasi. */
export function salesStats(
  leads: Lead[],
  orders: Order[],
  customers: Customer[],
  now = new Date(),
): SalesStats {
  const won = leads.filter((l) => l.stage === "won");
  const lost = leads.filter((l) => l.stage === "lost");
  const open = leads.filter((l) => (OPEN_STAGES as readonly string[]).includes(l.stage));
  const sum = (rows: { amount: number }[]) => rows.reduce((t, r) => t + r.amount, 0);

  const months: SalesStats["months"] = [];
  for (let back = 5; back >= 0; back -= 1) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1));
    const key = monthKey(date);
    const inMonth = won.filter((l) => l.closedAt?.startsWith(key));
    months.push({ key, amount: sum(inMonth), count: inMonth.length });
  }

  const byCustomer = new Map<string, { amount: number; count: number }>();
  for (const lead of won) {
    const entry = byCustomer.get(lead.customerId) ?? { amount: 0, count: 0 };
    entry.amount += lead.amount;
    entry.count += 1;
    byCustomer.set(lead.customerId, entry);
  }
  const topCustomers = [...byCustomer.entries()]
    .map(([customerId, v]) => ({
      customerId,
      name: customers.find((c) => c.id === customerId)?.name ?? "-",
      ...v,
    }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  const ownerMap = new Map<string, SalesStats["owners"][number]>();
  for (const lead of leads) {
    const entry = ownerMap.get(lead.ownerEmail) ?? {
      email: lead.ownerEmail,
      name: lead.ownerName,
      won: 0,
      wonCount: 0,
      open: 0,
      winRate: null,
    };
    if (lead.stage === "won") {
      entry.won += lead.amount;
      entry.wonCount += 1;
    } else if (lead.stage !== "lost") entry.open += lead.amount;
    ownerMap.set(lead.ownerEmail, entry);
  }
  const owners = [...ownerMap.values()].map((entry) => {
    const lostCount = lost.filter((l) => l.ownerEmail === entry.email).length;
    const closed = entry.wonCount + lostCount;
    return {
      ...entry,
      winRate: closed ? Math.round((entry.wonCount / closed) * 100) : null,
    };
  });
  owners.sort((a, b) => b.won - a.won);

  const live = orders.filter((o) => o.status !== "cancelled");
  const byStatus = {
    new: 0,
    confirmed: 0,
    in_production: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
  } satisfies Record<OrderStatus, number>;
  for (const order of orders) byStatus[order.status] += 1;

  const closed = won.length + lost.length;
  return {
    wonAmount: sum(won),
    wonCount: won.length,
    lostCount: lost.length,
    winRate: closed ? Math.round((won.length / closed) * 100) : null,
    openAmount: sum(open),
    openCount: open.length,
    avgDeal: won.length ? Math.round(sum(won) / won.length) : 0,
    months,
    stages: LEAD_STAGES.map((stage) => {
      const rows = leads.filter((l) => l.stage === stage);
      return { stage, count: rows.length, amount: sum(rows) };
    }),
    topCustomers,
    owners,
    orders: {
      count: orders.length,
      revenue: live.reduce((t, o) => t + o.total, 0),
      byStatus,
    },
  };
}

export type ProductionStats = {
  plannedQty: number;
  producedQty: number;
  defectQty: number;
  /** Ishlab chiqarilgan / reja, foizda (butun); reja bo'lmasa null. */
  completion: number | null;
  /** Brak / ishlab chiqarilgan, foizda (bitta kasr); hali ishlab chiqarilmagan bo'lsa null. */
  defectRate: number | null;
  /** Navbatda va jarayonda. */
  activeCount: number;
  /** Kechikkan holatida yoki muddati o'tib bitmagan. */
  lateCount: number;
  byStatus: Record<ProductionStatus, number>;
  /** Ta'mirda bo'lmagan sexlar o'rtacha yuklamasi, foizda. */
  avgLoad: number | null;
  workshops: { id: string; active: number; planned: number; produced: number }[];
};

/** Ishlab chiqarish KPI: reja bajarilishi, brak, kechikishlar va sexlar yuklamasi. */
export function productionStats(
  workshops: Workshop[],
  production: ProductionOrder[],
  today: string,
): ProductionStats {
  const sum = (pick: (p: ProductionOrder) => number) =>
    production.reduce((total, p) => total + pick(p), 0);
  const plannedQty = sum((p) => p.quantity);
  const producedQty = sum((p) => p.produced);
  const defectQty = sum((p) => p.defects);

  const byStatus = { queued: 0, in_progress: 0, done: 0, delayed: 0 } as Record<
    ProductionStatus,
    number
  >;
  for (const p of production) byStatus[p.status] += 1;

  const working = workshops.filter((w) => w.status !== "maintenance");
  return {
    plannedQty,
    producedQty,
    defectQty,
    completion: plannedQty > 0 ? Math.round((producedQty / plannedQty) * 100) : null,
    defectRate:
      producedQty > 0 ? Math.round((defectQty / producedQty) * 1000) / 10 : null,
    activeCount: byStatus.queued + byStatus.in_progress,
    lateCount: production.filter(
      (p) => p.status === "delayed" || (p.status !== "done" && p.due < today),
    ).length,
    byStatus,
    avgLoad:
      working.length > 0
        ? Math.round(working.reduce((t, w) => t + w.load, 0) / working.length)
        : null,
    workshops: workshops.map((w) => {
      const own = production.filter((p) => p.workshopId === w.id);
      return {
        id: w.id,
        active: own.filter((p) => p.status === "queued" || p.status === "in_progress")
          .length,
        planned: own.reduce((t, p) => t + p.quantity, 0),
        produced: own.reduce((t, p) => t + p.produced, 0),
      };
    }),
  };
}
