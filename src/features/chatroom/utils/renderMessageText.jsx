import { Link } from "react-router-dom";

export function renderMessageText(text) {
  if (!text) return "";
  const regex = /\B@([a-zA-Z0-9_]+)\b/g;
  const parts = [];
  let lastIndex = 0;
  let match;

  regex.lastIndex = 0;

  while ((match = regex.exec(text)) !== null) {
    const matchIndex = match.index;
    const username = match[1];

    if (matchIndex > lastIndex) {
      parts.push(text.substring(lastIndex, matchIndex));
    }

    parts.push(
      <Link
        key={`${username}-${matchIndex}`}
        to={`/profile/${username}`}
        className="font-bold text-white hover:underline transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        @{username}
      </Link>
    );

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.substring(lastIndex));
  }

  return parts.length > 0 ? parts : text;
}
