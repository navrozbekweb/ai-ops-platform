"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Modal } from "@/components/ui/Modal";
import type { LineItem } from "@/lib/biz/types";
import { useMoney } from "./format";

/** Hujjat (taklif/buyurtma) tarkibi: qatorlar jadvali va jami. */
export function DocumentDetail({
  open,
  onClose,
  title,
  description,
  meta,
  items,
  discount = 0,
  total,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  meta: [string, ReactNode][];
  items: LineItem[];
  discount?: number;
  total: number;
  footer?: ReactNode;
}) {
  const t = useTranslations("biz.documents");
  const money = useMoney();
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="lg"
    >
      <div className="flex flex-col gap-5 pb-2">
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {meta.map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted text-xs">{label}</dt>
              <dd className="text-sm font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{t("items")}</caption>
            <thead className="text-muted text-xs uppercase">
              <tr>
                <th scope="col" className="py-2 pr-3 font-medium">
                  {t("columns.product")}
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">
                  {t("columns.qty")}
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">
                  {t("columns.price")}
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  {t("columns.sum")}
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.productId} className="border-border border-t">
                  <th scope="row" className="py-2 pr-3 font-medium">
                    {item.name}
                  </th>
                  <td className="py-2 pr-3 text-right">{item.qty}</td>
                  <td className="py-2 pr-3 text-right">{money(item.price)}</td>
                  <td className="py-2 text-right">{money(item.qty * item.price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col items-end gap-1 text-sm">
          {discount > 0 ? (
            <p className="text-muted">{t("discount", { value: discount })}</p>
          ) : null}
          <p>
            {t("total")}: <strong className="text-base">{money(total)}</strong>
          </p>
        </div>
        {footer}
      </div>
    </Modal>
  );
}
