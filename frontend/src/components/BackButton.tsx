import type { ReactNode } from "react";

// "‹ Back" on the day screen, "‹ Graph" on the Cycles screen: a berry link
// under the app bar, 44px tall (docs/design-brief.md §6.3, §6.4).
export function BackButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-berry -ml-1 flex min-h-11 cursor-pointer items-center gap-1 font-bold"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4">
        <path
          d="M10 3 5 8l5 5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {children}
    </button>
  );
}
