"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { PlusOutlined } from "@ant-design/icons";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { FilterSelect } from "@/components/ui/fields";
import { useToast } from "@/components/ui/Toast";
import type { Role } from "@/lib/auth/roles";
import { formatDate } from "@/lib/client/api";
import { purchaseSchema } from "@/lib/biz/schemas";
import {
  PURCHASE_STATUSES,
  UNITS,
  type PurchaseRequest,
  type PurchaseStatus,
  type Supplier,
} from "@/lib/biz/types";
import { PURCHASE_TONES, StatusPill } from "./badges";
import { EntityFormModal, type Field } from "./EntityFormModal";
import { useMoney } from "./format";
import { DeleteDialog, RowActions } from "./shared";
import { useBiz } from "./useBiz";

type Dialog =
  | { kind: "form"; request: PurchaseRequest | null }
  | { kind: "delete"; request: PurchaseRequest }
  | null;

/** Admin uchun keyingi qadamlar: kutilayotgan so'rov tasdiqlanadi yoki rad etiladi, keyin buyurtma beriladi va qabul qilinadi. */
const NEXT_STEPS: Partial<Record<PurchaseStatus, PurchaseStatus[]>> = {
  pending: ["approved", "rejected"],
  approved: ["ordered"],
  ordered: ["received"],
};

