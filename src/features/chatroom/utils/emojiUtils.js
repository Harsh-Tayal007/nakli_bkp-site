export const DEFAULT_QUICK_EMOJIS = ["❤️", "😂", "😮", "😢", "😡"];

export function getQuickEmojis() {
  try {
    const freq = JSON.parse(localStorage.getItem("bkp_emoji_freq") || "{}");
    const sorted = Object.entries(freq)
      .sort((a, b) => b[1] - a[1])
      .map(entry => entry[0]);
    // Fill up to 5 with default emojis
    const list = [...sorted];
    for (const def of DEFAULT_QUICK_EMOJIS) {
      if (list.length >= 5) break;
      if (!list.includes(def)) list.push(def);
    }
    return list.slice(0, 5);
  } catch {
    return DEFAULT_QUICK_EMOJIS;
  }
}

export function trackEmojiUsage(emoji) {
  try {
    const freq = JSON.parse(localStorage.getItem("bkp_emoji_freq") || "{}");
    freq[emoji] = (freq[emoji] || 0) + 1;
    localStorage.setItem("bkp_emoji_freq", JSON.stringify(freq));
  } catch { }
}
