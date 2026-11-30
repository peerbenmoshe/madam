import { useId } from "react";

// On or off, taking effect as it is flipped: "Cycle starts on this day",
// "Show raw readings" (docs/design-brief.md §5). A checkbox told to
// announce itself as a switch; the thumb is its ::after. The row is 44px
// tall and the text is its label, so tapping the words flips it too.
//
// A switch can have something to say: the cycle-start switch's message
// (§6.3). While it has, the switch's box is framed in berry on blush, with
// the message on one line above the switch.

type Props = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  // Shown, and not flippable: its words and its track are faded, and
  // neither a tap nor the keyboard reaches it.
  disabled?: boolean;
  // Words make the frame; null is "nothing to say now". Pass it, even as
  // null, for a switch that can ever speak: the message's place is then on
  // the page from the start, empty and taking no room, and a screen reader
  // reads out what later appears in it. It is only announced reliably when
  // that place was already there. Leave it out for a switch that never does.
  message?: string | null;
};

export function Switch({
  label,
  checked,
  onChange,
  disabled = false,
  message,
}: Props) {
  const id = useId();
  const messageId = useId();
  const framed = Boolean(message);
  return (
    <div
      className={
        framed
          ? "bg-blush border-berry animate-rise rounded-[16px] border-[1.5px] px-3.5 pt-3 pb-1.5"
          : undefined
      }
    >
      {message !== undefined && (
        <p
          id={messageId}
          aria-live="polite"
          className={`text-berry text-sm font-bold ${framed ? "mb-1" : ""}`}
        >
          {message}
        </p>
      )}
      <div className="flex min-h-11 items-center justify-between gap-3">
        <label
          htmlFor={id}
          className={`font-bold ${disabled ? "text-muted" : "cursor-pointer"}`}
        >
          {label}
        </label>
        <input
          id={id}
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={disabled}
          // Focusing the switch reads its message too.
          aria-describedby={framed ? messageId : undefined}
          onChange={(event) => onChange(event.target.checked)}
          // 50×30 as designed. `before:` stretches the tappable area to 44px
          // tall; `after:` is the thumb, which slides 20px when on.
          className="bg-rule checked:bg-accent after:bg-surface relative h-[30px] w-[50px] flex-none cursor-pointer appearance-none rounded-full disabled:cursor-default disabled:opacity-50 transition-colors duration-150 before:absolute before:inset-x-0 before:-inset-y-[7px] after:absolute after:top-[3px] after:left-[3px] after:size-6 after:rounded-full after:shadow-[0_1px_3px_rgb(43_23_38/0.35)] after:transition-transform after:duration-150 checked:shadow-[inset_0_0_0_1.5px_var(--color-ink)] checked:after:translate-x-5"
        />
      </div>
    </div>
  );
}