export function PurchasesView({
  purchases,
  suppliers,
  role,
}: {
  purchases: PurchaseRequest[];
  suppliers: Supplier[];
  role: Role;
}) {
  const t = useTranslations("biz.purchases");
  const tc = useTranslations("biz.common");
  const money = useMoney();
  const toast = useToast();
  const { save } = useBiz();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [status, setStatus] = useState("all");
  const [supplier, setSupplier] = useState("all");
  const [busy, setBusy] = useState<string | null>(null);
  const isAdmin = role === "admin";
  const close = () => setDialog(null);

  const rows = useMemo(
    () =>
      purchases.filter(
        (p) =>
          (status === "all" || p.status === status) &&
          (supplier === "all" || p.supplierId === supplier),
      ),
    [purchases, status, supplier],
  );
  const filtered = status !== "all" || supplier !== "all";

  const advance = async (request: PurchaseRequest, next: PurchaseStatus) => {
    setBusy(request.id);
    const failure = await save(
      "purchases",
      request.id,
      { status: next },
      t(`toast.moved.${next}`, { number: request.number }),
    );
    setBusy(null);
    if (failure) toast.show(failure);
  };

  // Rahbar faqat qoralama va "kutilmoqda" so'rovlarni tahrirlaydi; admin hammasini.
  const canEdit = (p: PurchaseRequest) =>
    isAdmin || p.status === "draft" || p.status === "pending";

  const columns: Column<PurchaseRequest>[] = [
    {
      id: "number",
      header: t("columns.request"),
      sortValue: (p) => p.number,
      cell: (p) => (
        <div className="flex min-w-0 flex-col">
          <span className="font-medium">{p.title}</span>
          <span className="text-muted text-xs">
            {p.number} · {p.supplierName}
          </span>
        </div>
      ),
    },
    {
      id: "quantity",
      header: t("columns.quantity"),
      showFrom: "md",
      sortValue: (p) => p.quantity,
      cell: (p) => `${p.quantity} ${t(`unit.${p.unit}`)}`,
    },
    {
      id: "cost",
      header: t("columns.cost"),
      sortValue: (p) => p.estimatedCost,
      cell: (p) => <span className="whitespace-nowrap">{money(p.estimatedCost)}</span>,
    },
    {
      id: "neededBy",
      header: t("columns.neededBy"),
      showFrom: "lg",
      sortValue: (p) => p.neededBy,
      cell: (p) => formatDate(p.neededBy),
    },
    {
      id: "requester",
      header: t("columns.requester"),
      showFrom: "lg",
      sortValue: (p) => p.requesterName,
      cell: (p) => p.requesterName,
    },
    {
      id: "status",
      header: t("columns.status"),
      sortValue: (p) => PURCHASE_STATUSES.indexOf(p.status),
      cell: (p) => (
        <StatusPill namespace="purchases" value={p.status} tones={PURCHASE_TONES} />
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
          onEdit={canEdit(p) ? () => setDialog({ kind: "form", request: p }) : undefined}
          onDelete={
            canEdit(p) ? () => setDialog({ kind: "delete", request: p }) : undefined
          }
        >
          {isAdmin
            ? (NEXT_STEPS[p.status] ?? []).map((next) => (
                <Button
                  key={next}
                  size="sm"
                  variant={next === "rejected" ? "ghost" : "primary"}
                  disabled={busy === p.id}
                  aria-label={t("stepAria", { step: t(`steps.${next}`), name: p.number })}
                  onClick={() => void advance(p, next)}
                >
                  {t(`steps.${next}`)}
                </Button>
              ))
            : null}
        </RowActions>
      ),
    },
  ];

  const editing = dialog?.kind === "form" ? dialog.request : null;
  const statusOptions = (
    isAdmin ? PURCHASE_STATUSES : (["draft", "pending"] as const)
  ).map((v) => ({ value: v, label: t(`status.${v}`) }));
  const fields: Field[] = [
    { name: "title", label: t("form.title"), kind: "text", required: true, full: true },
    {
      name: "supplierId",
      label: t("form.supplier"),
      kind: "select",
      required: true,
      placeholder: t("form.supplierPlaceholder"),
      options: suppliers
        .filter((s) => s.status === "active" || s.id === editing?.supplierId)
        .map((s) => ({ value: s.id, label: s.name })),
    },
    {
      name: "status",
      label: t("form.status"),
      kind: "select",
      required: true,
      options: statusOptions,
      hint: isAdmin ? undefined : t("form.statusHint"),
    },
    {
      name: "quantity",
      label: t("form.quantity"),
      kind: "number",
      required: true,
      min: 1,
    },
    {
      name: "unit",
      label: t("form.unit"),
      kind: "select",
      required: true,
      options: UNITS.map((v) => ({ value: v, label: t(`unit.${v}`) })),
    },
    {
      name: "estimatedCost",
      label: t("form.estimatedCost"),
      kind: "number",
      required: true,
      min: 0,
    },
    { name: "neededBy", label: t("form.neededBy"), kind: "date", required: true },
    { name: "note", label: t("form.note"), kind: "textarea" },
  ];
  const initial = editing
    ? {
        title: editing.title,
        supplierId: editing.supplierId,
        status: editing.status,
        quantity: editing.quantity,
        unit: editing.unit,
        estimatedCost: editing.estimatedCost,
        neededBy: editing.neededBy,
        note: editing.note,
      }
    : {
        title: "",
        supplierId: "",
        status: "draft",
        quantity: 1,
        unit: "pcs",
        estimatedCost: 0,
        neededBy: "",
        note: "",
      };

  const addButton = (
    <Button size="sm" onClick={() => setDialog({ kind: "form", request: null })}>
      <PlusOutlined aria-hidden="true" />
      {t("add")}
    </Button>
  );

  return (
    <>
      <DataTable
        caption={t("caption")}
        rows={rows}
        columns={columns}
        getRowId={(p) => p.id}
        searchText={(p) => `${p.number} ${p.title} ${p.supplierName} ${p.requesterName}`}
        initialSort={{ id: "number", dir: "desc" }}
        filters={
          <>
            <FilterSelect label={t("filters.status")} value={status} onChange={setStatus}>
              <option value="all">{t("filters.all")}</option>
              {PURCHASE_STATUSES.map((v) => (
                <option key={v} value={v}>
                  {t(`status.${v}`)}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect
              label={t("filters.supplier")}
              value={supplier}
              onChange={setSupplier}
            >
              <option value="all">{t("filters.all")}</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </FilterSelect>
          </>
        }
        actions={addButton}
        empty={{
          title: t(filtered ? "empty.filtered" : "empty.title"),
          text: filtered ? undefined : t("empty.text"),
          action: filtered ? undefined : addButton,
        }}
      />
      <EntityFormModal
        open={dialog?.kind === "form"}
        onClose={close}
        entity="purchases"
        schema={purchaseSchema}
        fields={fields}
        initial={initial}
        editingId={editing?.id}
        title={editing ? t("form.editTitle") : t("form.createTitle")}
        description={editing ? t("form.editDesc") : t("form.createDesc")}
        submitLabel={editing ? t("form.submitEdit") : t("form.submitCreate")}
        toast={editing ? t("toast.updated") : t("toast.created")}
        size="lg"
      />
      <DeleteDialog
        entity="purchases"
        target={
          dialog?.kind === "delete"
            ? { id: dialog.request.id, name: dialog.request.number }
            : null
        }
        onClose={close}
        title={t("confirm.deleteTitle")}
        message={t("confirm.deleteText", {
          name: dialog?.kind === "delete" ? dialog.request.number : "",
        })}
        toast={t("toast.deleted")}
      />
    </>
  );
}
