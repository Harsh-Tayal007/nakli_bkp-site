import { create } from "zustand";
import { account, databases, ID } from "@/lib/appwrite";
import { Permission, Role, Query } from "appwrite";
import { Capacitor } from "@capacitor/core";
import { Browser } from "@capacitor/browser";
import { getSiteUrl } from "@/utils/url";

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
let _lastRevalidationTime = 0;
const REVALIDATION_COOLDOWN = 5 * 60 * 1000; // 5 minutes

async function revalidateInBackground(set, get) {
  const now = Date.now();
  if (now - _lastRevalidationTime < REVALIDATION_COOLDOWN) {
    return; // session is fresh enough
  }
  _lastRevalidationTime = now;
  try {
    const user = await account.get();
    let profile = null;
    try {
      profile = await databases.getDocument(DATABASE_ID, COLLECTION_ID, user.$id);
    } catch (err) {
      if (err.code === 404) {
        // Safe check: delegate to blocking checkSession to create the profile document properly
        set({ sessionChecked: false });
        get().checkSession();
        return;
      }
      throw err;
    }
    writeCache(user, profile);
    set({ user, profile, isNewUser: false });
  } catch {
    // Session expired or network issue — clear state
    if (get().user) {
      clearCache();
    }
    set({ user: null, profile: null, isNewUser: false, sessionChecked: true });
  }
}

/* ─── Hydrate instantly from localStorage on module load ─── */
const _cached = readCache();

