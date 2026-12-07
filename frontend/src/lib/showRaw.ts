import { useState } from "react";

// "Show raw readings" (the graph's legend) is remembered per device, in
// localStorage, until Settings may keep it with the account (Pe'er,
// docs/tech-stack.md §8). Storage can be missing or refuse (a private
// window, a full disk), so it is read and written in try/catch, and the
// switch is off whenever it can't be read.

export const SHOW_RAW_KEY = "madam.showRaw";

type Storage = Pick<globalThis.Storage, "getItem" | "setItem">;

export function readShowRaw(storage: Storage | null): boolean {
  try {
    return storage?.getItem(SHOW_RAW_KEY) === "true";
  } catch {
    return false;
  }
}

export function writeShowRaw(storage: Storage | null, on: boolean): void {
  try {
    storage?.setItem(SHOW_RAW_KEY, String(on));
  } catch {
    // Not remembered: the switch still works until the page is closed.
  }
}

// Even reaching localStorage can throw when storage is blocked.
function deviceStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

// useShowRaw is the switch's state, read once and written on every change.
export function useShowRaw(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(() => readShowRaw(deviceStorage()));
  function change(next: boolean) {
    setOn(next);
    writeShowRaw(deviceStorage(), next);
  }
  return [on, change];
}
