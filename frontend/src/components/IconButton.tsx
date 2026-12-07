import type { ButtonHTMLAttributes, ReactNode } from "react";

// A round 42px button with a drawn icon: the graph's ‹ › and ⓘ (the mock's
// .iconbtn, docs/design-brief.md §6.1). Its words are its aria-label. Faded
// when disabled; HotPink while what it opens is open (aria-expanded).
export function IconButton({
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  "aria-label": string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={`border-rule bg-surface aria-expanded:bg-accent aria-expanded:border-ink grid size-[42px] shrink-0 cursor-pointer place-items-center rounded-full border-[1.5px] disabled:cursor-default disabled:opacity-35 ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

const stroke = {
  fill: "none",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  className: "stroke-ink",
};

export function Earlier() {
  return (
    <svg viewBox="0 0 18 18" aria-hidden="true" className="size-[18px]">
      <path d="M11 4 6 9l5 5" {...stroke} />
    </svg>
  );
}

export function Later() {
  return (
    <svg viewBox="0 0 18 18" aria-hidden="true" className="size-[18px]">
      <path d="m7 4 5 5-5 5" {...stroke} />
    </svg>
  );
}

export function Info() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="size-[18px]">
      <circle
        cx="10"
        cy="10"
        r="8.25"
        fill="none"
        strokeWidth="1.75"
        className="stroke-ink"
      />
      <circle cx="10" cy="6.2" r="1.2" className="fill-ink" />
      <path
        d="M10 9v5.5"
        strokeWidth="2"
        strokeLinecap="round"
        className="stroke-ink"
      />
    </svg>
  );
}
