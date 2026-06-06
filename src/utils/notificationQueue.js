const DB_NAME = "hb_offline_notifications";
const STORE_NAME = "notifications_queue";
const DB_VERSION = 1;

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "$id" });
      }
    };
    request.onsuccess = (e) => resolve(e.target.result);
    request.onerror = (e) => reject(e.target.error);
  });
}

export async function addNotificationToQueue(notif) {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(notif);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.error("[notificationQueue] Failed to add notification:", err);
    return false;
  }
}

export async function drainNotificationQueue() {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      
      req.onsuccess = () => {
        const items = req.result || [];
        // Clear all entries once fetched
        const clearReq = store.clear();
        clearReq.onsuccess = () => resolve(items);
        clearReq.onerror = () => reject(clearReq.error);
      };
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.error("[notificationQueue] Failed to drain queue:", err);
    return [];
  }
}
