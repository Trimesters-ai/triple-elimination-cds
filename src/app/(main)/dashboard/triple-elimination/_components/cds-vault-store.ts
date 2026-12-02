"use client";

import { create } from "zustand";

import { getLocalStorageValue, setLocalStorageValue } from "@/lib/local-storage.client";
import { deleteLocalSession, readLocalSession, saveLocalSession } from "@/lib/session/db";
import {
  type CdsSessionRecord,
  createSessionRecord,
  isWeightGrams,
  parseDexieSession,
  parseLegacyVault,
} from "@/lib/session/record";

import type { PathwayId } from "../_lib/types";
import { defaultSelection, isPathwayId, isSelectableStep, PATHWAY_IDS } from "./placeholder-pathways";

export type LiveCitation = {
  pathwayId: PathwayId;
  stepId: string;
  title: string;
  prompt: string;
  note: string;
};

export const VAULT_KEY = "triple-elimination-cds-vault";
const SESSION_BACKUP_KEY = "triple-elimination-cds-session";

type CdsVaultState = {
  hydrated: boolean;
  sessionId: string;
  updatedAt: string;
  weightGrams: number | null;
  pathwayId: PathwayId;
  selection: Record<PathwayId, string>;
  citationOpen: boolean;
  lockNotice: string;
  focusNonce: number;
  epoch: number;
  liveCitation: LiveCitation | null;
  hydrate: () => void;
  setPathway: (pathwayId: PathwayId) => void;
  setWeightGrams: (weightGrams: number | null) => void;
  selectStep: (pathwayId: PathwayId, stepId: string) => void;
  setCitationOpen: (open: boolean) => void;
  setLockNotice: (notice: string) => void;
  setLiveCitation: (citation: LiveCitation) => void;
  wipe: () => void;
};

const initialRecord = createSessionRecord({ selection: defaultSelection() });

let generation = 0;
let chain: Promise<void> = Promise.resolve();

function logStoreError(error: unknown) {
  if (process.env.NODE_ENV !== "production") {
    console.error("[cds-session] Failed to use IndexedDB:", error);
  }
}

function enqueue(task: () => Promise<void>) {
  chain = chain.then(task).catch((error) => {
    logStoreError(error);
  });
}

function snapshot(state: CdsVaultState): CdsSessionRecord {
  return {
    id: "local",
    sessionId: state.sessionId,
    version: 1,
    updatedAt: state.updatedAt,
    weightGrams: state.weightGrams,
    pathwayId: state.pathwayId,
    selection: state.selection,
  };
}

function writeBackup(record: CdsSessionRecord) {
  setLocalStorageValue(SESSION_BACKUP_KEY, JSON.stringify(record));
}

