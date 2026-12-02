import { describe, expect, it } from "vitest";

import { doseConfirmationKey } from "./dose-confirmation";

describe("newborn dose confirmation reset", () => {
  const base = { epoch: 1, weightGrams: 3200, answers: { hbsag: "positive" } };

  it("changes the key when birth weight, pathway answers, or wipe epoch change", () => {
    const start = doseConfirmationKey(base);
    expect(doseConfirmationKey({ ...base, weightGrams: 1500 })).not.toBe(start);
    expect(doseConfirmationKey({ ...base, weightGrams: null })).not.toBe(start);
    expect(doseConfirmationKey({ ...base, answers: { hbsag: "negative", admission: "no" } })).not.toBe(start);
    expect(doseConfirmationKey({ ...base, epoch: 2 })).not.toBe(start);
    expect(doseConfirmationKey(base)).toBe(start);
  });
});
