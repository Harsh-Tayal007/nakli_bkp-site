import { Link } from "react-router-dom";

export function renderMessageText(text) {
  if (!text) return "";
  
  // Combined regex to match @username (group 1 & 2) or URLs (group 3)
  const regex = /(\B@([a-zA-Z0-9_]+)\b)|(https?:\/\/[^\s<>"]+|www\.[^\s<>"]+)/gi;
  const parts = [];
  let lastIndex = 0;
  let match;

  regex.lastIndex = 0;

  while ((match = regex.exec(text)) !== null) {
    const matchIndex = match.index;

    if (matchIndex > lastIndex) {
      parts.push(text.substring(lastIndex, matchIndex));
    }

    if (match[1]) {
      const username = match[2];
      parts.push(
        <Link
          key={`mention-${username}-${matchIndex}`}
          to={`/profile/${username}`}
          className="font-bold text-white hover:underline transition-all"
          onClick={(e) => e.stopPropagation()}
        >
          @{username}
        </Link>
      );
    } else if (match[3]) {
      const rawUrl = match[3];
      const absoluteUrl = rawUrl.toLowerCase().startsWith("www.") ? `https://${rawUrl}` : rawUrl;
      const displayUrl = rawUrl.length > 40 ? `${rawUrl.substring(0, 37)}...` : rawUrl;

      parts.push(
        <a
          key={`link-${rawUrl}-${matchIndex}`}
          href={absoluteUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-400 hover:text-blue-300 hover:underline transition-colors font-medium break-all"
          onClick={(e) => e.stopPropagation()}
        >
          {displayUrl}
        </a>
      );
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.substring(lastIndex));
  }

  return parts.length > 0 ? parts : text;
}

