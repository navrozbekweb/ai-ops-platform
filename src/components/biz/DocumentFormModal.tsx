"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { InputField, SelectField } from "@/components/ui/fields";
import { Modal } from "@/components/ui/Modal";
import { orderSchema, quoteSchema } from "@/lib/biz/schemas";
import {
  lineTotal,
  ORDER_STATUSES,
  QUOTE_STATUSES,
  type Customer,
  type LineItem,
  type Order,
  type Product,
  type Quote,
} from "@/lib/biz/types";
import { useMoney } from "./format";
import { ItemsEditor, type DraftItem } from "./ItemsEditor";
import { useBiz } from "./useBiz";

type Kind = "quote" | "order";

/** Tijoriy taklif va buyurtma uchun umumiy forma: mijoz, qatorlar, holat, sana (+ taklifda chegirma). */
export function DocumentFormModal({
  kind,
  open,
  onClose,
  customers,
  products,
  editing,
  today,
}: {
  kind: Kind;
  open: boolean;
  onClose: () => void;
  customers: Customer[];
  products: Product[];
  editing: Quote | Order | null;
  today: string;
}) {
  const t = useTranslations(kind === "quote" ? "biz.quotes" : "biz.orders");
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? t("form.editTitle") : t("form.createTitle")}
      description={editing ? t("form.editDesc") : t("form.createDesc")}
      size="lg"
    >
      <DocumentForm
        key={editing?.id ?? "new"}
        kind={kind}
        customers={customers}
        products={products}
        editing={editing}
        today={today}
        onDone={onClose}
      />
    </Modal>
  );
}

const plusDays = (iso: string, days: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

function DocumentForm({
  kind,
  customers,
  products,
  editing,
  today,
  onDone,
}: {
  kind: Kind;
  customers: Customer[];
  products: Product[];
  editing: Quote | Order | null;
  today: string;
  onDone: () => void;
}) {
  const t = useTranslations(kind === "quote" ? "biz.quotes" : "biz.orders");
  const tv = useTranslations("forms.validation");
  const tu = useTranslations("ui");
  const money = useMoney();
  const { save } = useBiz();

  const [customerId, setCustomerId] = useState(editing?.customerId ?? "");
  const [items, setItems] = useState<DraftItem[]>(
    editing?.items.map((i) => ({ productId: i.productId, qty: i.qty })) ?? [
      { productId: "", qty: 1 },
    ],
  );
  const [discount, setDiscount] = useState(
    editing && "discount" in editing ? editing.discount : 0,
  );
  const [status, setStatus] = useState<string>(
    editing?.status ?? (kind === "quote" ? "draft" : "new"),
  );
  const [date, setDate] = useState(
    editing
      ? "validUntil" in editing
        ? editing.validUntil
        : editing.dueDate
      : plusDays(today, kind === "quote" ? 30 : 14),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const frozen: LineItem[] = editing?.items ?? [];
  const priceOf = (productId: string) =>
    frozen.find((f) => f.productId === productId)?.price ??
    products.find((p) => p.id === productId)?.price ??
    0;
  const total = lineTotal(
    items.map((i) => ({
      productId: i.productId,
      name: "",
      qty: Number.isNaN(i.qty) ? 0 : i.qty,
      price: priceOf(i.productId),
    })),
    kind === "quote" ? (Number.isNaN(discount) ? 0 : discount) : 0,
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const body =
      kind === "quote"
        ? { customerId, items, discount, status, validUntil: date }
        : { customerId, items, status, dueDate: date };
    const parsed = (kind === "quote" ? quoteSchema : orderSchema).safeParse(body);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        next[key] ??= tv(issue.message);
      }
      setErrors(next);
      return;
    }
    setErrors({});
    setBusy(true);
    const failure = await save(
      kind === "quote" ? "quotes" : "orders",
      editing?.id ?? null,
      parsed.data,
      editing ? t("toast.updated") : t("toast.created"),
    );
    setBusy(false);
    if (failure) setFormError(failure);
    else onDone();
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 pb-2">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <SelectField
            label={t("form.customer")}
            required
            value={customerId}
            error={errors.customerId}
            data-autofocus
            onChange={(event) => setCustomerId(event.target.value)}
          >
            <option value="">{t("form.customerPlaceholder")}</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </SelectField>
        </div>
        <SelectField
          label={t("form.status")}
          required
          value={status}
          error={errors.status}
          onChange={(event) => setStatus(event.target.value)}
        >
          {(kind === "quote" ? QUOTE_STATUSES : ORDER_STATUSES).map((s) => (
            <option key={s} value={s}>
              {t(`status.${s}`)}
            </option>
          ))}
        </SelectField>
        <InputField
          label={kind === "quote" ? t("form.validUntil") : t("form.dueDate")}
          required
          type="date"
          value={date}
          error={errors.validUntil ?? errors.dueDate}
          onChange={(event) => setDate(event.target.value)}
        />
        {kind === "quote" ? (
          <InputField
            label={t("form.discount")}
            type="number"
            inputMode="decimal"
            min={0}
            max={100}
            step="0.5"
            value={Number.isNaN(discount) ? "" : discount}
            error={errors.discount}
            onChange={(event) => setDiscount(event.target.valueAsNumber)}
          />
        ) : null}
      </div>

      <ItemsEditor
        items={items}
        products={products}
        frozen={frozen}
        onChange={setItems}
        error={errors.items}
      />

      <p className="bg-surface-2 rounded-lg px-4 py-3 text-right text-sm">
        {t("form.total")}: <strong className="text-base">{money(total)}</strong>
      </p>

      {formError ? (
        <p role="alert" className="text-danger text-sm">
          {formError}
        </p>
      ) : null}

      <div className="border-border -mx-6 mt-2 flex flex-col-reverse gap-2 border-t px-6 pt-4 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" size="sm" onClick={onDone} disabled={busy}>
          {tu("cancel")}
        </Button>
        <Button type="submit" size="sm" loading={busy}>
          {editing ? t("form.submitEdit") : t("form.submitCreate")}
        </Button>
      </div>
    </form>
  );
}
