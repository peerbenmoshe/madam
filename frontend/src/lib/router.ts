import { useSyncExternalStore } from "react";

// The smallest router that does the job: the address bar's path is the
// state. The server answers every path that isn't a file with this app
// (internal/web), so a reload or a link from an email lands on the right
// screen. No dependency.

// Paths compare without a trailing slash: "/signup/" is "/signup".
function currentPath(): string {
  return window.location.pathname.replace(/\/+$/, "") || "/";
}

function subscribe(onChange: () => void): () => void {
  // popstate fires for the browser's Back and Forward buttons.
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
}

// usePath re-renders the component whenever the path changes.
export function usePath(): string {
  return useSyncExternalStore(subscribe, currentPath);
}

// useSearch is the query string, "?" included, or "" without one: the
// graph keeps its window and open popup there (routes.ts).
export function useSearch(): string {
  return useSyncExternalStore(subscribe, () => window.location.search);
}

// The whole address the page is on, query string included.
function currentAddress(): string {
  return currentPath() + window.location.search;
}

// A history entry's state: a day opened from the graph says so, and
// leaving that day returns to the graph's exact address, window and all
// (docs/tech-stack.md §8). An address typed or opened from a link has none.
type EntryState = { fromGraph: true } | null;

// navigate goes to another address without reloading the page. With
// replace, the current entry is overwritten, so Back doesn't return to it:
// right after logging in, for example. fromGraph marks the new entry as
// opened from the graph.
export function navigate(
  path: string,
  options: { replace?: boolean; fromGraph?: boolean } = {},
) {
  // The whole address: "/" from "/?days=30" is a move.
  if (path === currentAddress()) {
    return;
  }
  const state: EntryState = options.fromGraph ? { fromGraph: true } : null;
  if (options.replace) {
    window.history.replaceState(state, "", path);
  } else {
    window.history.pushState(state, "", path);
  }
  // pushState and replaceState don't announce themselves, so tell usePath.
  window.dispatchEvent(new PopStateEvent("popstate"));
}

// Corrections to an address the browser moves to (Back, Forward), made
// before any screen hears of it. Listeners run in the order they were
// added, and this one is added when the module loads, before any screen
// subscribes (usePath, useSearch). Order matters: for a move the browser
// makes, React renders between one listener and the next.
const corrections = new Set<() => void>();
window.addEventListener("popstate", () => {
  for (const correct of corrections) correct();
});

// onBrowserMove runs `correct` first on every move; it returns the way to
// stop. The graph uses it so that closing the popup, which goes back,
// stays on the window the popup paged to.
export function onBrowserMove(correct: () => void): () => void {
  corrections.add(correct);
  return () => {
    corrections.delete(correct);
  };
}

// correctAddress replaces the current address, from a correction: nothing
// is announced, and the entry keeps its state.
export function correctAddress(path: string) {
  if (path !== currentAddress()) {
    window.history.replaceState(window.history.state, "", path);
  }
}

// cameFromGraph: this entry was opened from the graph.
export function cameFromGraph(): boolean {
  return (window.history.state as EntryState)?.fromGraph === true;
}

// leave goes back to the graph this entry was opened from, at the address
// it had, or else to `fallback`, replacing this entry.
export function leave(fallback: string) {
  if (cameFromGraph()) {
    window.history.back();
  } else {
    navigate(fallback, { replace: true });
  }
}
