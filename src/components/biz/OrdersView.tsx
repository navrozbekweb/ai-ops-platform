"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { PlusOutlined } from "@ant-design/icons";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { FilterSelect } from "@/components/ui/fields";
import type { Role } from "@/lib/auth/roles";
import { formatDate } from "@/lib/client/api";
import { ORDER_STATUSES, type Customer, type Order, type Product } from "@/lib/biz/types";
import { ORDER_TONES, StatusPill } from "./badges";
import { DocumentDetail } from "./DocumentDetail";
import { DocumentFormModal } from "./DocumentFormModal";
import { useMoney } from "./format";
import { DeleteDialog, RowActions } from "./shared";

type Dialog =
  | { kind: "form"; order: Order | null }
  | { kind: "delete"; order: Order }
  | { kind: "detail"; order: Order }
  | null;

export function OrdersView({
  orders,
  customers,
  products,
  role,
  today,
}: {
  orders: Order[];
  customers: Customer[];
  products: Product[];
  role: Role;
  today: string;
}) {
  const t = useTranslations("biz.orders");
  const tc = useTranslations("biz.common");
  const money = useMoney();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [status, setStatus] = useState("all");
  const canDelete = role !== "employee";
  const close = () => setDialog(null);

  const rows = useMemo(
    () => orders.filter((o) => status === "all" || o.status === status),
    [orders, status],
  );

  const columns: Column<Order>[] = [
    {
      id: "number",
      header: t("columns.number"),
      sortValue: (o) => o.number,
      cell: (o) => (
        <div className="flex min-w-0 flex-col">
          <button
            type="button"
            className="text-accent-text w-fit text-left font-medium hover:underline"
            onClick={() => setDialog({ kind: "detail", order: o })}
          >
            {o.number}
          </button>
          <span className="text-muted text-xs">{o.customerName}</span>
        </div>
      ),
    },
    {
      id: "total",
      header: t("columns.total"),
      sortValue: (o) => o.total,
      cell: (o) => <span className="whitespace-nowrap">{money(o.total)}</span>,
    },
    {
      id: "status",
      header: t("columns.status"),
      sortValue: (o) => ORDER_STATUSES.indexOf(o.status),
      cell: (o) => <StatusPill namespace="orders" value={o.status} tones={ORDER_TONES} />,
    },
    {
      id: "dueDate",
      header: t("columns.dueDate"),
      showFrom: "md",
      sortValue: (o) => o.dueDate,
      cell: (o) => formatDate(o.dueDate),
    },
    ...(role === "employee"
      ? []
      : [
          {
            id: "owner",
            header: t("columns.owner"),
            showFrom: "lg" as const,
            sortValue: (o: Order) => o.ownerName,
            cell: (o: Order) => o.ownerName,
          },
        ]),
    {
      id: "actions",
      header: tc("actions"),
      hiddenHeader: true,
      mobileInline: true,
      cell: (o) => (
        <RowActions
          name={o.number}
          onOpen={() => setDialog({ kind: "detail", order: o })}
          onEdit={() => setDialog({ kind: "form", order: o })}
          onDelete={canDelete ? () => setDialog({ kind: "delete", order: o }) : undefined}
        />
      ),
    },
  ];

  const addButton = (
    <Button size="sm" onClick={() => setDialog({ kind: "form", order: null })}>
      <PlusOutlined aria-hidden="true" />
      {t("add")}
    </Button>
  );
  const detail = dialog?.kind === "detail" ? dialog.order : null;
  // Buyurtmada chegirma alohida saqlanmaydi (taklifdan o'tgan): qatorlar yig'indisi va jami farqidan topiladi.
  const gross = detail ? detail.items.reduce((sum, i) => sum + i.qty * i.price, 0) : 0;
  const discount =
    detail && gross > 0 ? Math.round((1 - detail.total / gross) * 10_000) / 100 : 0;

  return (
    <>
      <DataTable
        caption={t("caption")}
        rows={rows}
        columns={columns}
        getRowId={(o) => o.id}
        searchText={(o) =>
          `${o.number} ${o.customerName} ${o.quoteNumber} ${o.ownerName}`
        }
        initialSort={{ id: "number", dir: "desc" }}
        filters={
          <FilterSelect label={t("filters.status")} value={status} onChange={setStatus}>
            <option value="all">{t("filters.all")}</option>
            {ORDER_STATUSES.map((v) => (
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
        kind="order"
        open={dialog?.kind === "form"}
        onClose={close}
        customers={customers}
        products={products}
        editing={dialog?.kind === "form" ? dialog.order : null}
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
                    namespace="orders"
                    value={detail.status}
                    tones={ORDER_TONES}
                  />,
                ],
                [t("columns.dueDate"), formatDate(detail.dueDate)],
                [t("columns.owner"), detail.ownerName],
                [t("columns.quote"), detail.quoteNumber || "-"],
              ]
            : []
        }
        items={detail?.items ?? []}
        discount={discount}
        total={detail?.total ?? 0}
      />
      <DeleteDialog
        entity="orders"
        target={
          dialog?.kind === "delete"
            ? { id: dialog.order.id, name: dialog.order.number }
            : null
        }
        onClose={close}
        title={t("confirm.deleteTitle")}
        message={t("confirm.deleteText", {
          name: dialog?.kind === "delete" ? dialog.order.number : "",
        })}
        toast={t("toast.deleted")}
      />
    </>
  );
}