export const useAuthStore = create((set, get) => ({
  user:           _cached?.user    ?? null,
  profile:        _cached?.profile ?? null,
  isNewUser:      false, // In-memory routing flag, never written to localStorage cache
  isLoading:      false,
  // If we have a cache hit, mark session as already checked → no spinner on load
  sessionChecked: !!_cached,
  error:          null,

  /* Called by ProtectedRoute & auth pages on mount */
  checkSession: async (force = false) => {
    const { sessionChecked } = get();

    if (sessionChecked && !force) {
      // Cache hit: revalidate quietly in background without blocking the UI
      revalidateInBackground(set, get);
      return;
    }

    // Cold start (no cache): full blocking fetch
    set({ isLoading: true, error: null });
    try {
      const user = await account.get();
      let profile = null;
      let isNew = false;
      try {
        profile = await databases.getDocument(DATABASE_ID, COLLECTION_ID, user.$id);
      } catch (err) {
        if (err.code === 404) {
          // First-time Google OAuth user (or email registration without profile document)
          // Create default profile document atomically
          const sanitized = (user.name || user.email.split("@")[0])
            .toLowerCase()
            .replace(/[^a-z0-9]/g, "")
            .slice(0, 12);
          const defaultUsername = `${sanitized}_${Math.floor(100000 + Math.random() * 900000)}`;

          // Find if there is any user already to determine role (first user gets super_admin)
          let assignedRole = "user";
          try {
            const listAll = await databases.listDocuments(DATABASE_ID, COLLECTION_ID, [Query.limit(1)]);
            if (listAll.total === 0) {
              assignedRole = "super_admin";
            }
          } catch (e) {
            console.warn("Could not check for first-user role. Defaulting to 'user'.", e);
          }

          profile = await databases.createDocument(
            DATABASE_ID,
            COLLECTION_ID,
            user.$id,
            {
              user_id: user.$id,
              username: defaultUsername,
              bio: "",
              avatar_url: "",
              role: assignedRole,
              join_date: new Date().toISOString(),
              instagram_link: "",
              twitter_link: "",
              discord_link: "",
              reddit_link: ""
            },
            [
              Permission.read(Role.any()),
              Permission.update(Role.user(user.$id)),
              Permission.delete(Role.user(user.$id))
            ]
          );
          isNew = true;
        } else {
          throw err;
        }
      }
      writeCache(user, profile);
      _lastRevalidationTime = Date.now();
      // Single atomic set — no race condition possible
      set({ user, profile, isNewUser: isNew, isLoading: false, sessionChecked: true });
    } catch {
      if (get().user) {
        clearCache();
      }
      set({ user: null, profile: null, isNewUser: false, isLoading: false, sessionChecked: true });
    }
  },

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      await account.createEmailPasswordSession(email, password);
      
      let user = null;
      try {
        user = await account.get();
      } catch (getErr) {
        // iOS Safari cookie-block workaround:
        // If account.get() fails but the SDK wrote cookieFallback to localStorage,
        // trigger a hard reload to let the fresh SDK instance pick it up.
        const fallback = localStorage.getItem("cookieFallback");
        if (fallback) {
          console.warn("Safari cookie block detected. Redirecting via hard reload to establish fallback session...");
          window.location.href = "/dashboard";
          return;
        }
        throw getErr;
      }

      let profile = null;
      let isNew = false;
      try {
        profile = await databases.getDocument(DATABASE_ID, COLLECTION_ID, user.$id);
      } catch (err) {
        if (err.code === 404) {
          // Relilient profile creation for existing users with missing profile records
          const sanitized = (user.name || user.email.split("@")[0])
            .toLowerCase()
            .replace(/[^a-z0-9]/g, "")
            .slice(0, 12);
          const defaultUsername = `${sanitized}_${Math.floor(100000 + Math.random() * 900000)}`;

          // Safely check if there is any user already to determine role (first user gets super_admin)
          let assignedRole = "user";
          try {
            const listAll = await databases.listDocuments(DATABASE_ID, COLLECTION_ID, [Query.limit(1)]);
            if (listAll.total === 0) {
              assignedRole = "super_admin";
            }
          } catch (e) {
            console.warn("Could not check for first-user role. Defaulting to 'user'.", e);
          }

          profile = await databases.createDocument(
            DATABASE_ID,
            COLLECTION_ID,
            user.$id,
            {
              user_id: user.$id,
              username: defaultUsername,
              bio: "",
              avatar_url: "",
              role: assignedRole,
              join_date: new Date().toISOString(),
              instagram_link: "",
              twitter_link: "",
              discord_link: "",
              reddit_link: ""
            },
            [
              Permission.read(Role.any()),
              Permission.update(Role.user(user.$id)),
              Permission.delete(Role.user(user.$id))
            ]
          );
          isNew = true;
        } else {
          throw err;
        }
      }
      writeCache(user, profile);
      set({ user, profile, isNewUser: isNew, isLoading: false, sessionChecked: true });
      return user;
    } catch (error) {
      set({ error: error.message, isLoading: false });
      throw error;
    }
  },

  loginWithGoogle: async () => {
    set({ isLoading: true, error: null });
    try {
      const isNative = Capacitor.isNativePlatform();
      const successUrl = isNative 
        ? "appwrite-callback-6a0d8efd00094beac929://oauth/callback" 
        : `${window.location.origin}/oauth/callback`;
      const failureUrl = isNative 
        ? "appwrite-callback-6a0d8efd00094beac929://oauth/callback?error=true" 
        : `${window.location.origin}/oauth/callback?error=true`;
      
      if (isNative) {
        // For Capacitor, use createOAuth2Token to get the authorization URL
        const authUrl = await account.createOAuth2Token("google", successUrl, failureUrl);
        if (authUrl) {
          await Browser.open({ url: authUrl });
        } else {
          throw new Error("Could not initiate Google OAuth: URL was empty.");
        }
      } else {
        // For Web, use createOAuth2Token as well to support cookie-less fallback for browsers that block third-party cookies (e.g. iOS Safari)
        const authUrl = await account.createOAuth2Token("google", successUrl, failureUrl);
        if (authUrl) {
          window.location.href = authUrl;
        } else {
          throw new Error("Could not initiate Google OAuth: URL was empty.");
        }
      }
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

      // iOS Safari cookie-block workaround:
      // If createVerification fails but local session fallback exists, bypass rollback
      try {
        await account.createVerification(getSiteUrl() + "/verify-email");
      } catch (verifErr) {
        const fallback = localStorage.getItem("cookieFallback");
        if (fallback) {
          console.warn("Verification setup failed on same-tick, but fallback session was written. Continuing...");
        } else {
          throw verifErr;
        }
      }

      let userDetails = null;
      try {
        userDetails = await account.get();
      } catch (getErr) {
        const fallback = localStorage.getItem("cookieFallback");
        if (fallback) {
          console.warn("Safari cookie block detected. Redirecting via hard reload to verify...");
          window.location.href = "/verify-email";
          return;
        }
        throw getErr;
      }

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