function readBackup(): CdsSessionRecord | null {
  const raw = getLocalStorageValue(SESSION_BACKUP_KEY);
  if (!raw) return null;
  try {
    return parseDexieSession(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

function removeBrowserCopies() {
  try {
    window.localStorage.removeItem(VAULT_KEY);
    window.localStorage.removeItem(SESSION_BACKUP_KEY);
  } catch (error) {
    logStoreError(error);
  }
}

async function commit(record: CdsSessionRecord) {
  try {
    await saveLocalSession(record);
    removeBrowserCopies();
  } catch (error) {
    logStoreError(error);
    writeBackup(record);
  }
}

function persist(state: CdsVaultState, gen: number) {
  if (!state.hydrated) return;
  const record = snapshot(state);
  enqueue(async () => {
    if (gen !== generation) return;
    await commit(record);
  });
}

function sanitize(
  record: CdsSessionRecord,
): Pick<CdsVaultState, "sessionId" | "updatedAt" | "weightGrams" | "pathwayId" | "selection"> {
  const selection = defaultSelection();
  for (const pathwayId of PATHWAY_IDS) {
    const stepId = record.selection[pathwayId];
    if (typeof stepId === "string" && isSelectableStep(pathwayId, stepId)) {
      selection[pathwayId] = stepId;
    }
  }
  return {
    sessionId: record.sessionId,
    updatedAt: record.updatedAt,
    weightGrams: isWeightGrams(record.weightGrams) ? record.weightGrams : null,
    pathwayId: isPathwayId(record.pathwayId) ? record.pathwayId : "hiv",
    selection,
  };
}

async function loadRecord(): Promise<{ record: CdsSessionRecord; persist: boolean }> {
  try {
    const stored = parseDexieSession(await readLocalSession());
    if (stored) return { record: stored, persist: false };
  } catch (error) {
    logStoreError(error);
  }

  const backup = readBackup();
  if (backup) return { record: backup, persist: true };

  const legacy = parseLegacyVault(getLocalStorageValue(VAULT_KEY));
  if (legacy) {
    return {
      record: createSessionRecord({
        weightGrams: legacy.weightGrams,
        pathwayId: legacy.pathwayId,
        selection: legacy.selection,
      }),
      persist: true,
    };
  }

  return { record: createSessionRecord({ selection: defaultSelection() }), persist: true };
}

function sameClinical(
  record: CdsSessionRecord,
  next: Pick<CdsSessionRecord, "sessionId" | "weightGrams" | "pathwayId" | "selection">,
): boolean {
  return (
    record.sessionId === next.sessionId &&
    record.weightGrams === next.weightGrams &&
    record.pathwayId === next.pathwayId &&
    PATHWAY_IDS.every((pathwayId) => record.selection[pathwayId] === next.selection[pathwayId])
  );
}

function cleared(): Pick<
  CdsVaultState,
  | "sessionId"
  | "updatedAt"
  | "weightGrams"
  | "pathwayId"
  | "selection"
  | "citationOpen"
  | "lockNotice"
  | "focusNonce"
  | "liveCitation"
> {
  const record = createSessionRecord({ selection: defaultSelection() });
  return {
    sessionId: record.sessionId,
    updatedAt: record.updatedAt,
    weightGrams: null,
    pathwayId: "hiv",
    selection: defaultSelection(),
    citationOpen: false,
    lockNotice: "",
    focusNonce: 0,
    liveCitation: null,
  };
}

export const useCdsVault = create<CdsVaultState>((set, get) => ({
  hydrated: false,
  sessionId: initialRecord.sessionId,
  updatedAt: initialRecord.updatedAt,
  weightGrams: null,
  pathwayId: "hiv",
  selection: defaultSelection(),
  citationOpen: false,
  lockNotice: "",
  focusNonce: 0,
  epoch: 0,
  liveCitation: null,

  hydrate: () => {
    if (get().hydrated) return;
    const gen = generation;
    enqueue(async () => {
      if (gen !== generation || get().hydrated) return;
      const loaded = await loadRecord();
      if (gen !== generation || get().hydrated) return;
      const next = sanitize(loaded.record);
      set({ hydrated: true, ...next });
      if (loaded.persist || !sameClinical(loaded.record, next)) {
        await commit(snapshot(get()));
      }
    });
  },

  setPathway: (pathwayId) => {
    if (!get().hydrated) return;
    const gen = generation;
    set({ pathwayId, lockNotice: "", updatedAt: new Date().toISOString() });
    persist(get(), gen);
  },

  setWeightGrams: (weightGrams) => {
    if (!get().hydrated) return;
    const gen = generation;
    set({ weightGrams, updatedAt: new Date().toISOString() });
    persist(get(), gen);
  },

  selectStep: (pathwayId, stepId) => {
    if (!get().hydrated || !isSelectableStep(pathwayId, stepId)) return;
    const gen = generation;
    set((state) => ({
      selection: { ...state.selection, [pathwayId]: stepId },
      lockNotice: "",
      focusNonce: state.focusNonce + 1,
      updatedAt: new Date().toISOString(),
    }));
    persist(get(), gen);
  },

  setCitationOpen: (citationOpen) => set({ citationOpen }),

  setLockNotice: (lockNotice) => set({ lockNotice }),

  setLiveCitation: (citation) => {
    const current = get().liveCitation;
    if (
      current?.pathwayId === citation.pathwayId &&
      current.stepId === citation.stepId &&
      current.title === citation.title &&
      current.prompt === citation.prompt &&
      current.note === citation.note
    ) {
      return;
    }
    set({ liveCitation: citation });
  },

  wipe: () => {
    generation += 1;
    const gen = generation;
    const next = cleared();
    removeBrowserCopies();
    set((state) => ({
      ...next,
      hydrated: true,
      epoch: state.epoch + 1,
    }));
    const record = snapshot(get());
    enqueue(async () => {
      if (gen !== generation) return;
      try {
        await deleteLocalSession();
      } catch (error) {
        logStoreError(error);
      }
      if (gen !== generation) return;
      await commit(record);
    });
  },
}));
