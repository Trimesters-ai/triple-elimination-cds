export const LOCAL_SESSION_KEY = "local" as const;

export const SESSION_VERSION = 1 as const;

export const sessionPathwayIds = ["hiv", "syphilis", "hbv"] as const;

export type SessionPathwayId = (typeof sessionPathwayIds)[number];

export type CdsSessionRecord = {
  id: typeof LOCAL_SESSION_KEY;
  sessionId: string;
  version: typeof SESSION_VERSION;
  updatedAt: string;
  weightGrams: number | null;
  pathwayId: SessionPathwayId;
  selection: Record<SessionPathwayId, string>;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isSessionUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

export function isSessionPathwayId(value: string): value is SessionPathwayId {
  return sessionPathwayIds.some((id) => id === value);
}

export function createSessionRecord(
  fields: {
    sessionId?: string;
    updatedAt?: string;
    weightGrams?: number | null;
    pathwayId?: SessionPathwayId;
    selection?: Record<SessionPathwayId, string>;
  } = {},
): CdsSessionRecord {
  return {
    id: LOCAL_SESSION_KEY,
    sessionId: fields.sessionId ?? crypto.randomUUID(),
    version: SESSION_VERSION,
    updatedAt: fields.updatedAt ?? new Date().toISOString(),
    weightGrams: fields.weightGrams ?? null,
    pathwayId: fields.pathwayId ?? "hiv",
    selection: fields.selection ?? { hiv: "", syphilis: "", hbv: "" },
  };
}

export function isWeightGrams(value: unknown): value is number | null {
  return value === null || (typeof value === "number" && Number.isFinite(value) && value >= 0);
}

export function parseDexieSession(value: unknown): CdsSessionRecord | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Partial<CdsSessionRecord>;
  if (record.id !== LOCAL_SESSION_KEY || record.version !== SESSION_VERSION) return null;
  if (typeof record.sessionId !== "string" || !isSessionUuid(record.sessionId)) return null;
  if (typeof record.updatedAt !== "string" || Number.isNaN(Date.parse(record.updatedAt))) return null;
  if (typeof record.pathwayId !== "string" || !isSessionPathwayId(record.pathwayId)) return null;
  if (!isWeightGrams(record.weightGrams)) return null;
  const selection = parseSelection(record.selection);
  if (!selection) return null;
  return {
    id: LOCAL_SESSION_KEY,
    sessionId: record.sessionId,
    version: SESSION_VERSION,
    updatedAt: new Date(record.updatedAt).toISOString(),
    weightGrams: record.weightGrams,
    pathwayId: record.pathwayId,
    selection,
  };
}

export type LegacyVault = {
  weightGrams: number | null;
  pathwayId: SessionPathwayId;
  selection: Record<SessionPathwayId, string>;
};

export function parseLegacyVault(raw: string | null): LegacyVault | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const record = parsed as {
      version?: unknown;
      weightGrams?: unknown;
      pathwayId?: unknown;
      selection?: unknown;
    };
    if (record.version !== 1) return null;
    if (typeof record.pathwayId !== "string" || !isSessionPathwayId(record.pathwayId)) return null;
    if (!isWeightGrams(record.weightGrams)) return null;
    const selection = parseSelection(record.selection);
    if (!selection) return null;
    return { weightGrams: record.weightGrams, pathwayId: record.pathwayId, selection };
  } catch {
    return null;
  }
}

function parseSelection(value: unknown): Record<SessionPathwayId, string> | null {
  if (!value || typeof value !== "object") return null;
  const source = value as Partial<Record<SessionPathwayId, unknown>>;
  const selection = { hiv: "", syphilis: "", hbv: "" };
  for (const pathwayId of sessionPathwayIds) {
    const stepId = source[pathwayId];
    if (stepId === undefined) continue;
    if (typeof stepId !== "string" || stepId.length === 0 || stepId.length > 80) return null;
    selection[pathwayId] = stepId;
  }
  return selection;
}
