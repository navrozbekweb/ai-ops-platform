/** Ismdan bosh harflar (ko'pi bilan ikkita): "Sanjar Rasulov" -> "SR". */
export function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}
