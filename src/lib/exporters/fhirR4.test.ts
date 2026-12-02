import type { Bundle, ImmunizationRecommendation, Resource } from "@medplum/fhirtypes";
import { describe, expect, it } from "vitest";

import { planBirthDose } from "@/lib/engines/hbv";
import { evaluateHiv, preferredMaternalArt } from "@/lib/engines/hiv";
import type { HivCase } from "@/lib/engines/hiv/schema";
import { notAPrescription } from "@/lib/engines/result";
import { evaluateSyphilis } from "@/lib/engines/syphilis";

import { exportFhirBundle, type FhirSession } from "./fhirR4";

const shared = {
  penicillinAllergy: false,
  desensitized: false,
  lossAfter20Weeks: false,
  pregnancyEndDay: "100",
};

function infant(overrides: Partial<HivCase> = {}): HivCase {
  return {
    maxRnaFrom20Weeks: "40",
    maxRnaLast4Weeks: "40",
    presumedViremiaLast4Weeks: false,
    earlyInfection: false,
    unconfirmedPositive: false,
    supplementalResult: "not-applicable",
    hivType: "hiv-1",
    gestationalAgeWeeks: "38",
    birthWeightKg: "3.2",
    currentWeightKg: "3.2",
    postnatalAgeDays: "0",
    route: "oral",
    birthNat: "not-done",
    breastfeeding: false,
    ...overrides,
  };
}

function session(): FhirSession {
  return {
    sessionId: "11111111-1111-4111-8111-111111111111",
    updatedAt: "2026-12-01T18:00:00.000Z",
    weightGrams: 3200,
    pathwayId: "hiv",
    selection: { hiv: "hiv-2", syphilis: "syphilis-2", hbv: "hbv-2" },
    stepTitles: { hiv: "HIV step 2", syphilis: "Syphilis step 2", hbv: "Hepatitis B step 2" },
  };
}

function resources(bundle: Bundle): Resource[] {
  return bundle.entry?.flatMap((entry) => (entry.resource ? [entry.resource] : [])) ?? [];
}

function ofType<T extends Resource["resourceType"]>(bundle: Bundle, resourceType: T) {
  return resources(bundle).filter(
    (resource): resource is Extract<Resource, { resourceType: T }> => resource.resourceType === resourceType,
  );
}

function intents(value: unknown, found: string[] = []): string[] {
  if (!value || typeof value !== "object") return found;
  if (Array.isArray(value)) {
    for (const item of value) intents(item, found);
    return found;
  }
  const record = value as Record<string, unknown>;
  if (typeof record.intent === "string") found.push(record.intent);
  for (const item of Object.values(record)) intents(item, found);
  return found;
}

function hivPlan(overrides: Partial<HivCase> = {}) {
  const result = evaluateHiv(infant(overrides));
  if (!result.ok) throw new Error(result.issues.join("; "));
  return result;
}

function syphilis(input: unknown) {
  const result = evaluateSyphilis(input);
  if (!result.ok) throw new Error(result.issues.join("; "));
  return result;
}

