const API_KEY = import.meta.env.VITE_GIPHY_API_KEY;

/**
 * Fetch trending GIFs from Giphy
 * @param {number} offset
 * @returns {Promise<Array>}
 */
export const trendingGifs = async (offset = 0) => {
  if (!API_KEY) {
    console.warn("[Giphy] API Key not configured.");
    return [];
  }
  const res = await fetch(
    `https://api.giphy.com/v1/gifs/trending?api_key=${API_KEY}&limit=20&offset=${offset}`
  );
  const data = await res.json();
  return data?.data || [];
};

/**
 * Search GIFs from Giphy
 * @param {string} query
 * @param {number} offset
 * @returns {Promise<Array>}
 */
export const searchGifs = async (query, offset = 0) => {
  if (!API_KEY) {
    console.warn("[Giphy] API Key not configured.");
    return [];
  }
  if (!query?.trim()) return [];
  const res = await fetch(
    `https://api.giphy.com/v1/gifs/search?api_key=${API_KEY}&q=${encodeURIComponent(query)}&limit=20&offset=${offset}`
  );
  const data = await res.json();
  return data?.data || [];
};
