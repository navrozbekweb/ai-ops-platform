"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { PlusOutlined } from "@ant-design/icons";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { FilterSelect } from "@/components/ui/fields";
import type { Role } from "@/lib/auth/roles";
import { supplierSchema } from "@/lib/biz/schemas";
import { SUPPLIER_STATUSES, type PurchaseRequest, type Supplier } from "@/lib/biz/types";
import { EntityFormModal, type Field } from "./EntityFormModal";
import { DeleteDialog, RowActions } from "./shared";

type Dialog =
  | { kind: "form"; supplier: Supplier | null }
  | { kind: "delete"; supplier: Supplier }
  | null;

function Rating({ value }: { value: number }) {
  const t = useTranslations("biz.suppliers");
  return (
    <span
      className="text-warning tracking-wider whitespace-nowrap"
      role="img"
      aria-label={t("ratingAria", { value })}
    >
      {"★".repeat(value)}
      <span className="text-muted">{"★".repeat(5 - value)}</span>
    </span>
  );
}

export function SuppliersView({
  suppliers,
  purchases,
  role,
}: {
  suppliers: Supplier[];
  purchases: PurchaseRequest[];
  role: Role;
}) {
  const t = useTranslations("biz.suppliers");
  const tc = useTranslations("biz.common");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("all");
  const close = () => setDialog(null);
  // Hozircha admin ham, menejer ham yetkazib beruvchilarni boshqaradi; o'chirish faqat adminda emas, ikkalasida.
  const canWrite = role === "admin" || role === "manager";

  const categories = useMemo(
    () => [...new Set(suppliers.map((s) => s.category).filter(Boolean))].sort(),
    [suppliers],
  );
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of purchases) map.set(p.supplierId, (map.get(p.supplierId) ?? 0) + 1);
    return map;
  }, [purchases]);
  const rows = useMemo(
    () =>
      suppliers.filter(
        (s) =>
          (status === "all" || s.status === status) &&
          (category === "all" || s.category === category),
      ),
    [suppliers, status, category],
  );
  const filtered = status !== "all" || category !== "all";

  const columns: Column<Supplier>[] = [
    {
      id: "name",
      header: t("columns.name"),
      sortValue: (s) => s.name,
      cell: (s) => (
        <div className="flex min-w-0 flex-col">
          <span className="font-medium">{s.name}</span>
          <span className="text-muted text-xs">{s.category || "-"}</span>
        </div>
      ),
    },
    {
      id: "contact",
      header: t("columns.contact"),
      showFrom: "md",
      cell: (s) => (
        <div className="flex flex-col text-sm">
          <span>{s.contactPerson || "-"}</span>
          <span className="text-muted text-xs">{s.phone || s.email || ""}</span>
        </div>
      ),
    },
    {
      id: "rating",
      header: t("columns.rating"),
      sortValue: (s) => s.rating,
      cell: (s) => <Rating value={s.rating} />,
    },
    {
      id: "requests",
      header: t("columns.requests"),
      showFrom: "lg",
      sortValue: (s) => counts.get(s.id) ?? 0,
      cell: (s) => counts.get(s.id) ?? 0,
    },
    {
      id: "status",
      header: t("columns.status"),
      sortValue: (s) => SUPPLIER_STATUSES.indexOf(s.status),
      cell: (s) => (
        <Badge tone={s.status === "active" ? "success" : "neutral"}>
          {t(`status.${s.status}`)}
        </Badge>
      ),
    },
    ...(canWrite
      ? [
          {
            id: "actions",
            header: tc("actions"),
            hiddenHeader: true,
            mobileInline: true,
            cell: (s: Supplier) => (
              <RowActions
                name={s.name}
                onEdit={() => setDialog({ kind: "form", supplier: s })}
                onDelete={() => setDialog({ kind: "delete", supplier: s })}
              />
            ),
          },
        ]
      : []),
  ];

  const fields: Field[] = [
    { name: "name", label: t("form.name"), kind: "text", required: true, full: true },
    { name: "contactPerson", label: t("form.contactPerson"), kind: "text" },
    { name: "category", label: t("form.category"), kind: "text" },
    { name: "phone", label: t("form.phone"), kind: "tel", hint: t("form.phoneHint") },
    { name: "email", label: t("form.email"), kind: "email" },
    {
      name: "rating",
      label: t("form.rating"),
      kind: "number",
      required: true,
      min: 1,
      max: 5,
    },
    {
      name: "status",
      label: t("form.status"),
      kind: "select",
      required: true,
      options: SUPPLIER_STATUSES.map((v) => ({ value: v, label: t(`status.${v}`) })),
    },
  ];
  const editing = dialog?.kind === "form" ? dialog.supplier : null;
  const initial = editing
    ? {
        name: editing.name,
        contactPerson: editing.contactPerson,
        category: editing.category,
        phone: editing.phone,
        email: editing.email,
        rating: editing.rating,
        status: editing.status,
      }
    : {
        name: "",
        contactPerson: "",
        category: "",
        phone: "",
        email: "",
        rating: 3,
        status: "active",
      };

  const addButton = (
    <Button size="sm" onClick={() => setDialog({ kind: "form", supplier: null })}>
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
        getRowId={(s) => s.id}
        searchText={(s) =>
          `${s.name} ${s.contactPerson} ${s.phone} ${s.email} ${s.category}`
        }
        initialSort={{ id: "name", dir: "asc" }}
        filters={
          <>
            <FilterSelect label={t("filters.status")} value={status} onChange={setStatus}>
              <option value="all">{t("filters.all")}</option>
              {SUPPLIER_STATUSES.map((v) => (
                <option key={v} value={v}>
                  {t(`status.${v}`)}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect
              label={t("filters.category")}
              value={category}
              onChange={setCategory}
            >
              <option value="all">{t("filters.all")}</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </FilterSelect>
          </>
        }
        actions={canWrite ? addButton : undefined}
        empty={{
          title: t(filtered ? "empty.filtered" : "empty.title"),
          text: filtered ? undefined : t("empty.text"),
          action: filtered || !canWrite ? undefined : addButton,
        }}
      />
      <EntityFormModal
        open={dialog?.kind === "form"}
        onClose={close}
        entity="suppliers"
        schema={supplierSchema}
        fields={fields}
        initial={initial}
        editingId={editing?.id}
        title={editing ? t("form.editTitle") : t("form.createTitle")}
        description={editing ? t("form.editDesc") : t("form.createDesc")}
        submitLabel={editing ? t("form.submitEdit") : t("form.submitCreate")}
        toast={editing ? t("toast.updated") : t("toast.created")}
      />
      <DeleteDialog
        entity="suppliers"
        target={
          dialog?.kind === "delete"
            ? { id: dialog.supplier.id, name: dialog.supplier.name }
            : null
        }
        onClose={close}
        title={t("confirm.deleteTitle")}
        message={t("confirm.deleteText", {
          name: dialog?.kind === "delete" ? dialog.supplier.name : "",
        })}
        toast={t("toast.deleted")}
      />
    </>
  );
}
