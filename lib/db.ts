import { openDB, type IDBPDatabase } from 'idb';
import type { CollectionRecord } from '@/types/collection';

const DB_NAME = 'crawlhelper-db';
const DB_VERSION = 1;
const STORE_NAME = 'collections';

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDB(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('by-url', 'url');
          store.createIndex('by-timestamp', 'timestamp');
          store.createIndex('by-tag', 'tags', { multiEntry: true });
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

export async function getRecord(id: string): Promise<CollectionRecord | undefined> {
  const db = await getDB();
  return db.get(STORE_NAME, id);
}

export async function queryRecords(
  filter?: { url?: string; tag?: string; from?: number; to?: number },
  limit?: number,
  offset?: number,
): Promise<{ records: CollectionRecord[]; total: number }> {
  const db = await getDB();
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

export async function deleteRecords(filter?: { url?: string; tag?: string }): Promise<number> {
  const db = await getDB();
  const all: CollectionRecord[] = await db.getAll(STORE_NAME);

  let toDelete = all;
  if (filter?.url) {
    toDelete = toDelete.filter((r) => r.url.includes(filter.url!));
  }
  if (filter?.tag) {
    toDelete = toDelete.filter((r) => r.tags?.includes(filter.tag!));
  }

  const tx = db.transaction(STORE_NAME, 'readwrite');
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
