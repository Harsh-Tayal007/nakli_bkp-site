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

    // Cache credentials for auto-login on email verification link click
    try {
      localStorage.setItem("hb_temp_creds", JSON.stringify({
        email: email.trim(),
        password,
        timestamp: Date.now()
      }));
    } catch (e) {
      console.warn("Failed to store temp credentials:", e);
    }

    let userCreated = false;
    let sessionCreated = false;

    try {
      const user = await account.create(ID.unique(), email, password, name);
      userCreated = true;

      await account.createEmailPasswordSession(email, password);
      sessionCreated = true;

      await account.createVerification(window.location.origin + "/verify-email");

      const userDetails = await account.get();
      writeCache(userDetails, null);
      set({ user: userDetails, profile: null, isLoading: false, sessionChecked: true });
      return userDetails;
    } catch (error) {
      console.error("Registration failed, rolling back account creation:", error);

      // Clean up cached credentials
      try { localStorage.removeItem("hb_temp_creds"); } catch {}

      // Robust rollback: if user account was created, delete it to prevent orphaned unverified records
      if (userCreated) {
        try {
          if (sessionCreated) {
            // Appwrite requires a session to self-delete an account
            await account.delete();
          } else {
            // If session creation failed, try a quiet login to delete it
            await account.createEmailPasswordSession(email, password);
            await account.delete();
          }
          console.log("Rollback successful: broken unverified account deleted.");
        } catch (rollbackErr) {
          console.error("Rollback failed to delete account:", rollbackErr);
        }
      }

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
