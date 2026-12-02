import { describe, expect, it } from "vitest";

import { createSessionRecord, parseDexieSession, parseLegacyVault } from "./record";

describe("session records", () => {
  it("rejects a legacy vault that is not version 1", () => {
    expect(
      parseLegacyVault(JSON.stringify({ version: 2, weightGrams: 3200, pathwayId: "hiv", selection: {} })),
    ).toBeNull();
  });

  it("reads a legacy vault without a session id", () => {
    expect(
      parseLegacyVault(
        JSON.stringify({
          version: 1,
          weightGrams: 3200,
          pathwayId: "hbv",
          selection: { hiv: "hiv-2", syphilis: "syphilis-2", hbv: "hbv-1" },
        }),
      ),
    ).toEqual({
      weightGrams: 3200,
      pathwayId: "hbv",
      selection: { hiv: "hiv-2", syphilis: "syphilis-2", hbv: "hbv-1" },
    });
  });

  it("accepts a Dexie session and rejects a malformed id", () => {
    const record = createSessionRecord({
      sessionId: "11111111-1111-4111-8111-111111111111",
      updatedAt: "2026-12-01T18:00:00.000Z",
      weightGrams: 2500,
      pathwayId: "syphilis",
      selection: { hiv: "hiv-2", syphilis: "syphilis-1", hbv: "hbv-2" },
    });
    expect(parseDexieSession(record)?.sessionId).toBe(record.sessionId);
    expect(parseDexieSession({ ...record, sessionId: "local-session" })).toBeNull();
  });
});
