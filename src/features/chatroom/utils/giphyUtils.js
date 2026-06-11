export async function fetchGiphy(search, category, GIPHY_KEY) {
  if (category === "recent" && !search.trim()) {
    try {
      return JSON.parse(localStorage.getItem("bkp_recent_gifs") || "[]");
    } catch (e) {
      return [];
    }
  }
  let url = "";
  if (search.trim()) {
    url = `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_KEY}&q=${encodeURIComponent(search)}&limit=20&rating=pg-13`;
  } else if (category === "trending") {
    url = `https://api.giphy.com/v1/gifs/trending?api_key=${GIPHY_KEY}&limit=20&rating=pg-13`;
  } else {
    url = `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_KEY}&q=${encodeURIComponent(category)}&limit=20&rating=pg-13`;
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status}`);
  const data = await res.json();
  return data.data || [];
}

export function saveRecentGif(gifUrl) {
  try {
    const recent = JSON.parse(localStorage.getItem("bkp_recent_gifs") || "[]");
    const newGif = {
      id: "recent_" + Date.now() + "_" + Math.random().toString(36).substr(2, 5),
      images: {
        fixed_height: { url: gifUrl },
        fixed_height_small: { url: gifUrl }
      }
    };
    const filtered = recent.filter(g => g.images?.fixed_height?.url !== gifUrl);
    const nextRecent = [newGif, ...filtered].slice(0, 20);
    localStorage.setItem("bkp_recent_gifs", JSON.stringify(nextRecent));
  } catch (e) {
    console.warn("Failed to cache recent GIF:", e);
  }
}
