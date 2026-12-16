"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import type { LineItem, Product } from "@/lib/biz/types";
import { useMoney } from "./format";

export type DraftItem = { productId: string; qty: number };

/**
 * Hujjat qatorlari tahrirlagichi (taklif va buyurtma): mahsulot tanlash, miqdor, qator summasi.
 * Tahrirlashda avval yozilgan qatorlar narxi "muzlatilgan" (`frozen`), yangi qatorlar joriy narxda.
 */
export function ItemsEditor({
  items,
  products,
  frozen = [],
  onChange,
  error,
}: {
  items: DraftItem[];
  products: Product[];
  frozen?: LineItem[];
  onChange: (items: DraftItem[]) => void;
  error?: string;
}) {
  const t = useTranslations("biz.documents");
  const money = useMoney();

  const priceOf = (item: DraftItem): number => {
    const before = frozen.find((f) => f.productId === item.productId);
    if (before) return before.price;
    return products.find((p) => p.id === item.productId)?.price ?? 0;
  };
  const update = (index: number, patch: Partial<DraftItem>) =>
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-sm font-medium">{t("items")}</legend>
      {items.map((item, index) => {
        const product = products.find((p) => p.id === item.productId);
        const options = products.filter(
          (p) =>
            p.active ||
            p.id === item.productId ||
            frozen.some((f) => f.productId === p.id),
        );
        return (
          <div
            key={index}
            className="border-border grid gap-2 rounded-lg border p-3 sm:grid-cols-[1fr_7rem_auto]"
          >
            <div className="flex flex-col gap-1">
              <label className="text-muted text-xs" htmlFor={`item-product-${index}`}>
                {t("product", { n: index + 1 })}
              </label>
              <select
                id={`item-product-${index}`}
                value={item.productId}
                onChange={(event) => update(index, { productId: event.target.value })}
                className="border-border bg-surface h-11 rounded-lg border px-3 text-sm"
              >
                <option value="">{t("productPlaceholder")}</option>
                {options.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-muted text-xs" htmlFor={`item-qty-${index}`}>
                {t("qty", { n: index + 1 })}
              </label>
              <input
                id={`item-qty-${index}`}
                type="number"
                inputMode="numeric"
                min={1}
                value={Number.isNaN(item.qty) ? "" : item.qty}
                onChange={(event) => update(index, { qty: event.target.valueAsNumber })}
                className="border-border bg-surface h-11 rounded-lg border px-3 text-sm"
              />
            </div>
            <div className="flex items-end justify-between gap-3 sm:justify-end">
              <p className="text-sm font-medium whitespace-nowrap">
                {product || item.productId ? money(priceOf(item) * (item.qty || 0)) : "-"}
              </p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={items.length === 1}
                aria-label={t("removeAria", { n: index + 1 })}
                onClick={() => onChange(items.filter((_, i) => i !== index))}
              >
                {t("remove")}
              </Button>
            </div>
            {product ? (
              <p className="text-muted text-xs sm:col-span-3">
                {t("unitPrice", { price: money(priceOf(item)), stock: product.stock })}
              </p>
            ) : null}
          </div>
        );
      })}
      <div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onChange([...items, { productId: "", qty: 1 }])}
        >
          {t("addItem")}
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-danger text-sm">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
