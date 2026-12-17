const GROUP = new Intl.NumberFormat("ru-RU");

/** 38000000 -> "38 000 000" (uch tilda bir xil guruhlash). */
export const formatNumber = (value: number): string => GROUP.format(value);

/** Qisqa yozuv grafik yorliqlari uchun: 38 000 000 -> "38 mln". */
export function formatCompact(value: number, million: string, billion: string): string {
  if (value >= 1_000_000_000) return `${trim(value / 1_000_000_000)} ${billion}`;
  if (value >= 1_000_000) return `${trim(value / 1_000_000)} ${million}`;
  return GROUP.format(value);
}
const trim = (n: number) => (Math.round(n * 10) / 10).toString().replace(/\.0$/, "");
