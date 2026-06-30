import { databases } from "@/lib/appwrite";

const DATABASE_ID = "nakli_bkp_db";
const CONFIG_COLLECTION = "homepage_config";
const CONFIG_DOC_ID = "settings";

const WORKER = import.meta.env.VITE_WORKER_STATS_URL || "https://hailbantai-stats.srking-9211.workers.dev";

async function readJsonSafe(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

export async function fetchTodayStats() {
  const res = await fetch(`${WORKER}/stats/today`);
  if (!res.ok) throw new Error("Failed to load today stats");
  return await readJsonSafe(res);
}

export async function fetchHistoryStats() {
  const res = await fetch(`${WORKER}/stats`);
  if (!res.ok) throw new Error("Failed to load historical stats");
  return await readJsonSafe(res);
}

export async function fetchLiveQuotas(token) {
  const secret = token || localStorage.getItem("hb_admin_secret") || import.meta.env.VITE_FLUSH_SECRET || "fallback_flush_token_secret";
  const res = await fetch(`${WORKER}/admin/live-quotas`, {
    method: "GET",
    headers: {
      "Authorization": `Bearer ${secret}`
    }
  });
  if (!res.ok) {
    if (res.status === 401) {
      localStorage.removeItem("hb_admin_secret");
    }
    throw new Error(`HTTP ${res.status}`);
  }
  return await readJsonSafe(res);
}

export async function triggerManualFlush(token) {
  const secret = token || localStorage.getItem("hb_admin_secret") || import.meta.env.VITE_FLUSH_SECRET || "fallback_flush_token_secret";
  const res = await fetch(`${WORKER}/admin/flush`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${secret}`
    },
    body: JSON.stringify({ date: new Date().toISOString().split("T")[0] })
  });
  if (!res.ok) {
    const err = await readJsonSafe(res);
    throw new Error(err?.error || "Manual sync failed");
  }
  return await readJsonSafe(res);
}

export async function fetchChatroomConfig() {
  const doc = await databases.getDocument(DATABASE_ID, CONFIG_COLLECTION, CONFIG_DOC_ID);
  if (!doc?.config) return { chatroomDisabled: false, pageRequests: {} };
  const parsed = JSON.parse(doc.config);
  return {
    chatroomDisabled: !!parsed.chatroomDisabled,
    pageRequests: parsed.pageRequests || {}
  };
}

export async function toggleChatroomRollback(nextVal) {
  const doc = await databases.getDocument(DATABASE_ID, CONFIG_COLLECTION, CONFIG_DOC_ID);
  let parsed = {};
  if (doc?.config) {
    parsed = JSON.parse(doc.config);
  }
  parsed.chatroomDisabled = nextVal;
  
  await databases.updateDocument(DATABASE_ID, CONFIG_COLLECTION, CONFIG_DOC_ID, {
    config: JSON.stringify(parsed)
  });
  
  localStorage.setItem("hb_homepage_config", JSON.stringify(parsed));
  window.dispatchEvent(new Event("storage"));
  return nextVal;
}
