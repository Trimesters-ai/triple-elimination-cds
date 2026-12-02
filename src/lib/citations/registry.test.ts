import { describe, expect, it } from "vitest";

import { citationIds, getCitation, listCitations } from "@/lib/citations/registry";
import { evaluateMaternalHbv, planBirthDose } from "@/lib/engines/hbv";
import { evaluateHiv, preferredMaternalArt } from "@/lib/engines/hiv";
import { evaluateSyphilis, newbornPenicillinPlan } from "@/lib/engines/syphilis";

describe("citation registry", () => {
  it("lists each cited source once", () => {
    const citations = listCitations();
    expect(new Set(citationIds).size).toBe(citationIds.length);
    expect(citations).toHaveLength(citationIds.length);
    for (const id of citationIds) {
      const citation = getCitation(id);
      expect(citation.url.startsWith("https://")).toBe(true);
      expect(citations.some((item) => item.id === id && item.title === citation.title)).toBe(true);
    }
  });

  it("resolves the citations attached to each engine", () => {
    const syphilis = evaluateSyphilis({
      stage: "early",
      doses: [{ day: "0", millionUnits: "2.4", product: "bicillin-la" }],
      penicillinAllergy: false,
      desensitized: false,
      lossAfter20Weeks: false,
      pregnancyEndDay: "40",
    });
    const hiv = evaluateHiv({
      maxRnaFrom20Weeks: "40",
      maxRnaLast4Weeks: "40",
      presumedViremiaLast4Weeks: false,
      earlyInfection: false,
      unconfirmedPositive: false,
      supplementalResult: "not-applicable",
      hivType: "hiv-1",
      gestationalAgeWeeks: "38",
      birthWeightKg: "3",
      currentWeightKg: "3",
      postnatalAgeDays: "0",
      route: "oral",
      birthNat: "not-done",
      breastfeeding: false,
    });
    const maternalArt = preferredMaternalArt({ naive: true, cabLaPrep: "no" });
    const birth = planBirthDose({ weightGrams: "2500", hbsag: "negative" });
    const maternalHbv = evaluateMaternalHbv({
      hbsag: "negative",
      gestationalAgeWeeks: null,
      atBirth: false,
      admission: "no",
      admissionResult: null,
      dna: null,
      hbeag: null,
    });
    const newbornPenicillin = newbornPenicillinPlan("3.2");

    for (const result of [syphilis, hiv, maternalArt, birth, maternalHbv, newbornPenicillin]) {
      expect(result.ok).toBe(true);
      if (!result.ok) continue;
      expect(result.prescribes).toBe(false);
      expect(result.citations.length).toBeGreaterThan(0);
      for (const id of result.citations) {
        expect(getCitation(id).id).toBe(id);
      }
    }
  });
});
