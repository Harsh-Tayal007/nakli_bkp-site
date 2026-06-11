import { useState, useEffect, useCallback } from "react";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { DB } from "../constants";

export function useMentions({ messageText, setMessageText, inputRef }) {
  const [mentionSearch, setMentionSearch] = useState("");
  const [mentionSuggestions, setMentionSuggestions] = useState([]);
  const [showMentions, setShowMentions] = useState(false);
  const [mentionIndex, setMentionIndex] = useState(-1);

  // Fetch mention suggestions
  useEffect(() => {
    if (!showMentions) {
      setMentionSuggestions([]);
      return;
    }
    const delayDebounce = setTimeout(async () => {
      try {
        const q = mentionSearch.trim().toLowerCase();
        const response = await databases.listDocuments(DB, "users", [
          ...(q ? [Query.contains("username", q)] : []),
          Query.limit(5)
        ]);
        const filtered = response.documents.filter(u => u.username);
        setMentionSuggestions(filtered);
        setMentionIndex(prev => Math.min(prev, filtered.length - 1));
      } catch (err) {
        console.error("Mention search failed:", err);
      }
    }, 150);
    return () => clearTimeout(delayDebounce);
  }, [mentionSearch, showMentions]);

  // Insert mention into message text
  const handleSelectMention = useCallback((username) => {
    if (!inputRef.current) return;
    const value = messageText;
    const selectionStart = inputRef.current.selectionStart || 0;
    const prefix = value.substring(0, selectionStart);
    const suffix = value.substring(selectionStart);

    const match = prefix.match(/\B@([a-zA-Z0-9_]*)$/);
    if (match) {
      const matchIndex = match.index;
      const newPrefix = prefix.substring(0, matchIndex) + `@${username} `;
      const newValue = newPrefix + suffix;
      if (setMessageText) setMessageText(newValue);
      setShowMentions(false);
      setMentionSuggestions([]);
      setMentionIndex(-1);

      const newCursorPos = newPrefix.length;
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.setSelectionRange(newCursorPos, newCursorPos);
        }
      }, 50);
    }
  }, [messageText, setMessageText, inputRef]);

  return {
    mentionSearch,
    setMentionSearch,
    mentionSuggestions,
    setMentionSuggestions,
    showMentions,
    setShowMentions,
    mentionIndex,
    setMentionIndex,
    handleSelectMention,
  };
}
