import { create } from "zustand";
import { account, databases, ID } from "@/lib/appwrite";

const DATABASE_ID   = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const COLLECTION_ID = import.meta.env.VITE_APPWRITE_COLLECTION_USERS || "users";
const SESSION_KEY   = "hb_session_v1";

/* ─── localStorage helpers for cross-tab persistence ─── */
function readCache() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return null;
}
function writeCache(user, profile) {
  try { localStorage.setItem(SESSION_KEY, JSON.stringify({ user, profile })); } catch { /* ignore */ }
}
function clearCache() {
  try { localStorage.removeItem(SESSION_KEY); } catch { /* ignore */ }
}

/* ─── Background revalidation (no UI block) ─── */
async function revalidateInBackground(set) {
  try {
    const user = await account.get();
    let profile = null;
    try { profile = await databases.getDocument(DATABASE_ID, COLLECTION_ID, user.$id); } catch { /* optional */ }
    writeCache(user, profile);
    set({ user, profile });
  } catch {
    // Session expired or network issue — clear state
    clearCache();
    set({ user: null, profile: null, sessionChecked: true });
  }
}

/* ─── Hydrate instantly from localStorage on module load ─── */
const _cached = readCache();

export const useAuthStore = create((set, get) => ({
  user:           _cached?.user    ?? null,
  profile:        _cached?.profile ?? null,
  isLoading:      false,
  // If we have a cache hit, mark session as already checked → no spinner on load
  sessionChecked: !!_cached,
  error:          null,

  /* Called by ProtectedRoute & auth pages on mount */
  checkSession: async () => {
    const { sessionChecked } = get();

    if (sessionChecked) {
      // Cache hit: revalidate quietly in background without blocking the UI
      revalidateInBackground(set);
      return;
    }

    // Cold start (no cache): full blocking fetch
    set({ isLoading: true, error: null });
    try {
      const user = await account.get();
      let profile = null;
      try { profile = await databases.getDocument(DATABASE_ID, COLLECTION_ID, user.$id); } catch { /* optional */ }
      writeCache(user, profile);
      set({ user, profile, isLoading: false, sessionChecked: true });
    } catch {
      clearCache();
      set({ user: null, profile: null, isLoading: false, sessionChecked: true });
    }
  },

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      await account.createEmailPasswordSession(email, password);
      const user = await account.get();
      let profile = null;
      try { profile = await databases.getDocument(DATABASE_ID, COLLECTION_ID, user.$id); } catch { /* optional */ }
      writeCache(user, profile);
      set({ user, profile, isLoading: false, sessionChecked: true });
      return user;
    } catch (error) {
      set({ error: error.message, isLoading: false });
      throw error;
    }
  },

  register: async (email, password, name) => {
    set({ isLoading: true, error: null });
    try {
      await account.create(ID.unique(), email, password, name);
      await account.createEmailPasswordSession(email, password);
      try {
        await account.createVerification(window.location.origin + "/verify-email");
      } catch (err) {
        console.warn("Verification email failed:", err);
      }
      const user = await account.get();
      writeCache(user, null);
      set({ user, profile: null, isLoading: false, sessionChecked: true });
      return user;
    } catch (error) {
      set({ error: error.message, isLoading: false });
      throw error;
    }
  },

  logout: async () => {
    set({ isLoading: true, error: null });
    try {
      await account.deleteSession("current");
    } catch { /* ignore if already logged out */ }
    clearCache();
    set({ user: null, profile: null, isLoading: false, sessionChecked: true });
  },

  setProfile: (profile) => {
    const { user } = get();
    writeCache(user, profile);
    set({ profile });
  },
}));
