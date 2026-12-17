"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { PlusOutlined } from "@ant-design/icons";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { FilterSelect } from "@/components/ui/fields";
import type { Role } from "@/lib/auth/roles";
import { formatDate } from "@/lib/client/api";
import { productionSchema, workshopSchema } from "@/lib/biz/schemas";
import type { ProductionStats } from "@/lib/biz/stats";
import {
  PRODUCTION_STATUSES,
  WORKSHOP_STATUSES,
  type ProductionOrder,
  type Workshop,
} from "@/lib/biz/types";
import { PRODUCTION_TONES, StatusPill, WORKSHOP_TONES } from "./badges";
import { EntityFormModal, type Field } from "./EntityFormModal";
import { Panel } from "./stat-parts";
import { DeleteDialog, RowActions } from "./shared";

type Dialog =
  | { kind: "workshop"; workshop: Workshop | null }
  | { kind: "workshopDelete"; workshop: Workshop }
  | { kind: "order"; order: ProductionOrder | null }
  | { kind: "orderDelete"; order: ProductionOrder }
  | null;

/** Chiziqli ko'rsatkich: ma'no matnda, chiziq ekran o'qish dasturiga progressbar sifatida beriladi. */
function Meter({
  value,
  label,
  tone = "accent",
}: {
  value: number;
  label: string;
  tone?: "accent" | "warning" | "danger";
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const color = { accent: "bg-accent", warning: "bg-warning", danger: "bg-danger" }[tone];
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      className="bg-surface-2 h-2 w-full min-w-16 overflow-hidden rounded-full"
    >
      <div className={`${color} h-full rounded-full`} style={{ width: `${clamped}%` }} />
    </div>
  );
}

