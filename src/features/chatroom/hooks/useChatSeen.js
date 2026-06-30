import { useState, useRef } from "react";

export function useChatSeen() {
  const [seenMap] = useState({}); // msgId → [{user_id, username, avatar_url}]
  const seenEnabled = useRef(false);

  return {
    seenMap,
    setSeenMap: () => {},
    seenEnabled,
  };
}
