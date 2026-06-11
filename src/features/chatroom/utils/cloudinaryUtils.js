export const getPublicIdFromUrl = (url) => {
  if (!url?.includes("cloudinary.com")) return null;
  try {
    const parts = url.split("/");
    const idx = parts.indexOf("upload");
    return idx === -1 ? null : parts.slice(idx + 2).join("/").replace(/\.[^/.]+$/, "");
  } catch { return null; }
};

export const deleteFromCloudinary = async (publicId) => {
  const { VITE_CLOUDINARY_CLOUD_NAME: cn, VITE_CLOUDINARY_API_KEY: ak, VITE_CLOUDINARY_API_SECRET: as } = import.meta.env;
  if (!cn || !ak || !as) return;
  const ts = Math.round(Date.now() / 1000);
  const msg = `public_id=${publicId}&timestamp=${ts}${as}`;
  try {
    const buf = await window.crypto.subtle.digest("SHA-1", new TextEncoder().encode(msg));
    const sig = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
    const fd = new FormData();
    fd.append("public_id", publicId); fd.append("api_key", ak);
    fd.append("timestamp", ts); fd.append("signature", sig);
    await fetch(`https://api.cloudinary.com/v1_1/${cn}/image/destroy`, { method: "POST", body: fd });
  } catch { /* silent */ }
};