export function ProductionView({
  workshops,
  production,
  stats,
  role,
  today,
}: {
  workshops: Workshop[];
  production: ProductionOrder[];
  stats: ProductionStats;
  role: Role;
  today: string;
}) {
  const t = useTranslations("biz.production");
  const tc = useTranslations("biz.common");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [status, setStatus] = useState("all");
  const [shop, setShop] = useState("all");
  const isAdmin = role === "admin";
  const close = () => setDialog(null);

  const rows = useMemo(
    () =>
      production.filter(
        (p) =>
          (status === "all" || p.status === status) &&
          (shop === "all" || p.workshopId === shop),
      ),
    [production, status, shop],
  );
  const filtered = status !== "all" || shop !== "all";
  const shopStat = (id: string) => stats.workshops.find((w) => w.id === id);

  const columns: Column<ProductionOrder>[] = [
    {
      id: "number",
      header: t("orders.columns.order"),
      sortValue: (p) => p.number,
      cell: (p) => (
        <div className="flex min-w-0 flex-col">
          <span className="font-medium">{p.product}</span>
          <span className="text-muted text-xs">
            {p.number}
            {p.orderNumber ? ` · ${p.orderNumber}` : ""}
          </span>
        </div>
      ),
    },
    {
      id: "workshop",
      header: t("orders.columns.workshop"),
      showFrom: "md",
      sortValue: (p) => p.workshopName,
      cell: (p) => p.workshopName,
    },
    {
      id: "progress",
      header: t("orders.columns.progress"),
      sortValue: (p) => (p.quantity ? p.produced / p.quantity : 0),
      cell: (p) => {
        const percent = p.quantity ? Math.round((p.produced / p.quantity) * 100) : 0;
        return (
          <div className="flex min-w-28 flex-col gap-1">
            <span className="text-sm whitespace-nowrap">
              {p.produced} / {p.quantity} ({percent}%)
            </span>
            <Meter value={percent} label={t("orders.progressAria", { name: p.number })} />
          </div>
        );
      },
    },
    {
      id: "defects",
      header: t("orders.columns.defects"),
      showFrom: "lg",
      sortValue: (p) => p.defects,
      cell: (p) => p.defects,
    },
    {
      id: "due",
      header: t("orders.columns.due"),
      showFrom: "lg",
      sortValue: (p) => p.due,
      cell: (p) => (
        <span className="flex flex-col">
          <span className="whitespace-nowrap">{formatDate(p.due)}</span>
          {p.status !== "done" && p.due < today ? (
            <span className="text-danger text-xs">{t("orders.overdue")}</span>
          ) : null}
        </span>
      ),
    },
    {
      id: "status",
      header: t("orders.columns.status"),
      sortValue: (p) => PRODUCTION_STATUSES.indexOf(p.status),
      cell: (p) => (
        <StatusPill namespace="production" value={p.status} tones={PRODUCTION_TONES} />
      ),
    },
    {
      id: "actions",
      header: tc("actions"),
      hiddenHeader: true,
      mobileInline: true,
      cell: (p) => (
        <RowActions
          name={p.number}
          onEdit={() => setDialog({ kind: "order", order: p })}
          onDelete={() => setDialog({ kind: "orderDelete", order: p })}
        />
      ),
    },
  ];

  const orderFields: Field[] = [
    {
      name: "product",
      label: t("orders.form.product"),
      kind: "text",
      required: true,
      full: true,
    },
    {
      name: "orderNumber",
      label: t("orders.form.orderNumber"),
      kind: "text",
      hint: t("orders.form.orderNumberHint"),
    },
    {
      name: "workshopId",
      label: t("orders.form.workshop"),
      kind: "select",
      required: true,
      placeholder: t("orders.form.workshopPlaceholder"),
      options: workshops.map((w) => ({ value: w.id, label: w.name })),
    },
    {
      name: "quantity",
      label: t("orders.form.quantity"),
      kind: "number",
      required: true,
      min: 1,
    },
    {
      name: "produced",
      label: t("orders.form.produced"),
      kind: "number",
      required: true,
      min: 0,
    },
    {
      name: "defects",
      label: t("orders.form.defects"),
      kind: "number",
      required: true,
      min: 0,
    },
    {
      name: "status",
      label: t("orders.form.status"),
      kind: "select",
      required: true,
      options: PRODUCTION_STATUSES.map((v) => ({ value: v, label: t(`status.${v}`) })),
    },
    { name: "due", label: t("orders.form.due"), kind: "date", required: true },
  ];
  const editingOrder = dialog?.kind === "order" ? dialog.order : null;
  const orderInitial = editingOrder
    ? {
        product: editingOrder.product,
        orderNumber: editingOrder.orderNumber,
        workshopId: editingOrder.workshopId,
        quantity: editingOrder.quantity,
        produced: editingOrder.produced,
        defects: editingOrder.defects,
        status: editingOrder.status,
        due: editingOrder.due,
      }
    : {
        product: "",
        orderNumber: "",
        workshopId: "",
        quantity: 1,
        produced: 0,
        defects: 0,
        status: "queued",
        due: "",
      };

  const workshopFields: Field[] = [
    {
      name: "name",
      label: t("workshops.form.name"),
      kind: "text",
      required: true,
      full: true,
    },
    { name: "head", label: t("workshops.form.head"), kind: "text" },
    {
      name: "capacity",
      label: t("workshops.form.capacity"),
      kind: "number",
      required: true,
      min: 1,
    },
    {
      name: "load",
      label: t("workshops.form.load"),
      kind: "number",
      required: true,
      min: 0,
      max: 100,
    },
    {
      name: "status",
      label: t("workshops.form.status"),
      kind: "select",
      required: true,
      options: WORKSHOP_STATUSES.map((v) => ({
        value: v,
        label: t(`workshops.status.${v}`),
      })),
    },
  ];
  const editingShop = dialog?.kind === "workshop" ? dialog.workshop : null;
  const shopInitial = editingShop
    ? {
        name: editingShop.name,
        head: editingShop.head,
        capacity: editingShop.capacity,
        load: editingShop.load,
        status: editingShop.status,
      }
    : { name: "", head: "", capacity: 100, load: 0, status: "idle" };

  const addOrder = (
    <Button size="sm" onClick={() => setDialog({ kind: "order", order: null })}>
      <PlusOutlined aria-hidden="true" />
      {t("orders.add")}
    </Button>
  );

  return (
    <>
      <Panel id="workshops-title" title={t("workshops.title")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-muted text-sm">
            {stats.avgLoad === null
              ? t("workshops.noLoad")
              : t("workshops.avgLoad", { value: stats.avgLoad })}
          </p>
          {isAdmin ? (
            <Button
              size="sm"
              onClick={() => setDialog({ kind: "workshop", workshop: null })}
            >
              <PlusOutlined aria-hidden="true" />
              {t("workshops.add")}
            </Button>
          ) : null}
        </div>
        {workshops.length === 0 ? (
          <p className="text-muted text-sm">{t("workshops.empty")}</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {workshops.map((w) => {
              const own = shopStat(w.id);
              return (
                <li
                  key={w.id}
                  className="border-border flex flex-col gap-3 rounded-lg border p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-medium">{w.name}</h3>
                      <p className="text-muted text-xs">
                        {w.head ? t("workshops.head", { name: w.head }) : "-"}
                      </p>
                    </div>
                    <StatusPill
                      namespace="production.workshops"
                      value={w.status}
                      tones={WORKSHOP_TONES}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <div className="flex justify-between text-sm">
                      <span>{t("workshops.loadLabel")}</span>
                      <span className="font-medium">{w.load}%</span>
                    </div>
                    <Meter
                      value={w.load}
                      label={t("workshops.loadAria", { name: w.name })}
                      tone={w.load >= 90 ? "danger" : w.load >= 75 ? "warning" : "accent"}
                    />
                  </div>
                  <p className="text-muted text-xs">
                    {t("workshops.capacity", { value: w.capacity })} ·{" "}
                    {t("workshops.active", { count: own?.active ?? 0 })}
                  </p>
                  {isAdmin ? (
                    <RowActions
                      name={w.name}
                      onEdit={() => setDialog({ kind: "workshop", workshop: w })}
                      onDelete={() => setDialog({ kind: "workshopDelete", workshop: w })}
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <section aria-labelledby="production-orders-title" className="flex flex-col gap-4">
        <h2 id="production-orders-title" className="text-base font-semibold">
          {t("orders.title")}
        </h2>
        <DataTable
          caption={t("orders.caption")}
          rows={rows}
          columns={columns}
          getRowId={(p) => p.id}
          searchText={(p) =>
            `${p.number} ${p.product} ${p.orderNumber} ${p.workshopName}`
          }
          initialSort={{ id: "due", dir: "asc" }}
          filters={
            <>
              <FilterSelect
                label={t("orders.filters.status")}
                value={status}
                onChange={setStatus}
              >
                <option value="all">{t("orders.filters.all")}</option>
                {PRODUCTION_STATUSES.map((v) => (
                  <option key={v} value={v}>
                    {t(`status.${v}`)}
                  </option>
                ))}
              </FilterSelect>
              <FilterSelect
                label={t("orders.filters.workshop")}
                value={shop}
                onChange={setShop}
              >
                <option value="all">{t("orders.filters.all")}</option>
                {workshops.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </FilterSelect>
            </>
          }
          actions={addOrder}
          empty={{
            title: t(filtered ? "orders.empty.filtered" : "orders.empty.title"),
            text: filtered ? undefined : t("orders.empty.text"),
            action: filtered ? undefined : addOrder,
          }}
        />
      </section>

      <EntityFormModal
        open={dialog?.kind === "order"}
        onClose={close}
        entity="production"
        schema={productionSchema}
        fields={orderFields}
        initial={orderInitial}
        editingId={editingOrder?.id}
        title={editingOrder ? t("orders.form.editTitle") : t("orders.form.createTitle")}
        description={
          editingOrder ? t("orders.form.editDesc") : t("orders.form.createDesc")
        }
        submitLabel={
          editingOrder ? t("orders.form.submitEdit") : t("orders.form.submitCreate")
        }
        toast={editingOrder ? t("orders.toast.updated") : t("orders.toast.created")}
        size="lg"
      />
      <DeleteDialog
        entity="production"
        target={
          dialog?.kind === "orderDelete"
            ? { id: dialog.order.id, name: dialog.order.number }
            : null
        }
        onClose={close}
        title={t("orders.confirm.deleteTitle")}
        message={t("orders.confirm.deleteText", {
          name: dialog?.kind === "orderDelete" ? dialog.order.number : "",
        })}
        toast={t("orders.toast.deleted")}
      />
      {isAdmin ? (
        <>
          <EntityFormModal
            open={dialog?.kind === "workshop"}
            onClose={close}
            entity="workshops"
            schema={workshopSchema}
            fields={workshopFields}
            initial={shopInitial}
            editingId={editingShop?.id}
            title={
              editingShop
                ? t("workshops.form.editTitle")
                : t("workshops.form.createTitle")
            }
            description={
              editingShop ? t("workshops.form.editDesc") : t("workshops.form.createDesc")
            }
            submitLabel={
              editingShop
                ? t("workshops.form.submitEdit")
                : t("workshops.form.submitCreate")
            }
            toast={
              editingShop ? t("workshops.toast.updated") : t("workshops.toast.created")
            }
          />
          <DeleteDialog
            entity="workshops"
            target={
              dialog?.kind === "workshopDelete"
                ? { id: dialog.workshop.id, name: dialog.workshop.name }
                : null
            }
            onClose={close}
            title={t("workshops.confirm.deleteTitle")}
            message={t("workshops.confirm.deleteText", {
              name: dialog?.kind === "workshopDelete" ? dialog.workshop.name : "",
            })}
            toast={t("workshops.toast.deleted")}
          />
        </>
      ) : null}
    </>
  );
}
