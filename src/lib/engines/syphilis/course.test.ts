import { describe, expect, it } from "vitest";

import { evaluateSyphilis, runLateCourse } from "@/lib/engines/syphilis";

const shared = {
  penicillinAllergy: false,
  desensitized: false,
  lossAfter20Weeks: false,
  pregnancyEndDay: "100" as string | null,
};

function dose(
  day: string,
  product: "bicillin-la" | "bicillin-cr" | "aqueous-crystalline" = "bicillin-la",
  millionUnits = "2.4",
) {
  return { day, product, millionUnits };
}

function early(overrides: Record<string, unknown> = {}) {
  return evaluateSyphilis({
    stage: "early",
    doses: [dose("0")],
    ...shared,
    ...overrides,
  });
}

function late(doses: ReturnType<typeof dose>[], overrides: Record<string, unknown> = {}) {
  return evaluateSyphilis({
    stage: "late",
    doses,
    ...shared,
    ...overrides,
  });
}

function neuro(overrides: Record<string, unknown> = {}) {
  return evaluateSyphilis({
    stage: "neuro",
    product: "aqueous-crystalline",
    millionUnitsPerDay: "20",
    durationDays: "12",
    courseStartDay: "0",
    ...shared,
    ...overrides,
  });
}

const banned = ["doxycycline", "azithromycin", "ceftriaxone", "amoxicillin", "tetracycline"];

