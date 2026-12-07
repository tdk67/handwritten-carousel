import { appConfig } from './config';

const DB_NAME = 'CarouselGenStore';
const STORE_NAME = 'secrets';
const DB_VERSION = 1;

const KEYS = {
  apiKey: 'openrouter_api_key',
  textModel: 'text_model',
  imageModel: 'image_model',
} as const;

let dbPromise: Promise<IDBDatabase> | null = null;

export function resetKeyStoreCache(): void {
  dbPromise = null;
}

function getDB(): Promise<IDBDatabase> {
  if (dbPromise) {
    return dbPromise;
  }

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      dbPromise = null;
      reject(new Error('IndexedDB is unavailable in this browser context.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onclose = () => {
        dbPromise = null;
      };
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Failed to open IndexedDB.'));
    };
  });

  return dbPromise;
}

async function getSecret(key: string): Promise<string | undefined> {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(key);
    req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : undefined);
    req.onerror = () => reject(req.error ?? new Error(`Failed to read "${key}" from IndexedDB.`));
  });
}

async function setSecret(key: string, value: string): Promise<void> {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(value, key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error(`Failed to store "${key}" in IndexedDB.`));
  });
}

async function deleteSecret(key: string): Promise<void> {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error(`Failed to delete "${key}" from IndexedDB.`));
  });
}

export async function getStoredApiKey(): Promise<string> {
  return (await getSecret(KEYS.apiKey)) ?? '';
}

export async function storeApiKey(key: string): Promise<void> {
  const trimmed = key.trim();
  if (!trimmed) {
    await deleteSecret(KEYS.apiKey);
    return;
  }
  await setSecret(KEYS.apiKey, trimmed);
}

export async function clearApiKey(): Promise<void> {
  await deleteSecret(KEYS.apiKey);
}

export async function getStoredTextModel(): Promise<string> {
  return (await getSecret(KEYS.textModel)) || appConfig.openRouter.defaultTextModel;
}

export async function storeTextModel(model: string): Promise<void> {
  await setSecret(KEYS.textModel, model.trim());
}

export async function getStoredImageModel(): Promise<string> {
  return (await getSecret(KEYS.imageModel)) || appConfig.openRouter.defaultImageModel;
}

export async function storeImageModel(model: string): Promise<void> {
  await setSecret(KEYS.imageModel, model.trim());
}
