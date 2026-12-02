import type { CitationId } from "@/lib/citations/registry";
import { isGreaterThan, isGreaterThanOrEqual, isLessThan, multiply } from "@/lib/engines/decimal";

export const infantCitations = ["nih-perinatal-infant-arv"] as const satisfies readonly CitationId[];

export const neonatalArvSafety = {
  basis: "infant-birth-weight",
  startWithinHoursOfBirth: 6,
  distinctFromMaternalIntrapartumContinuousIvZdv: true,
  label:
    "Postnatal infant birth-weight regimen, started within 6 hours of birth. This is not maternal intrapartum continuous intravenous zidovudine.",
} as const;

export type DoseRoute = "oral" | "intravenous";

type AgeGate = {
  minAge?: string;
  maxAgeExclusive?: string;
  maxAgeInclusive?: string;
};

type GaGate = {
  minGa?: string;
  maxGaExclusive?: string;
};

export type MgKgBand = GaGate &
  AgeGate & {
    id: string;
    mgPerKg: string;
  };

export const zdvBands = [
  { id: "ga-ge-35", minGa: "35", minAge: "0", maxAgeInclusive: "42", mgPerKg: "4" },
  {
    id: "ga-30-to-35-before-2-weeks",
    minGa: "30",
    maxGaExclusive: "35",
    minAge: "0",
    maxAgeExclusive: "14",
    mgPerKg: "2",
  },
  {
    id: "ga-30-to-35-from-2-weeks",
    minGa: "30",
    maxGaExclusive: "35",
    minAge: "14",
    maxAgeInclusive: "42",
    mgPerKg: "3",
  },
  { id: "ga-lt-30-before-4-weeks", maxGaExclusive: "30", minAge: "0", maxAgeExclusive: "28", mgPerKg: "2" },
  { id: "ga-lt-30-from-4-weeks", maxGaExclusive: "30", minAge: "28", maxAgeInclusive: "42", mgPerKg: "3" },
] as const satisfies readonly MgKgBand[];

export const lamivudineBands = [
  { id: "3tc-before-4-weeks", minGa: "32", minAge: "0", maxAgeExclusive: "28", mgPerKg: "2" },
  { id: "3tc-from-4-weeks", minGa: "32", minAge: "28", maxAgeInclusive: "42", mgPerKg: "4" },
] as const satisfies readonly MgKgBand[];

export const nevirapineBands = [
  { id: "nvp-ge-37", minGa: "37", minAge: "0", maxAgeInclusive: "42", mgPerKg: "6" },
  {
    id: "nvp-34-to-37-before-1-week",
    minGa: "34",
    maxGaExclusive: "37",
    minAge: "0",
    maxAgeExclusive: "7",
    mgPerKg: "4",
  },
  {
    id: "nvp-34-to-37-from-1-week",
    minGa: "34",
    maxGaExclusive: "37",
    minAge: "7",
    maxAgeInclusive: "42",
    mgPerKg: "6",
  },
  {
    id: "nvp-32-to-34-before-2-weeks",
    minGa: "32",
    maxGaExclusive: "34",
    minAge: "0",
    maxAgeExclusive: "14",
    mgPerKg: "2",
  },
  {
    id: "nvp-32-to-34-before-4-weeks",
    minGa: "32",
    maxGaExclusive: "34",
    minAge: "14",
    maxAgeExclusive: "28",
    mgPerKg: "4",
  },
  {
    id: "nvp-32-to-34-from-4-weeks",
    minGa: "32",
    maxGaExclusive: "34",
    minAge: "28",
    maxAgeInclusive: "42",
    mgPerKg: "6",
  },
] as const satisfies readonly MgKgBand[];

export const zdvSyrupBands = [
  { minKg: "2", maxKgExclusive: "3", volumeMl: "1" },
  { minKg: "3", maxKgExclusive: "4", volumeMl: "1.5" },
  { minKg: "4", maxKgExclusive: "5", volumeMl: "2" },
] as const;

function matchesGa(band: GaGate, gestationalAgeWeeks: string): boolean {
  if (band.minGa !== undefined && isLessThan(gestationalAgeWeeks, band.minGa)) return false;
  if (band.maxGaExclusive !== undefined && !isLessThan(gestationalAgeWeeks, band.maxGaExclusive)) return false;
  return true;
}

