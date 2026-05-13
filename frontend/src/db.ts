import { openDB } from 'idb';

const DB_NAME = 'doclist_embedding';
const DB_VERSION = 1;
const STORE_NAME = 'settings';

async function initDB() {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    },
  });
}

export async function saveSetting(key: string, value: string) {
  const db = await initDB();
  await db.put(STORE_NAME, value, key);
  return value;
}

export async function getSetting(key: string) {
  const db = await initDB();
  return (await db.get(STORE_NAME, key)) as string | null;
}