describe("syphilis course", () => {
  it("accepts one 2.4 million unit Bicillin L-A dose for early syphilis", () => {
    const result = early({ pregnancyEndDay: "30" });
    expect(result.ok).toBe(true);
    if (!result.ok || result.stage !== "early") throw new Error("expected early plan");
    expect(result.requiredDoseMet).toBe(true);
    expect(result.optionalSecond).toBe("not-given");
    expect(result.restarts).toBe(0);
    expect(result.missedDoseRule).toBe("not-applied-to-the-one-dose-course");
    expect(result.fetal.status).toBe("met");
    expect(result.fetal.daysBeforeEnd).toBe("30");
    expect(result.prescribes).toBe(false);
  });

  it("treats 2.40 million units as the cited 2.4 million unit dose", () => {
    const result = early({ doses: [dose("0", "bicillin-la", "2.40")] });
    if (!result.ok || result.stage !== "early") throw new Error("expected early plan");
    expect(result.requiredDoseMet).toBe(true);
  });

  it("keeps the required early dose when the optional second dose is a week later", () => {
    const result = early({ doses: [dose("0"), dose("7")] });
    if (!result.ok || result.stage !== "early") throw new Error("expected early plan");
    expect(result.optionalSecond).toBe("cited-7-day");
    expect(result.requiredDoseMet).toBe(true);
    expect(result.restarts).toBe(0);
  });

  it("does not restart early syphilis when the optional dose is past 9 days", () => {
    const result = early({ doses: [dose("10"), dose("0")] });
    if (!result.ok || result.stage !== "early") throw new Error("expected early plan");
    expect(result.requiredDoseDay).toBe("0");
    expect(result.optionalSecond).toBe("off-interval");
    expect(result.restarts).toBe(0);
    expect(result.requiredDoseMet).toBe(true);
  });

  it("rejects Bicillin C-R and a short dose for early syphilis", () => {
    const wrongProduct = early({ doses: [dose("0", "bicillin-cr")] });
    const wrongAmount = early({ doses: [dose("0", "bicillin-la", "2.3")] });
    if (!wrongProduct.ok || wrongProduct.stage !== "early") throw new Error("expected early plan");
    if (!wrongAmount.ok || wrongAmount.stage !== "early") throw new Error("expected early plan");
    expect(wrongProduct.requiredDoseMet).toBe(false);
    expect(wrongProduct.issues.map((issue) => issue.code)).toContain("wrong-product");
    expect(wrongAmount.requiredDoseMet).toBe(false);
    expect(wrongAmount.issues.map((issue) => issue.code)).toContain("wrong-amount");
    expect(wrongProduct.fetal.status).toBe("course-incomplete");
    expect(wrongProduct.bicillinCrInadequate).toBe(true);
    expect(wrongAmount.bicillinCrInadequate).toBe(false);
  });

  it("uses the first acceptable early dose after a wrong product", () => {
    const result = early({ doses: [dose("0", "bicillin-cr"), dose("7")] });
    if (!result.ok || result.stage !== "early") throw new Error("expected early plan");
    expect(result.requiredDoseDay).toBe("7");
    expect(result.requiredDoseMet).toBe(true);
    expect(result.bicillinCrInadequate).toBe(true);
  });

  it.each([
    ["29", "not-met"],
    ["30", "met"],
  ] as const)("judges fetal adequacy at %s days as %s", (day, status) => {
    const result = early({ pregnancyEndDay: day });
    if (!result.ok || result.stage !== "early") throw new Error("expected early plan");
    expect(result.fetal.status).toBe(status);
  });

  it("drops the fetal line after a loss past 20 weeks and when the end day is unknown", () => {
    const loss = early({ lossAfter20Weeks: true, pregnancyEndDay: "10" });
    const unknown = early({ pregnancyEndDay: null });
    if (!loss.ok || loss.stage !== "early" || !unknown.ok || unknown.stage !== "early") {
      throw new Error("expected early plans");
    }
    expect(loss.fetal).toEqual({ status: "not-used", daysBeforeEnd: null });
    expect(loss.requiredDoseMet).toBe(true);
    expect(unknown.fetal.status).toBe("not-assessed");
  });

  it("completes late syphilis at 7-day and 9-day intervals", () => {
    const optimal = late([dose("0"), dose("7"), dose("14")]);
    const edge = late([dose("0"), dose("9"), dose("18")]);
    if (!optimal.ok || optimal.stage !== "late" || !edge.ok || edge.stage !== "late") {
      throw new Error("expected late plans");
    }
    expect(optimal.complete).toBe(true);
    expect(optimal.state).toBe("complete");
    expect(optimal.restarts).toBe(0);
    expect(optimal.gaps.every((gap) => gap.optimal)).toBe(true);
    expect(edge.complete).toBe(true);
    expect(edge.gaps.every((gap) => gap.acceptable && !gap.optimal)).toBe(true);
    expect(optimal.missedDoseRule).toBe("greater-than-9-days-restarts-the-full-course");
  });

  it("restarts the full late course when any interval is over 9 days", () => {
    const gap = late([dose("0"), dose("10")]);
    const restarted = late([dose("0"), dose("7"), dose("17")]);
    const snapshot = runLateCourse([dose("0"), dose("10")]);
    if (!gap.ok || gap.stage !== "late" || !restarted.ok || restarted.stage !== "late") {
      throw new Error("expected late plans");
    }
    expect(gap.complete).toBe(false);
    expect(gap.state).toBe("collecting");
    expect(gap.restarts).toBe(1);
    expect(gap.seriesDays).toEqual(["10"]);
    expect(gap.voidedDays).toEqual(["0"]);
    expect(gap.issues.map((issue) => issue.code)).toContain("interval-over-9-days");
    expect(restarted.restarts).toBe(1);
    expect(restarted.seriesDays).toEqual(["17"]);
    expect(snapshot.value).toBe("collecting");
    expect(snapshot.context.restarts).toBe(1);
  });

  it("completes only the series that starts after a missed dose", () => {
    const result = late([dose("0"), dose("10"), dose("17"), dose("24")], { pregnancyEndDay: "40" });
    const short = late([dose("0"), dose("10"), dose("17"), dose("24")], { pregnancyEndDay: "39" });
    const finished = runLateCourse([dose("0"), dose("10"), dose("17"), dose("24")]);
    if (!result.ok || result.stage !== "late" || !short.ok || short.stage !== "late") {
      throw new Error("expected late plans");
    }
    expect(finished.value).toBe("complete");
    expect(result.complete).toBe(true);
    expect(result.restarts).toBe(1);
    expect(result.voidedDays).toEqual(["0"]);
    expect(result.seriesDays).toEqual(["10", "17", "24"]);
    expect(result.fetal).toEqual({ status: "met", daysBeforeEnd: "30" });
    expect(short.fetal).toEqual({ status: "not-met", daysBeforeEnd: "29" });
  });

  it("counts a second missed interval and does not call an open series adequate", () => {
    const result = late([dose("0"), dose("10"), dose("21")], { pregnancyEndDay: "80" });
    if (!result.ok || result.stage !== "late") throw new Error("expected late plan");
    expect(result.restarts).toBe(2);
    expect(result.seriesDays).toEqual(["21"]);
    expect(result.voidedDays).toEqual(["0", "10"]);
    expect(result.complete).toBe(false);
    expect(result.fetal.status).toBe("course-incomplete");
  });

  it("asks for desensitization and does not list another antimicrobial", () => {
    const earlyAllergy = early({
      penicillinAllergy: true,
      doses: [dose("0"), dose("7"), dose("14")],
    });
    const lateAllergy = late([dose("0"), dose("7"), dose("14")], { penicillinAllergy: true });
    const neuroAllergy = neuro({ penicillinAllergy: true });
    for (const result of [earlyAllergy, lateAllergy, neuroAllergy]) {
      expect(result.ok).toBe(true);
      if (!result.ok) continue;
      expect(result.state).toBe("desensitization");
      expect(result.alternativesListed).toEqual([]);
      const text = JSON.stringify(result).toLowerCase();
      for (const drug of banned) expect(text.includes(drug)).toBe(false);
    }
    if (!lateAllergy.ok || lateAllergy.stage !== "late") throw new Error("expected late plan");
    expect(lateAllergy.complete).toBe(false);
    expect(lateAllergy.restarts).toBe(0);
  });

  it("evaluates penicillin after desensitization", () => {
    const result = late([dose("0"), dose("7"), dose("14")], { penicillinAllergy: true, desensitized: true });
    if (!result.ok || result.stage !== "late") throw new Error("expected late plan");
    expect(result.allergy).toBe("desensitized");
    expect(result.complete).toBe(true);
  });

  it("matches the intravenous neurosyphilis range and rejects benzathine alone", () => {
    const matched = neuro({ pregnancyEndDay: "30" });
    const benzathine = neuro({ product: "bicillin-la" });
    if (!matched.ok || matched.stage !== "neuro" || !benzathine.ok || benzathine.stage !== "neuro") {
      throw new Error("expected neuro plans");
    }
    expect(matched.matchesCitedCourse).toBe(true);
    expect(matched.fetal.status).toBe("met");
    expect(matched.benzathineAloneEnough).toBe(false);
    expect(benzathine.matchesCitedCourse).toBe(false);
    expect(benzathine.benzathineAloneEnough).toBe(false);
    expect(benzathine.aqueous).toBe(false);
    expect(matched.bicillinCrInadequate).toBe(false);
    const bicillinCr = neuro({ product: "bicillin-cr" });
    if (!bicillinCr.ok || bicillinCr.stage !== "neuro") throw new Error("expected neuro plan");
    expect(bicillinCr.bicillinCrInadequate).toBe(true);
    expect(bicillinCr.aqueous).toBe(false);
  });

  it.each([
    [{ millionUnitsPerDay: "18", durationDays: "10" }, true],
    [{ millionUnitsPerDay: "24", durationDays: "14" }, true],
    [{ millionUnitsPerDay: "17.9", durationDays: "10" }, false],
    [{ millionUnitsPerDay: "24.1", durationDays: "14" }, false],
    [{ millionUnitsPerDay: "20", durationDays: "9" }, false],
    [{ millionUnitsPerDay: "20", durationDays: "15" }, false],
  ] as const)("neurosyphilis bounds %j", (overrides, matches) => {
    const result = neuro(overrides);
    if (!result.ok || result.stage !== "neuro") throw new Error("expected neuro plan");
    expect(result.matchesCitedCourse).toBe(matches);
  });

  it("rejects a case the schema does not describe", () => {
    const result = evaluateSyphilis({ stage: "latent" });
    expect(result.ok).toBe(false);
  });
});