function matchesAge(band: AgeGate, postnatalAgeDays: string): boolean {
  if (band.minAge !== undefined && isLessThan(postnatalAgeDays, band.minAge)) return false;
  if (band.maxAgeExclusive !== undefined && !isLessThan(postnatalAgeDays, band.maxAgeExclusive)) return false;
  if (band.maxAgeInclusive !== undefined && isLessThan(band.maxAgeInclusive, postnatalAgeDays)) return false;
  return true;
}

export function matchBand(
  bands: readonly MgKgBand[],
  gestationalAgeWeeks: string,
  postnatalAgeDays: string,
): MgKgBand | null {
  const matches = bands.filter((band) => matchesGa(band, gestationalAgeWeeks) && matchesAge(band, postnatalAgeDays));
  if (matches.length !== 1) return null;
  return matches[0] ?? null;
}

export type SyrupBand = { volumeMl: string; concentrationMgPerMl: "10" };

export type MgKgDose =
  | {
      listed: true;
      bandId: string;
      oralMgPerKg: string;
      administeredMgPerKg: string;
      mgPerDose: string;
      route: DoseRoute;
      intervalHours: 12;
      weightBand: SyrupBand | null;
    }
  | { listed: false; reason: "outside-table-11.1" };

function syrupBand(
  gestationalAgeWeeks: string,
  postnatalAgeDays: string,
  weightKg: string,
  route: DoseRoute,
): SyrupBand | null {
  if (route !== "oral") return null;
  if (isLessThan(gestationalAgeWeeks, "35")) return null;
  if (!isLessThan(postnatalAgeDays, "28")) return null;
  const band = zdvSyrupBands.find(
    (item) => isGreaterThanOrEqual(weightKg, item.minKg) && isLessThan(weightKg, item.maxKgExclusive),
  );
  if (!band) return null;
  return { volumeMl: band.volumeMl, concentrationMgPerMl: "10" };
}

export function zidovudineDose(input: {
  gestationalAgeWeeks: string;
  weightKg: string;
  postnatalAgeDays: string;
  route: DoseRoute;
}): MgKgDose {
  const band = matchBand(zdvBands, input.gestationalAgeWeeks, input.postnatalAgeDays);
  if (!band) return { listed: false, reason: "outside-table-11.1" };
  const administeredMgPerKg = input.route === "intravenous" ? multiply(band.mgPerKg, "0.75") : band.mgPerKg;
  return {
    listed: true,
    bandId: band.id,
    oralMgPerKg: band.mgPerKg,
    administeredMgPerKg,
    mgPerDose: multiply(input.weightKg, administeredMgPerKg),
    route: input.route,
    intervalHours: 12,
    weightBand:
      band.id === "ga-ge-35"
        ? syrupBand(input.gestationalAgeWeeks, input.postnatalAgeDays, input.weightKg, input.route)
        : null,
  };
}

export function lamivudineDose(input: {
  gestationalAgeWeeks: string;
  weightKg: string;
  postnatalAgeDays: string;
}): MgKgDose {
  const band = matchBand(lamivudineBands, input.gestationalAgeWeeks, input.postnatalAgeDays);
  if (!band) return { listed: false, reason: "outside-table-11.1" };
  return {
    listed: true,
    bandId: band.id,
    oralMgPerKg: band.mgPerKg,
    administeredMgPerKg: band.mgPerKg,
    mgPerDose: multiply(input.weightKg, band.mgPerKg),
    route: "oral",
    intervalHours: 12,
    weightBand: null,
  };
}

export function nevirapineDose(input: {
  gestationalAgeWeeks: string;
  weightKg: string;
  postnatalAgeDays: string;
  hivType: "hiv-1" | "hiv-2" | "hiv-1-and-hiv-2";
}): MgKgDose {
  if (input.hivType !== "hiv-1") return { listed: false, reason: "outside-table-11.1" };
  const band = matchBand(nevirapineBands, input.gestationalAgeWeeks, input.postnatalAgeDays);
  if (!band) return { listed: false, reason: "outside-table-11.1" };
  return {
    listed: true,
    bandId: band.id,
    oralMgPerKg: band.mgPerKg,
    administeredMgPerKg: band.mgPerKg,
    mgPerDose: multiply(input.weightKg, band.mgPerKg),
    route: "oral",
    intervalHours: 12,
    weightBand: null,
  };
}

