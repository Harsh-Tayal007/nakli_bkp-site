export const sortMessages = (list) => {
  return [...list].sort((a, b) => {
    const timeA = new Date(a.created_at || a.$createdAt).getTime();
    const timeB = new Date(b.created_at || b.$createdAt).getTime();
    if (timeA !== timeB) return timeA - timeB;
    return (a.$id || "").localeCompare(b.$id || "");
  });
};

export function stripHtml(html) {
  if (!html) return "";
  if (html.startsWith("[MEDIA]")) return "Photo";
  return html.replace(/<[^>]*>/g, "").trim();
}

export function getImagesFromMessage(text) {
  if (!text) return [];
  if (text.startsWith("[MEDIA]")) {
    const list = text.slice(7).split(",").filter(Boolean);
    const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || "dld5q6ulx";
    const prefix = `https://res.cloudinary.com/${cloudName}/image/upload/`;
    return list.map(url => url.startsWith("CLD:") ? url.replace("CLD:", prefix) : url);
  }
  return [...text.matchAll(/<img[^>]+src="([^">]+)"/g)].map((m) => m[1]);
}

/* Matches a string that is entirely Unicode emoji (and whitespace) with no plain text */
export const EMOJI_ONLY_REGEX = /^(\p{Emoji_Presentation}|\p{Extended_Pictographic}|[\u200d\ufe0f\u20e3\u{1f3fb}-\u{1f3ff}]|\s)+$/u;

export function isEmojiOnlyText(text) {
  const clean = text.trim();
  if (!clean || !EMOJI_ONLY_REGEX.test(clean)) return false;
  const emojis = clean.match(/\p{Emoji_Presentation}|\p{Extended_Pictographic}/gu) || [];
  return emojis.length >= 1 && emojis.length <= 3;
}

export function getDaySeparatorText(dateInput) {
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return "";

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday.getTime() - 24 * 60 * 60 * 1000);
  const startOfWeek = new Date(startOfToday.getTime() - 6 * 24 * 60 * 60 * 1000);

  const checkDate = new Date(d.getFullYear(), d.getMonth(), d.getDate());

  if (checkDate.getTime() === startOfToday.getTime()) {
    return "TODAY";
  } else if (checkDate.getTime() === startOfYesterday.getTime()) {
    return "YESTERDAY";
  } else if (checkDate.getTime() >= startOfWeek.getTime()) {
    return d.toLocaleDateString(undefined, { weekday: "long" }).toUpperCase();
  } else {
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }).toUpperCase();
  }
}

/** Silently try an Appwrite call; on 404 / collection-missing return null */
export async function tryAppwrite(fn) {
  try { return await fn(); }
  catch (e) {
    const msg = e?.message || "";
    if (msg.includes("404") || msg.includes("not found") || msg.includes("Collection")) return null;
    throw e;
  }
}
