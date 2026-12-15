"use client";

import { useTranslations } from "next-intl";

const GROUP = new Intl.NumberFormat("ru-RU");

/** Summa: 38 000 000 so'm (guruhlash uch tilda bir xil; tilga qarab valyuta nomi). */
export function useMoney() {
  const t = useTranslations("biz.common");
  return (value: number) => `${GROUP.format(value)} ${t("currency")}`;
}

export const formatNumber = (value: number) => GROUP.format(value);
