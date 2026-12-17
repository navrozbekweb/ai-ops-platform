"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { PlusOutlined } from "@ant-design/icons";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { FilterSelect } from "@/components/ui/fields";
import type { Role } from "@/lib/auth/roles";
import { productSchema } from "@/lib/biz/schemas";
import { UNITS, type Product } from "@/lib/biz/types";
import { EntityFormModal, type Field } from "./EntityFormModal";
import { useMoney } from "./format";
import { DeleteDialog, RowActions } from "./shared";

type Dialog =
  { kind: "form"; product: Product | null } | { kind: "delete"; product: Product } | null;

const LOW_STOCK = 10;

export function CatalogView({ products, role }: { products: Product[]; role: Role }) {
  const t = useTranslations("biz.catalog");
  const tc = useTranslations("biz.common");
  const money = useMoney();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [category, setCategory] = useState("all");
  const [state, setState] = useState("all");
  const canWrite = role !== "employee";
  const close = () => setDialog(null);

  const categories = useMemo(
    () => [...new Set(products.map((p) => p.category).filter(Boolean))].sort(),
    [products],
  );
  const rows = useMemo(
    () =>
      products.filter(
        (p) =>
          (category === "all" || p.category === category) &&
          (state === "all" ||
            (state === "active" && p.active) ||
            (state === "inactive" && !p.active) ||
            (state === "low" && p.active && p.stock < LOW_STOCK)),
      ),
    [products, category, state],
  );
  const filtered = category !== "all" || state !== "all";

  const columns: Column<Product>[] = [
    {
      id: "name",
      header: t("columns.name"),
      sortValue: (p) => p.name,
      cell: (p) => (
        <div className="flex min-w-0 flex-col">
          <span className="font-medium">{p.name}</span>
          <span className="text-muted text-xs">{p.sku}</span>
        </div>
      ),
    },
    {
      id: "category",
      header: t("columns.category"),
      showFrom: "md",
      sortValue: (p) => p.category,
      cell: (p) => p.category || "-",
    },
    {
      id: "price",
      header: t("columns.price"),
      sortValue: (p) => p.price,
      cell: (p) => (
        <span className="whitespace-nowrap">
          {money(p.price)}{" "}
          <span className="text-muted text-xs">/ {t(`unit.${p.unit}`)}</span>
        </span>
      ),
    },
    {
      id: "stock",
      header: t("columns.stock"),
      sortValue: (p) => p.stock,
      cell: (p) => (
        <span className="flex flex-wrap items-center gap-2">
          {p.stock} {t(`unit.${p.unit}`)}
          {p.active && p.stock < LOW_STOCK ? (
            <Badge tone="warning">{t("lowStock")}</Badge>
          ) : null}
        </span>
      ),
    },
    {
      id: "active",
      header: t("columns.status"),
      showFrom: "md",
      sortValue: (p) => Number(p.active),
      cell: (p) => (
        <Badge tone={p.active ? "success" : "neutral"}>
          {p.active ? t("state.active") : t("state.inactive")}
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
            cell: (p: Product) => (
              <RowActions
                name={p.name}
                onEdit={() => setDialog({ kind: "form", product: p })}
                onDelete={() => setDialog({ kind: "delete", product: p })}
              />
            ),
          },
        ]
      : []),
  ];

  const fields: Field[] = [
    { name: "name", label: t("form.name"), kind: "text", required: true, full: true },
    {
      name: "sku",
      label: t("form.sku"),
      kind: "text",
      required: true,
      hint: t("form.skuHint"),
    },
    { name: "category", label: t("form.category"), kind: "text" },
    {
      name: "unit",
      label: t("form.unit"),
      kind: "select",
      required: true,
      options: UNITS.map((v) => ({ value: v, label: t(`unit.${v}`) })),
    },
    { name: "price", label: t("form.price"), kind: "number", required: true, min: 0 },
    { name: "stock", label: t("form.stock"), kind: "number", required: true, min: 0 },
    { name: "active", label: t("form.active"), kind: "checkbox", full: true },
  ];
  const editing = dialog?.kind === "form" ? dialog.product : null;
  const initial = editing
    ? {
        name: editing.name,
        sku: editing.sku,
        category: editing.category,
        unit: editing.unit,
        price: editing.price,
        stock: editing.stock,
        active: editing.active,
      }
    : { name: "", sku: "", category: "", unit: "pcs", price: 0, stock: 0, active: true };

  const addButton = canWrite ? (
    <Button size="sm" onClick={() => setDialog({ kind: "form", product: null })}>
      <PlusOutlined aria-hidden="true" />
      {t("add")}
    </Button>
  ) : undefined;

  return (
    <>
      <DataTable
        caption={t("caption")}
        rows={rows}
        columns={columns}
        getRowId={(p) => p.id}
        searchText={(p) => `${p.name} ${p.sku} ${p.category}`}
        initialSort={{ id: "name", dir: "asc" }}
        filters={
          <>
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
            <FilterSelect label={t("filters.state")} value={state} onChange={setState}>
              <option value="all">{t("filters.all")}</option>
              <option value="active">{t("state.active")}</option>
              <option value="inactive">{t("state.inactive")}</option>
              <option value="low">{t("lowStock")}</option>
            </FilterSelect>
          </>
        }
        actions={addButton}
        empty={{
          title: t(filtered ? "empty.filtered" : "empty.title"),
          text: filtered ? undefined : t(canWrite ? "empty.text" : "empty.textReadonly"),
          action: filtered ? undefined : addButton,
        }}
      />
      {canWrite ? (
        <>
          <EntityFormModal
            open={dialog?.kind === "form"}
            onClose={close}
            entity="products"
            schema={productSchema}
            fields={fields}
            initial={initial}
            editingId={editing?.id}
            title={editing ? t("form.editTitle") : t("form.createTitle")}
            description={editing ? t("form.editDesc") : t("form.createDesc")}
            submitLabel={editing ? t("form.submitEdit") : t("form.submitCreate")}
            toast={editing ? t("toast.updated") : t("toast.created")}
          />
          <DeleteDialog
            entity="products"
            target={
              dialog?.kind === "delete"
                ? { id: dialog.product.id, name: dialog.product.name }
                : null
            }
            onClose={close}
            title={t("confirm.deleteTitle")}
            message={t("confirm.deleteText", {
              name: dialog?.kind === "delete" ? dialog.product.name : "",
            })}
            toast={t("toast.deleted")}
          />
        </>
      ) : null}
    </>
  );
}
