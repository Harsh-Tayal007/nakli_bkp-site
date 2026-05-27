/**
 * Groups flat replies array into an adjacency tree structure
 * Floats pinned comments to top and pushes deleted comments to the bottom
 * @param {Array} replies
 * @param {string} [focusReplyId]
 * @returns {{ byId: object, children: object, focusExists: boolean }}
 */
export const normalizeReplies = (replies, focusReplyId = null) => {
  if (!Array.isArray(replies)) {
    return {
      byId: {},
      children: { null: [] },
      focusExists: false,
    };
  }

  const byId = {};
  const children = {};

  for (const reply of replies) {
    byId[reply.$id] = reply;

    const parent = reply.parentReplyId ?? null;

    if (!children[parent]) {
      children[parent] = [];
    }

    children[parent].push(reply.$id);
  }

  // Ensure root bucket always exists
  if (!children[null]) {
    children[null] = [];
  }

  // Sort every bucket: pinned floats to top, deleted sinks to bottom, otherwise sort newest first
  const sortBucket = (ids) => {
    return [...ids].sort((a, b) => {
      const ra = byId[a];
      const rb = byId[b];

      // Pinned always floats to top
      if (ra?.isPinned && !rb?.isPinned) return -1;
      if (!ra?.isPinned && rb?.isPinned) return 1;

      // Deleted replies always sink to bottom
      if (ra?.deleted && !rb?.deleted) return 1;
      if (!ra?.deleted && rb?.deleted) return -1;

      // Otherwise sort by creation date descending (newest first)
      return new Date(rb?.$createdAt ?? 0) - new Date(ra?.$createdAt ?? 0);
    });
  };

  for (const key in children) {
    children[key] = sortBucket(children[key]);
  }

  const focusExists = focusReplyId ? !!byId[focusReplyId] : false;

  return { byId, children, focusExists };
};
