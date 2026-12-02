export type WeightParse = { kind: "empty" } | { kind: "invalid" } | { kind: "value"; value: number };

const kilogramFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 });
const gramFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 });

export function interpretWeight(raw: string): WeightParse {
  const trimmed = raw.trim();
  if (trimmed === "") return { kind: "empty" };

  const normalized = trimmed.replace(/,/g, "");
  if (!/^\d*\.?\d*$/.test(normalized) || normalized === ".") return { kind: "invalid" };

  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0) return { kind: "invalid" };
  return { kind: "value", value };
}

export function kgToGrams(kilograms: number): number {
  return Number((kilograms * 1000).toFixed(3));
}

function trimZeros(value: string): string {
  if (!value.includes(".")) return value;
  return value.replace(/\.?0+$/, "");
}

export function formatKgInput(grams: number): string {
  return trimZeros((grams / 1000).toFixed(6));
}

export function formatGramInput(grams: number): string {
  return trimZeros(grams.toFixed(3));
}

export function formatWeightEcho(grams: number): string {
  return `${kilogramFormat.format(grams / 1000)} kg = ${gramFormat.format(grams)} g`;
}

export function formatNewbornDoseEcho(grams: number): string {
  const kilograms = (grams / 1000).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const groupedGrams = grams.toLocaleString("en-US", { maximumFractionDigits: 3 });
  return `For ${kilograms} kg (${groupedGrams} g) Newborn`;
}
