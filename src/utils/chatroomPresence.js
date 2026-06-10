// src/utils/chatroomPresence.js
import { Capacitor } from "@capacitor/core";

const FLAG = "__chatroomActive";

export function setChatroomActive(active) {
  if (typeof window === "undefined") return;
  window[FLAG] = active;
}

export function isChatroomActive() {
  if (typeof window === "undefined") return false;
  return window[FLAG] === true;
}