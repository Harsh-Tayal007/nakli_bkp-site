export const DB = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
export const CHAT = "chatroom_messages";
export const TYPING = "chatroom_typing";   // optional – gracefully skipped if missing
export const SEEN = "chatroom_seen";     // optional – gracefully skipped if missing
export const GIPHY_KEY = import.meta.env.VITE_GIPHY_API_KEY || "dc6zaTOxFJmzC";

export const EMPTY_ARRAY = [];
