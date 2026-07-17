// IndexedDB helpers for local storage of OpenRouter API Key and model preferences

const DB_NAME = 'CarouselGenStore';
const STORE_NAME = 'secrets';
const DB_VERSION = 1;

function getDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function getStoredApiKey(): Promise<string> {
  try {
    const db = await getDB();
    return new Promise((resolve) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const getReq = store.get('openrouter_api_key');
      
      getReq.onsuccess = () => resolve(getReq.result || '');
      getReq.onerror = () => resolve('');
    });
  } catch (e) {
    return '';
  }
}

export async function storeApiKey(key: string): Promise<void> {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const putReq = store.put(key, 'openrouter_api_key');
    
    putReq.onsuccess = () => resolve();
    putReq.onerror = () => reject(putReq.error);
  });
}

export async function getStoredTextModel(): Promise<string> {
  try {
    const db = await getDB();
    return new Promise((resolve) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const getReq = store.get('text_model');
      
      getReq.onsuccess = () => resolve(getReq.result || 'google/gemini-2.5-flash');
      getReq.onerror = () => resolve('google/gemini-2.5-flash');
    });
  } catch (e) {
    return 'google/gemini-2.5-flash';
  }
}

export async function storeTextModel(model: string): Promise<void> {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const putReq = store.put(model, 'text_model');
    
    putReq.onsuccess = () => resolve();
    putReq.onerror = () => reject(putReq.error);
  });
}

export async function getStoredImageModel(): Promise<string> {
  try {
    const db = await getDB();
    return new Promise((resolve) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const getReq = store.get('image_model');
      
      getReq.onsuccess = () => resolve(getReq.result || 'google/gemini-3.1-flash-image-preview');
      getReq.onerror = () => resolve('google/gemini-3.1-flash-image-preview');
    });
  } catch (e) {
    return 'google/gemini-3.1-flash-image-preview';
  }
}

export async function storeImageModel(model: string): Promise<void> {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const putReq = store.put(model, 'image_model');
    
    putReq.onsuccess = () => resolve();
    putReq.onerror = () => reject(putReq.error);
  });
}
