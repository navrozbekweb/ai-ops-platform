"use client";

import { useTranslations } from "next-intl";

import { formatNumber } from "@/lib/biz/money";

export { formatNumber };

/** Summa: 38 000 000 so'm (guruhlash uch tilda bir xil; tilga qarab valyuta nomi). */
export function useMoney() {
  const t = useTranslations("biz.common");
  return (value: number) => `${formatNumber(value)} ${t("currency")}`;
}
