import { openDB, type IDBPDatabase } from "idb";
import type { CollectionRecord } from "@/types/collection";

const DB_NAME = "crawlhelper-db";
const DB_VERSION = 2;
const STORE_NAME = "collections";

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDB(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion, _newVersion, transaction) {
        const store = db.objectStoreNames.contains(STORE_NAME)
          ? transaction.objectStore(STORE_NAME)
          : db.createObjectStore(STORE_NAME, { keyPath: "id" });
        if (oldVersion < 1) {
          store.createIndex("by-url", "url");
          store.createIndex("by-timestamp", "timestamp");
          store.createIndex("by-tag", "tags", { multiEntry: true });
        }
        if (oldVersion < 2 && !store.indexNames.contains("by-page-title")) {
          store.createIndex("by-page-title", "pageTitle");
        }
      },
    });
  }
  return dbPromise;
}

export async function addRecord(record: CollectionRecord): Promise<void> {
  const db = await getDB();
  await db.add(STORE_NAME, record);
}

export async function updateRecord(record: CollectionRecord): Promise<void> {
  const db = await getDB();
  await db.put(STORE_NAME, record);
}

export async function getRecord(
  id: string,
): Promise<CollectionRecord | undefined> {
  const db = await getDB();
  return db.get(STORE_NAME, id);
}

export async function queryRecords(
  filter?: { url?: string; tag?: string; from?: number; to?: number },
  limit?: number,
  offset?: number,
): Promise<{ records: CollectionRecord[]; total: number }> {
  const db = await getDB();

  // The popup's common "recent records" query should not deserialize the full
  // collection just to display five rows.
  if (!filter && limit != null) {
    const tx = db.transaction(STORE_NAME, "readonly");
    const index = tx.store.index("by-timestamp");
    const records: CollectionRecord[] = [];
    let skipped = 0;
    let cursor = await index.openCursor(null, "prev");
    while (cursor && records.length < limit) {
      if (skipped >= (offset ?? 0)) records.push(cursor.value);
      else skipped += 1;
      cursor = await cursor.continue();
    }
    const total = await db.count(STORE_NAME);
    await tx.done;
    return { records, total };
  }

  if (filter?.tag && !filter.url && filter.from == null && filter.to == null) {
    const tagged = await db.getAllFromIndex(STORE_NAME, "by-tag", filter.tag);
    tagged.sort((a, b) => b.timestamp - a.timestamp);
    const total = tagged.length;
    const start = offset ?? 0;
    return {
      records: tagged.slice(start, limit == null ? undefined : start + limit),
      total,
    };
  }

  const all: CollectionRecord[] = await db.getAll(STORE_NAME);

  let filtered = all;

  if (filter?.url) {
    filtered = filtered.filter((r) => r.url.includes(filter.url!));
  }
  if (filter?.tag) {
    filtered = filtered.filter((r) => r.tags?.includes(filter.tag!));
  }
  if (filter?.from != null) {
    filtered = filtered.filter((r) => r.timestamp >= filter.from!);
  }
  if (filter?.to != null) {
    filtered = filtered.filter((r) => r.timestamp <= filter.to!);
  }

  filtered.sort((a, b) => b.timestamp - a.timestamp);

  const total = filtered.length;
  const start = offset ?? 0;
  const end = limit != null ? start + limit : undefined;
  const records = filtered.slice(start, end);

  return { records, total };
}

export async function deleteRecords(filter?: {
  url?: string;
  tag?: string;
}): Promise<number> {
  const db = await getDB();
  if (!filter?.url && !filter?.tag) {
    const count = await db.count(STORE_NAME);
    await db.clear(STORE_NAME);
    return count;
  }
  const all: CollectionRecord[] = await db.getAll(STORE_NAME);

  let toDelete = all;
  if (filter?.url) {
    toDelete = toDelete.filter((r) => r.url.includes(filter.url!));
  }
  if (filter?.tag) {
    toDelete = toDelete.filter((r) => r.tags?.includes(filter.tag!));
  }

  const tx = db.transaction(STORE_NAME, "readwrite");
  for (const record of toDelete) {
    await tx.store.delete(record.id);
  }
  await tx.done;

  return toDelete.length;
}

export async function getStorageUsage(): Promise<number> {
  const db = await getDB();
  const all: CollectionRecord[] = await db.getAll(STORE_NAME);
  return all.reduce((sum, r) => sum + r.sizeBytes, 0);
}

export async function getRecordCount(): Promise<number> {
  const db = await getDB();
  return db.count(STORE_NAME);
}