describe("FHIR R4 session export", () => {
  it("exports an anonymous session as decision support", () => {
    const bundle = exportFhirBundle({ session: session() });
    expect(bundle.resourceType).toBe("Bundle");
    expect(bundle.type).toBe("collection");

    const patient = ofType(bundle, "Patient")[0];
    expect(patient?.id).toBe("newborn");
    expect(patient?.identifier?.[0]?.value).toBe(session().sessionId);
    expect(patient?.name).toBeUndefined();
    expect(patient?.birthDate).toBeUndefined();

    const mother = ofType(bundle, "RelatedPerson")[0];
    expect(mother?.id).toBe("mother");
    expect(mother?.patient?.reference).toBe("Patient/newborn");
    expect(mother?.relationship?.[0]?.coding?.[0]).toMatchObject({
      system: "http://terminology.hl7.org/CodeSystem/v3-RoleCode",
      code: "NMTH",
      display: "natural mother",
    });

    const weight = ofType(bundle, "Observation")[0];
    expect(weight?.code.coding?.[0]?.code).toBe("29463-7");
    expect(weight?.valueQuantity).toMatchObject({ value: 3200, code: "g" });
    expect(weight?.subject?.reference).toBe("Patient/newborn");
    expect(weight?.focus).toBeUndefined();
    expect(bundle.entry?.find((entry) => entry.resource?.resourceType === "Patient")?.fullUrl).toBe("Patient/newborn");
    expect(bundle.entry?.find((entry) => entry.resource?.resourceType === "RelatedPerson")?.fullUrl).toBe(
      "RelatedPerson/mother",
    );

    const carePlan = ofType(bundle, "CarePlan")[0];
    expect(carePlan?.status).toBe("draft");
    expect(carePlan?.intent).toBe("proposal");
    expect(carePlan?.description).toContain(notAPrescription.statement);
    expect(ofType(bundle, "MedicationRequest")).toEqual([]);
    expect(ofType(bundle, "Immunization")).toEqual([]);

    const urls = bundle.entry?.map((entry) => entry.fullUrl);
    expect(new Set(urls).size).toBe(urls?.length);
    expect(intents(bundle)).not.toContain("order");
  });

  it("reports low-risk zidovudine as a draft proposal", () => {
    const bundle = exportFhirBundle({ session: session(), hiv: hivPlan() });
    const requests = ofType(bundle, "MedicationRequest");
    expect(requests.map((request) => request.medicationCodeableConcept?.coding?.[0]?.code)).toEqual(["11413"]);
    expect(requests[0]).toMatchObject({ status: "draft", intent: "proposal", doNotPerform: false });
    expect(requests[0]?.dosageInstruction?.[0]?.doseAndRate?.[0]?.doseQuantity?.value).toBe(12.8);
    expect(requests[0]?.subject?.reference).toBe("Patient/newborn");
    expect(requests[0]?.note?.some((note) => note.text === notAPrescription.statement)).toBe(true);
    expect(requests[0]?.note?.some((note) => note.text?.includes("within 6 hours of birth"))).toBe(true);
    expect(requests[0]?.extension).toContainEqual({ url: "urn:triple-elimination:prescribes", valueBoolean: false });
  });

  it("keeps an unselected panel as options", () => {
    const bundle = exportFhirBundle({ session: session(), hiv: hivPlan({ earlyInfection: true }) });
    const requests = ofType(bundle, "MedicationRequest");
    expect(requests.length).toBeGreaterThan(1);
    expect(requests.every((request) => request.intent === "option" && request.status === "draft")).toBe(true);
  });

  it("reports a presumptive regimen without turning it into an order", () => {
    const bundle = exportFhirBundle({
      session: session(),
      hiv: hivPlan({ maxRnaFrom20Weeks: "80", maxRnaLast4Weeks: "80" }),
    });
    const requests = ofType(bundle, "MedicationRequest");
    expect(requests.map((request) => request.intent)).toEqual(["proposal", "proposal", "proposal"]);
    expect(requests.map((request) => request.medicationCodeableConcept?.coding?.[0]?.code)).toEqual([
      "11413",
      "68244",
      "1433868",
    ]);
    expect(requests.every((request) => request.status === "draft")).toBe(true);
  });

  it("recommends hepatitis B vaccine and immune globulin without recording administration", () => {
    const birthDose = planBirthDose({ weightGrams: "3200", hbsag: "positive" });
    if (!birthDose.ok) throw new Error("expected a birth-dose plan");
    const bundle = exportFhirBundle({ session: session(), birthDose });
    const recommendation = ofType(bundle, "ImmunizationRecommendation")[0];
    expect(vaccineCodes(recommendation)).toEqual(["08", "30"]);
    expect(recommendation?.patient?.reference).toBe("Patient/newborn");
    expect(recommendation?.recommendation[0]?.description).toContain("0.5 mL");
    expect(recommendation?.recommendation[0]?.description).toContain("separate thigh");
    expect(recommendation?.recommendation[0]?.description).toContain("adult 1.0 mL");
    expect(ofType(bundle, "Immunization")).toEqual([]);
    const hbsag = ofType(bundle, "Observation").find((item) => item.id === "maternal-hbsag");
    expect(hbsag?.subject?.reference).toBe("Patient/newborn");
    expect(hbsag?.focus?.[0]?.reference).toBe("RelatedPerson/mother");
    expect(hbsag?.valueString).toBe("positive");
  });

  it("defers the birth dose for a low-weight infant of a negative mother and omits immune globulin", () => {
    const birthDose = planBirthDose({ weightGrams: "1500", hbsag: "negative" });
    if (!birthDose.ok) throw new Error("expected a birth-dose plan");
    const bundle = exportFhirBundle({ session: session(), birthDose });
    const recommendation = ofType(bundle, "ImmunizationRecommendation")[0];
    expect(vaccineCodes(recommendation)).toEqual(["08"]);
    expect(recommendation?.recommendation[0]?.forecastStatus.coding?.[0]?.code).toBe("deferred");
    expect(recommendation?.recommendation[0]?.description).toContain("hospital discharge");
  });

  it("records a completed early penicillin dose as maternal history, not a newborn order", () => {
    const plan = syphilis({
      stage: "early",
      doses: [{ day: "0", product: "bicillin-la", millionUnits: "2.4" }],
      ...shared,
    });
    const bundle = exportFhirBundle({ session: session(), syphilis: plan });
    const history = ofType(bundle, "Observation").find((item) => item.id === "maternal-syphilis-treatment");
    expect(history?.subject?.reference).toBe("Patient/newborn");
    expect(history?.focus?.[0]?.reference).toBe("RelatedPerson/mother");
    expect(history?.valueString).toContain("maternal history");
    expect(history?.valueString).not.toContain("Bicillin C-R");
    expect(ofType(bundle, "MedicationStatement")).toEqual([]);
    expect(ofType(bundle, "MedicationRequest")).toEqual([]);
  });

  it("flags inadvertent Bicillin C-R as inadequate maternal treatment", () => {
    const plan = syphilis({
      stage: "early",
      doses: [{ day: "0", product: "bicillin-cr", millionUnits: "2.4" }],
      ...shared,
    });
    const bundle = exportFhirBundle({ session: session(), syphilis: plan });
    const history = ofType(bundle, "Observation").find((item) => item.id === "maternal-syphilis-treatment");
    expect(history?.valueString).toContain("Inadvertent Bicillin C-R is inadequate maternal treatment.");
    expect(history?.focus?.[0]?.reference).toBe("RelatedPerson/mother");
    expect(ofType(bundle, "MedicationRequest")).toEqual([]);
    expect(ofType(bundle, "MedicationStatement")).toEqual([]);
  });

  it("points maternal labs at the newborn subject and the mother focus", () => {
    const bundle = exportFhirBundle({
      session: session(),
      maternalLabs: {
        rprTiter: "1:8",
        vdrlTiter: "1:4",
        hivRnaCopiesPerMl: "40",
        hbsag: "positive",
        hbvDnaIuPerMl: "200000",
      },
    });
    const labs = ofType(bundle, "Observation").filter((item) => item.id?.startsWith("maternal-"));
    expect(labs.map((item) => item.id).sort()).toEqual([
      "maternal-hbsag",
      "maternal-hbv-dna",
      "maternal-hiv-rna",
      "maternal-rpr",
      "maternal-vdrl",
    ]);
    for (const lab of labs) {
      expect(lab.subject?.reference).toBe("Patient/newborn");
      expect(lab.focus?.[0]?.reference).toBe("RelatedPerson/mother");
    }
    const guidance = ofType(bundle, "GuidanceResponse")[0];
    expect(guidance?.subject?.reference).toBe("Patient/newborn");
    for (const reference of references(bundle)) {
      if (reference === "Patient/newborn" || reference === "RelatedPerson/mother") {
        expect(bundle.entry?.some((entry) => entry.fullUrl === reference)).toBe(true);
      }
    }
    expect(
      bundle.entry?.every((entry) => entry.fullUrl === `${entry.resource?.resourceType}/${entry.resource?.id}`),
    ).toBe(true);
  });

  it("does not export an alternative when penicillin desensitization is still required", () => {
    const plan = syphilis({
      stage: "early",
      doses: [{ day: "0", product: "bicillin-la", millionUnits: "2.4" }],
      ...shared,
      penicillinAllergy: true,
      desensitized: false,
    });
    const bundle = exportFhirBundle({ session: session(), syphilis: plan });
    expect(ofType(bundle, "MedicationRequest")).toEqual([]);
    expect(ofType(bundle, "MedicationStatement")).toEqual([]);
    expect(carePlanText(bundle)).toContain("desensitization");
  });

  it("names a maternal regimen class without a medication request", () => {
    const plan = preferredMaternalArt({ naive: true, cabLaPrep: "no" });
    if (!plan.ok) throw new Error(plan.issues.join("; "));
    const bundle = exportFhirBundle({ session: session(), maternalArt: plan });
    expect(ofType(bundle, "MedicationRequest")).toEqual([]);
    expect(carePlanText(bundle)).toContain("dolutegravir-plus-tdf-or-taf-plus-ftc-or-3tc");
  });
});

function vaccineCodes(recommendation: ImmunizationRecommendation | undefined): string[] {
  return (
    recommendation?.recommendation.flatMap(
      (item) => item.vaccineCode?.flatMap((concept) => concept.coding?.map((coding) => coding.code ?? "") ?? []) ?? [],
    ) ?? []
  );
}

function references(value: unknown, found: string[] = []): string[] {
  if (!value || typeof value !== "object") return found;
  if (Array.isArray(value)) {
    for (const item of value) references(item, found);
    return found;
  }
  const record = value as Record<string, unknown>;
  if (typeof record.reference === "string") found.push(record.reference);
  for (const item of Object.values(record)) references(item, found);
  return found;
}

function carePlanText(bundle: Bundle): string {
  return (
    ofType(bundle, "CarePlan")[0]
      ?.note?.map((note) => note.text ?? "")
      .join(" ") ?? ""
  );
}
