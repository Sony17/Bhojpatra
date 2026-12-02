/* Lets the phone tab bar's centre handi button drive FloatingChat, which
   owns the chat panel. Window events keep the two components decoupled. */

export const CHAT_TOGGLE_EVENT = "bhoj:chat-toggle";
export const CHAT_STATE_EVENT = "bhoj:chat-state";

export function toggleChat() {
  window.dispatchEvent(new Event(CHAT_TOGGLE_EVENT));
}

export function announceChatState(open: boolean) {
  window.dispatchEvent(new CustomEvent<boolean>(CHAT_STATE_EVENT, { detail: open }));
}
