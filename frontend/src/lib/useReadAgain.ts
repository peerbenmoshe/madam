import { useEffect, useState } from "react";

// useReadAgain counts the times the tab came back into view, so a screen
// can read its data again: a save on another device, or a phone woken up
// the next morning. The graph and the Cycles screen use it.
export function useReadAgain(): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const again = () => {
      if (document.visibilityState === "visible") {
        setCount((n) => n + 1);
      }
    };
    document.addEventListener("visibilitychange", again);
    return () => document.removeEventListener("visibilitychange", again);
  }, []);
  return count;
}
