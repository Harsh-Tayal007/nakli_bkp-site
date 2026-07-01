/**
 * useChatMessages.js — thin React wrapper around chatroomStore.
 *
 * All data lives in the module-level singleton (chatroomStore.js) so it
 * survives route changes. This hook just subscribes to store updates and
 * forwards the scroll / pagination callbacks.
 */
export { useChatroomStore as useChatMessages } from "../chatroomStore";
