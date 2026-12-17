"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { PlusOutlined } from "@ant-design/icons";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { FilterSelect } from "@/components/ui/fields";
import type { Role } from "@/lib/auth/roles";
import { formatDate } from "@/lib/client/api";
import { customerSchema } from "@/lib/biz/schemas";
import {
  CUSTOMER_SOURCES,
  CUSTOMER_STATUSES,
  CUSTOMER_TYPES,
  type Customer,
  type Interaction,
  type Lead,
} from "@/lib/biz/types";
import { CUSTOMER_TONES, StatusPill } from "./badges";
import { CustomerDetail } from "./CustomerDetail";
import { EntityFormModal, type Field } from "./EntityFormModal";
import { DeleteDialog, RowActions } from "./shared";

type Dialog =
  | { kind: "form"; customer: Customer | null }
  | { kind: "delete"; customer: Customer }
  | { kind: "detail"; customer: Customer }
  | null;

export function CustomersView({
  customers,
  leads,
  interactions,
  role,
}: {
  customers: Customer[];
  leads: Lead[];
  interactions: Interaction[];
  role: Role;
}) {
  const t = useTranslations("biz.customers");
  const tc = useTranslations("biz.common");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [status, setStatus] = useState("all");
  const [source, setSource] = useState("all");
  const [type, setType] = useState("all");

  const rows = useMemo(
    () =>
      customers.filter(
        (c) =>
          (status === "all" || c.status === status) &&
          (source === "all" || c.source === source) &&
          (type === "all" || c.type === type),
      ),
    [customers, status, source, type],
  );
  const filtered = status !== "all" || source !== "all" || type !== "all";
  const canDelete = role !== "employee";
  const close = () => setDialog(null);

  const columns: Column<Customer>[] = [
    {
      id: "name",
      header: t("columns.name"),
      sortValue: (c) => c.name,
      cell: (c) => (
        <div className="flex min-w-0 flex-col">
          <button
            type="button"
            className="text-accent-text w-fit text-left font-medium hover:underline"
            onClick={() => setDialog({ kind: "detail", customer: c })}
          >
            {c.name}
          </button>
          <span className="text-muted text-xs">{t(`type.${c.type}`)}</span>
        </div>
      ),
    },
    {
      id: "contact",
      header: t("columns.contact"),
      showFrom: "md",
      cell: (c) => (
        <div className="flex flex-col text-sm">
          <span>{c.contactPerson || "-"}</span>
          <span className="text-muted text-xs">{c.phone || c.email || ""}</span>
        </div>
      ),
    },
    {
      id: "city",
      header: t("columns.city"),
      showFrom: "lg",
      sortValue: (c) => c.city,
      cell: (c) => c.city || "-",
    },
    {
      id: "status",
      header: t("columns.status"),
      sortValue: (c) => CUSTOMER_STATUSES.indexOf(c.status),
      cell: (c) => (
        <StatusPill namespace="customers" value={c.status} tones={CUSTOMER_TONES} />
      ),
    },
    ...(role === "employee"
      ? []
      : [
          {
            id: "owner",
            header: t("columns.owner"),
            showFrom: "lg" as const,
            sortValue: (c: Customer) => c.ownerName,
            cell: (c: Customer) => c.ownerName,
          },
        ]),
    {
      id: "created",
      header: t("columns.created"),
      showFrom: "lg",
      sortValue: (c) => c.createdAt,
      cell: (c) => formatDate(c.createdAt.slice(0, 10)),
    },
    {
      id: "actions",
      header: tc("actions"),
      hiddenHeader: true,
      mobileInline: true,
      cell: (c) => (
        <RowActions
          name={c.name}
          onOpen={() => setDialog({ kind: "detail", customer: c })}
          onEdit={() => setDialog({ kind: "form", customer: c })}
          onDelete={
            canDelete ? () => setDialog({ kind: "delete", customer: c }) : undefined
          }
        />
      ),
    },
  ];

  const fields: Field[] = [
    { name: "name", label: t("form.name"), kind: "text", required: true, full: true },
    {
      name: "type",
      label: t("form.type"),
      kind: "select",
      required: true,
      options: CUSTOMER_TYPES.map((v) => ({ value: v, label: t(`type.${v}`) })),
    },
    {
      name: "status",
      label: t("form.status"),
      kind: "select",
      required: true,
      options: CUSTOMER_STATUSES.map((v) => ({ value: v, label: t(`status.${v}`) })),
    },
    { name: "contactPerson", label: t("form.contactPerson"), kind: "text" },
    { name: "phone", label: t("form.phone"), kind: "tel", hint: t("form.phoneHint") },
    { name: "email", label: t("form.email"), kind: "email" },
    { name: "city", label: t("form.city"), kind: "text" },
    {
      name: "source",
      label: t("form.source"),
      kind: "select",
      required: true,
      options: CUSTOMER_SOURCES.map((v) => ({ value: v, label: t(`source.${v}`) })),
    },
    { name: "notes", label: t("form.notes"), kind: "textarea" },
  ];

  const editing = dialog?.kind === "form" ? dialog.customer : null;
  const initial = editing
    ? {
        name: editing.name,
        type: editing.type,
        contactPerson: editing.contactPerson,
        phone: editing.phone,
        email: editing.email,
        city: editing.city,
        status: editing.status,
        source: editing.source,
        notes: editing.notes,
      }
    : {
        name: "",
        type: "company",
        contactPerson: "",
        phone: "",
        email: "",
        city: "",
        status: "prospect",
        source: "web",
        notes: "",
      };

  const addButton = (
    <Button size="sm" onClick={() => setDialog({ kind: "form", customer: null })}>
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
        getRowId={(c) => c.id}
        searchText={(c) =>
          `${c.name} ${c.contactPerson} ${c.phone} ${c.email} ${c.city} ${c.ownerName}`
        }
        initialSort={{ id: "created", dir: "desc" }}
        filters={
          <>
            <FilterSelect label={t("filters.status")} value={status} onChange={setStatus}>
              <option value="all">{t("filters.all")}</option>
              {CUSTOMER_STATUSES.map((v) => (
                <option key={v} value={v}>
                  {t(`status.${v}`)}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect label={t("filters.source")} value={source} onChange={setSource}>
              <option value="all">{t("filters.all")}</option>
              {CUSTOMER_SOURCES.map((v) => (
                <option key={v} value={v}>
                  {t(`source.${v}`)}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect label={t("filters.type")} value={type} onChange={setType}>
              <option value="all">{t("filters.all")}</option>
              {CUSTOMER_TYPES.map((v) => (
                <option key={v} value={v}>
                  {t(`type.${v}`)}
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
        entity="customers"
        schema={customerSchema}
        fields={fields}
        initial={initial}
        editingId={editing?.id}
        title={editing ? t("form.editTitle") : t("form.createTitle")}
        description={editing ? t("form.editDesc") : t("form.createDesc")}
        submitLabel={editing ? t("form.submitEdit") : t("form.submitCreate")}
        toast={editing ? t("toast.updated") : t("toast.created")}
      />
      <CustomerDetail
        customer={dialog?.kind === "detail" ? dialog.customer : null}
        leads={leads}
        interactions={interactions}
        role={role}
        onClose={close}
      />
      <DeleteDialog
        entity="customers"
        target={
          dialog?.kind === "delete"
            ? { id: dialog.customer.id, name: dialog.customer.name }
            : null
        }
        onClose={close}
        title={t("confirm.deleteTitle")}
        message={t("confirm.deleteText", {
          name: dialog?.kind === "delete" ? dialog.customer.name : "",
        })}
        toast={t("toast.deleted")}
      />
    </>
  );
}