export type DolutegravirDose =
  | {
      listed: true;
      bandId: string;
      milligrams: "5" | "15";
      intervalHours: 24 | 48;
      formulation: "dispersible-tablet";
    }
  | { listed: false; reason: "outside-table-11.1" };

export function dolutegravirEligible(gestationalAgeWeeks: string, birthWeightKg: string): boolean {
  return isGreaterThanOrEqual(gestationalAgeWeeks, "37") && isGreaterThanOrEqual(birthWeightKg, "2");
}

export function dolutegravirDose(input: {
  gestationalAgeWeeks: string;
  birthWeightKg: string;
  currentWeightKg: string;
  postnatalAgeDays: string;
}): DolutegravirDose {
  if (!dolutegravirEligible(input.gestationalAgeWeeks, input.birthWeightKg)) {
    return { listed: false, reason: "outside-table-11.1" };
  }
  if (isGreaterThan(input.postnatalAgeDays, "42")) {
    return { listed: false, reason: "outside-table-11.1" };
  }
  if (isLessThan(input.postnatalAgeDays, "14")) {
    return {
      listed: true,
      bandId: "dtg-before-2-weeks",
      milligrams: "5",
      intervalHours: 48,
      formulation: "dispersible-tablet",
    };
  }
  if (isLessThan(input.postnatalAgeDays, "28")) {
    return {
      listed: true,
      bandId: "dtg-2-to-4-weeks",
      milligrams: "5",
      intervalHours: 24,
      formulation: "dispersible-tablet",
    };
  }
  if (isGreaterThanOrEqual(input.currentWeightKg, "2") && isLessThan(input.currentWeightKg, "6")) {
    return {
      listed: true,
      bandId: "dtg-from-4-weeks-under-6-kg",
      milligrams: "5",
      intervalHours: 24,
      formulation: "dispersible-tablet",
    };
  }
  if (isGreaterThanOrEqual(input.currentWeightKg, "6") && isLessThan(input.currentWeightKg, "10")) {
    return {
      listed: true,
      bandId: "dtg-from-4-weeks-6-to-10-kg",
      milligrams: "15",
      intervalHours: 24,
      formulation: "dispersible-tablet",
    };
  }
  return { listed: false, reason: "outside-table-11.1" };
}

export type RegimenAnchor =
  | { drug: "dtg"; dose: DolutegravirDose }
  | { drug: "nvp"; dose: MgKgDose }
  | { drug: "not-listed"; reason: "below-32-weeks" | "hiv-2-outside-dtg-band" };

/** Gestational-age and birth-weight band for the presumptive three-drug anchor. */
export function presumptiveAnchor(input: {
  gestationalAgeWeeks: string;
  birthWeightKg: string;
  currentWeightKg: string;
  postnatalAgeDays: string;
  hivType: "hiv-1" | "hiv-2" | "hiv-1-and-hiv-2";
}): RegimenAnchor {
  const hiv2 = input.hivType !== "hiv-1";
  if (dolutegravirEligible(input.gestationalAgeWeeks, input.birthWeightKg)) {
    return { drug: "dtg", dose: dolutegravirDose(input) };
  }
  if (hiv2) return { drug: "not-listed", reason: "hiv-2-outside-dtg-band" };
  const pretermOrLight =
    isLessThan(input.birthWeightKg, "2") ||
    (isGreaterThanOrEqual(input.gestationalAgeWeeks, "32") && isLessThan(input.gestationalAgeWeeks, "37"));
  if (!pretermOrLight || isLessThan(input.gestationalAgeWeeks, "32")) {
    return { drug: "not-listed", reason: "below-32-weeks" };
  }
  return {
    drug: "nvp",
    dose: nevirapineDose({
      gestationalAgeWeeks: input.gestationalAgeWeeks,
      weightKg: input.currentWeightKg,
      postnatalAgeDays: input.postnatalAgeDays,
      hivType: input.hivType,
    }),
  };
}
