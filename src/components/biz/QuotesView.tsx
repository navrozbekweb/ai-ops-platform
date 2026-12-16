"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { PlusOutlined } from "@ant-design/icons";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { FilterSelect } from "@/components/ui/fields";
import type { Role } from "@/lib/auth/roles";
import { formatDate } from "@/lib/client/api";
import { QUOTE_STATUSES, type Customer, type Product, type Quote } from "@/lib/biz/types";
import { QUOTE_TONES, StatusPill } from "./badges";
import { DocumentDetail } from "./DocumentDetail";
import { DocumentFormModal } from "./DocumentFormModal";
import { useMoney } from "./format";
import { DeleteDialog, RowActions } from "./shared";
import { useBiz } from "./useBiz";

type Dialog =
  | { kind: "form"; quote: Quote | null }
  | { kind: "delete"; quote: Quote }
  | { kind: "detail"; quote: Quote }
  | null;

const plusDays = (iso: string, days: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

export function QuotesView({
  quotes,
  customers,
  products,
  role,
  today,
}: {
  quotes: Quote[];
  customers: Customer[];
  products: Product[];
  role: Role;
  today: string;
}) {
  const t = useTranslations("biz.quotes");
  const tc = useTranslations("biz.common");
  const money = useMoney();
  const { save } = useBiz();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [status, setStatus] = useState("all");
  const [orderError, setOrderError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const canDelete = role !== "employee";
  const close = () => {
    setDialog(null);
    setOrderError(null);
  };

  const rows = useMemo(
    () => quotes.filter((q) => status === "all" || q.status === status),
    [quotes, status],
  );

  const createOrder = async (quote: Quote) => {
    setBusy(true);
    setOrderError(null);
    const failure = await save(
      "orders",
      null,
      {
        quoteId: quote.id,
        customerId: quote.customerId,
        items: quote.items.map((i) => ({ productId: i.productId, qty: i.qty })),
        status: "new",
        dueDate: plusDays(today, 14),
      },
      t("toast.orderCreated", { number: quote.number }),
    );
    setBusy(false);
    if (failure) setOrderError(failure);
    else close();
  };

  const columns: Column<Quote>[] = [
    {
      id: "number",
      header: t("columns.number"),
      sortValue: (q) => q.number,
      cell: (q) => (
        <div className="flex min-w-0 flex-col">
          <button
            type="button"
            className="text-accent-text w-fit text-left font-medium hover:underline"
            onClick={() => setDialog({ kind: "detail", quote: q })}
          >
            {q.number}
          </button>
          <span className="text-muted text-xs">{q.customerName}</span>
        </div>
      ),
    },
    {
      id: "total",
      header: t("columns.total"),
      sortValue: (q) => q.total,
      cell: (q) => <span className="whitespace-nowrap">{money(q.total)}</span>,
    },
    {
      id: "status",
      header: t("columns.status"),
      sortValue: (q) => QUOTE_STATUSES.indexOf(q.status),
      cell: (q) => <StatusPill namespace="quotes" value={q.status} tones={QUOTE_TONES} />,
    },
    {
      id: "validUntil",
      header: t("columns.validUntil"),
      showFrom: "md",
      sortValue: (q) => q.validUntil,
      cell: (q) => formatDate(q.validUntil),
    },
    ...(role === "employee"
      ? []
      : [
          {
            id: "owner",
            header: t("columns.owner"),
            showFrom: "lg" as const,
            sortValue: (q: Quote) => q.ownerName,
            cell: (q: Quote) => q.ownerName,
          },
        ]),
    {
      id: "actions",
      header: tc("actions"),
      hiddenHeader: true,
      mobileInline: true,
      cell: (q) => (
        <RowActions
          name={q.number}
          onOpen={() => setDialog({ kind: "detail", quote: q })}
          onEdit={() => setDialog({ kind: "form", quote: q })}
          onDelete={canDelete ? () => setDialog({ kind: "delete", quote: q }) : undefined}
        />
      ),
    },
  ];

  const addButton = (
    <Button size="sm" onClick={() => setDialog({ kind: "form", quote: null })}>
      <PlusOutlined aria-hidden="true" />
      {t("add")}
    </Button>
  );
  const detail = dialog?.kind === "detail" ? dialog.quote : null;

  return (
    <>
      <DataTable
        caption={t("caption")}
        rows={rows}
        columns={columns}
        getRowId={(q) => q.id}
        searchText={(q) => `${q.number} ${q.customerName} ${q.ownerName}`}
        initialSort={{ id: "number", dir: "desc" }}
        filters={
          <FilterSelect label={t("filters.status")} value={status} onChange={setStatus}>
            <option value="all">{t("filters.all")}</option>
            {QUOTE_STATUSES.map((v) => (
              <option key={v} value={v}>
                {t(`status.${v}`)}
              </option>
            ))}
          </FilterSelect>
        }
        actions={addButton}
        empty={{
          title: t(status !== "all" ? "empty.filtered" : "empty.title"),
          text: status !== "all" ? undefined : t("empty.text"),
          action: status !== "all" ? undefined : addButton,
        }}
      />

      <DocumentFormModal
        kind="quote"
        open={dialog?.kind === "form"}
        onClose={close}
        customers={customers}
        products={products}
        editing={dialog?.kind === "form" ? dialog.quote : null}
        today={today}
      />
      <DocumentDetail
        open={detail !== null}
        onClose={close}
        title={detail ? detail.number : ""}
        description={detail?.customerName}
        meta={
          detail
            ? [
                [
                  t("columns.status"),
                  <StatusPill
                    key="s"
                    namespace="quotes"
                    value={detail.status}
                    tones={QUOTE_TONES}
                  />,
                ],
                [t("columns.validUntil"), formatDate(detail.validUntil)],
                [t("columns.owner"), detail.ownerName],
                [t("columns.created"), formatDate(detail.createdAt.slice(0, 10))],
              ]
            : []
        }
        items={detail?.items ?? []}
        discount={detail?.discount}
        total={detail?.total ?? 0}
        footer={
          detail?.status === "accepted" ? (
            <div className="flex flex-col gap-2">
              <Button
                size="sm"
                loading={busy}
                onClick={() => void createOrder(detail)}
                className="self-end"
              >
                {t("createOrder")}
              </Button>
              {orderError ? (
                <p role="alert" className="text-danger text-right text-sm">
                  {orderError}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="text-muted text-sm">{t("orderHint")}</p>
          )
        }
      />
      <DeleteDialog
        entity="quotes"
        target={
          dialog?.kind === "delete"
            ? { id: dialog.quote.id, name: dialog.quote.number }
            : null
        }
        onClose={close}
        title={t("confirm.deleteTitle")}
        message={t("confirm.deleteText", {
          name: dialog?.kind === "delete" ? dialog.quote.number : "",
        })}
        toast={t("toast.deleted")}
      />
    </>
  );
}
