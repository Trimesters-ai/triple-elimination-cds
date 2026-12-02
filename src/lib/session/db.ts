import Dexie, { type Table } from "dexie";

import { type CdsSessionRecord, LOCAL_SESSION_KEY } from "./record";

class CdsDatabase extends Dexie {
  sessions!: Table<CdsSessionRecord, string>;

  constructor() {
    super("triple-elimination-cds");
    this.version(1).stores({
      sessions: "id, sessionId, updatedAt",
    });
  }
}

let database: CdsDatabase | null = null;

function db(): CdsDatabase {
  database ??= new CdsDatabase();
  return database;
}

export async function readLocalSession(): Promise<CdsSessionRecord | undefined> {
  return db().sessions.get(LOCAL_SESSION_KEY);
}

export async function saveLocalSession(record: CdsSessionRecord): Promise<void> {
  await db().sessions.put(record);
}

export async function deleteLocalSession(): Promise<void> {
  await db().sessions.delete(LOCAL_SESSION_KEY);
}
