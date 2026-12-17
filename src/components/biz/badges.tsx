"use client";

import { useTranslations } from "next-intl";
import { Badge, type Tone } from "@/components/ui/Badge";

/** Holat belgisi: `biz.<namespace>.status.<value>` tarjimasi va rang xaritasi. */
export function StatusPill<T extends string>({
  namespace,
  value,
  tones,
}: {
  namespace: string;
  value: T;
  tones: Record<T, Tone>;
}) {
  const t = useTranslations(`biz.${namespace}.status`) as unknown as (
    key: string,
  ) => string;
  return <Badge tone={tones[value]}>{t(value)}</Badge>;
}

export const CUSTOMER_TONES = {
  prospect: "info",
  active: "success",
  vip: "warning",
  inactive: "neutral",
} as const satisfies Record<string, Tone>;

export const STAGE_TONES = {
  new: "neutral",
  contacted: "info",
  proposal: "info",
  negotiation: "warning",
  won: "success",
  lost: "danger",
} as const satisfies Record<string, Tone>;

export const QUOTE_TONES = {
  draft: "neutral",
  sent: "info",
  accepted: "success",
  rejected: "danger",
} as const satisfies Record<string, Tone>;

export const ORDER_TONES = {
  new: "neutral",
  confirmed: "info",
  in_production: "warning",
  shipped: "info",
  delivered: "success",
  cancelled: "danger",
} as const satisfies Record<string, Tone>;

export const PURCHASE_TONES = {
  draft: "neutral",
  pending: "warning",
  approved: "info",
  ordered: "info",
  received: "success",
  rejected: "danger",
} as const satisfies Record<string, Tone>;

export const PRODUCTION_TONES = {
  queued: "neutral",
  in_progress: "info",
  done: "success",
  delayed: "danger",
} as const satisfies Record<string, Tone>;

export const WORKSHOP_TONES = {
  running: "success",
  idle: "neutral",
  maintenance: "warning",
} as const satisfies Record<string, Tone>;
