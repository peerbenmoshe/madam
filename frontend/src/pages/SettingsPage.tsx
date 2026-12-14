import { useEffect, useRef, useState } from "react";
import { AppBar } from "../components/AppBar.tsx";
import { BackButton } from "../components/BackButton.tsx";
import { Button, DangerButton, LinkButton } from "../components/Button.tsx";
import { DateBox } from "../components/DateBox.tsx";
import { Question } from "../components/Question.tsx";
import { FormError } from "../components/Screen.tsx";
import { SegmentedControl } from "../components/SegmentedControl.tsx";
import { TimeBox } from "../components/TimeBox.tsx";
import {
  ApiError,
  changeMeasurementTime,
  deleteAccount,
  fetchMe,
  fetchMeasurementTimes,
  setUnit,
  undoMeasurementTime,
} from "../lib/api.ts";
import type { Me } from "../lib/api.ts";
import { TRY_AGAIN } from "../lib/authText.ts";
import { GRAPH } from "../lib/cyclesText.ts";
import { LOADING, LOG_OUT, RETRY, graphFailure } from "../lib/graphText.ts";
import { leave } from "../lib/router.ts";
import { HOME } from "../lib/routes.ts";
import {
  ACCOUNT,
  CANCEL,
  CHANGE_TIME,
  CHANGE_UNDONE,
  DELETE_ACCOUNT,
  DELETE_ACCOUNT_NOTE,
  DELETE_ACCOUNT_QUESTION,
  DELETE_EVERYTHING,
  EARLIER,
  KEEP_ACCOUNT,
  KEEP_IT,
  LOGIN_LEFT,
  MEASUREMENT_TIME,
  NEW_TIME,
  SAVE_CHANGE,
  SETTINGS,
  SIGNED_IN_AS,
  TIME_CHANGED,
  UNDO_CHANGE,
  UNDO_IT,
  UNITS,
  UNIT_LABEL,
  UNIT_OPTIONS,
  changeFailure,
  changeProblems,
  changeSentence,
  current,
  deleteFailure,
  earlierLines,
  earliestLastDay,
  hasChange,
  lastDayLabel,
  sinceLine,
  startsLater,
  undoFailure,
  undoQuestion,
  unitFailure,
  type ChangeForm,
  type Period,
  type SettingsFailure,
} from "../lib/settingsText.ts";
import type { Unit } from "../lib/temperature.ts";
import { useLogOut } from "../lib/useLogOut.ts";
import { useReadAgain } from "../lib/useReadAgain.ts";

// The Settings screen (docs/design-brief.md §6.5): her unit, her
// measurement time with its history, and her account. It reads GET
// /api/me and GET /api/measurement-times when it opens and when the tab
// comes back (docs/tech-stack.md §8). What is open on it, the form or a
// question, is its own state: Back leaves it.

type Props = {
  today: string;
  // Her address, from the session: "Signed in as".
  email: string;
  // The app's toast, for a change saved or undone.
  onToast: (message: string) => void;
  onNotOnboarded: () => void;
  // Her account is gone: log her out, to "Account deleted" on the log-in
  // screen. Rejects only if this browser's session couldn't be removed.
  onDeleted: () => Promise<void>;
};

type Read =
  | { state: "loading" }
  | { state: "ready"; me: Me; periods: Period[] }
  | { state: "failed"; message: string };

// What the measurement-time group shows under the time.
type Open = "nothing" | "undo" | "form";

// What "Delete account" shows under it: its note, the question, or, once
// her data is erased and her login isn't, that message with "Try again".
type Deleting = "no" | "asking" | "loginLeft";

const EMPTY_FORM: ChangeForm = { time: "", lastDate: "" };

const TITLE =
  "pt-1 pb-5 text-[1.75rem] leading-[1.15] font-extrabold tracking-[-0.015em]";
const GROUP = "border-rule border-t pt-5 pb-6";
const GROUP_HEADING = "mb-3 text-xl font-extrabold";

export function SettingsPage({
  today,
  email,
  onToast,
  onNotOnboarded,
  onDeleted,
}: Props) {
  const [read, setRead] = useState<Read>({ state: "loading" });
  const readAgain = useReadAgain();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    Promise.all([fetchMe(), fetchMeasurementTimes()]).then(
      ([me, { periods }]) => {
        if (current) setRead({ state: "ready", me, periods });
      },
      (error: unknown) => {
        if (!current) return;
        const failure = graphFailure(
          error instanceof ApiError ? error : { status: -1 },
        );
        if (failure.kind === "notOnboarded") {
          onNotOnboarded();
        } else {
          // Read again while it is on screen: keep what it shows.
          setRead((was) =>
            was.state === "ready"
              ? was
              : { state: "failed", message: failure.message },
          );
        }
      },
    );
    return () => {
      current = false;
    };
  }, [readAgain, attempt, onNotOnboarded]);

  // ---- the unit, saved the moment it is tapped ----
  const [savingUnit, setSavingUnit] = useState<Unit | null>(null);
  const [unitProblem, setUnitProblem] = useState<string | null>(null);

  // ---- the measurement time ----
  const [open, setOpen] = useState<Open>("nothing");
  const [form, setForm] = useState<ChangeForm>(EMPTY_FORM);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  // A refusal from the server, under its field or under the group.
  const [refusal, setRefusal] = useState<{
    message: string;
    field?: "time" | "lastDate";
  } | null>(null);

  const logOut = useLogOut();

  // ---- deleting the account (design-brief §6.5) ----
  const [deleting, setDeleting] = useState<Deleting>("no");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteProblem, setDeleteProblem] = useState<string | null>(null);
  const deleteRef = useRef<HTMLButtonElement>(null);
  const retryRef = useRef<HTMLButtonElement>(null);
  // The question's buttons are gone: the focus goes to "Try again", so a
  // screen reader reads the message next to it.
  useEffect(() => {
    if (deleting === "loginLeft") retryRef.current?.focus();
  }, [deleting]);

  async function deleteIt() {
    if (deleteBusy) return;
    setDeleteBusy(true);
    setDeleteProblem(null);
    try {
      await deleteAccount();
    } catch (error) {
      const failure = deleteFailure(
        error instanceof ApiError ? error : { status: -1 },
      );
      if (failure.kind === "loginLeft") {
        setDeleting("loginLeft");
      } else {
        // Nothing changed for her: back to the button, the reason under it.
        setDeleting((was) => (was === "loginLeft" ? was : "no"));
        setDeleteProblem(failure.message);
      }
      setDeleteBusy(false);
      return;
    }
    try {
      await onDeleted();
    } catch {
      // Deleted, but this browser kept its session. Sent again, the request
      // answers 204 (nothing left to delete), and logging out is tried again.
      setDeleting("no");
      setDeleteProblem(TRY_AGAIN);
      setDeleteBusy(false);
    }
  }

  // A failure of any of the three writes: notOnboarded leaves; readAgain
  // reads the periods again and says why.
  function failed(failure: SettingsFailure) {
    if (failure.kind === "notOnboarded") {
      onNotOnboarded();
      return;
    }
    if (failure.kind === "readAgain") {
      setAttempt((n) => n + 1);
    }
    setRefusal({
      message: failure.message,
      field: failure.kind === "message" ? failure.field : undefined,
    });
  }

  // Her account needs only the session: it is there whatever the server
  // says, so she can always log out from here.
  const account = (
    <section className={GROUP} aria-labelledby="settings-account">
      <h2 id="settings-account" className={GROUP_HEADING}>
        {ACCOUNT}
      </h2>
      <p className="text-muted text-sm">{SIGNED_IN_AS}</p>
      <p className="font-bold break-all">{email}</p>
      <div className="mt-4 grid justify-items-start gap-2">
        <Button
          variant="secondary"
          disabled={logOut.busy}
          onClick={logOut.logOut}
        >
          {LOG_OUT}
        </Button>
        {logOut.problem && <FormError>{logOut.problem}</FormError>}
      </div>
      <div className="mt-3 grid gap-3">
        {deleting === "loginLeft" ? (
          <>
            <FormError>{LOGIN_LEFT}</FormError>
            <Button
              ref={retryRef}
              variant="secondary"
              className="justify-self-start"
              disabled={deleteBusy}
              onClick={() => void deleteIt()}
            >
              {RETRY}
            </Button>
          </>
        ) : (
          <>
            <DangerButton
              ref={deleteRef}
              disabled={deleteBusy}
              onClick={() => {
                setDeleteProblem(null);
                setDeleting("asking");
              }}
            >
              {DELETE_ACCOUNT}
            </DangerButton>
            {deleting === "asking" ? (
              <Question
                question={DELETE_ACCOUNT_QUESTION}
                yes={DELETE_EVERYTHING}
                no={KEEP_ACCOUNT}
                destructive
                onYes={() => {
                  setDeleting("no");
                  void deleteIt();
                }}
                onNo={() => {
                  setDeleting("no");
                  // Back where she was.
                  deleteRef.current?.focus();
                }}
              />
            ) : (
              <p className="text-muted text-sm">{DELETE_ACCOUNT_NOTE}</p>
            )}
            {deleteProblem && <FormError>{deleteProblem}</FormError>}
          </>
        )}
      </div>
    </section>
  );

  if (read.state !== "ready") {
    return (
      <main className="mx-auto max-w-md px-4 pb-10">
        <AppBar />
        <BackButton onClick={() => leave(HOME)}>{GRAPH}</BackButton>
        <h1 className={TITLE}>{SETTINGS}</h1>
        <div className="grid justify-items-start gap-3 pb-6">
          {read.state === "failed" ? (
            <>
              <FormError>{read.message}</FormError>
              <Button
                variant="secondary"
                onClick={() => setAttempt((n) => n + 1)}
              >
                {RETRY}
              </Button>
            </>
          ) : (
            <p className="text-muted">{LOADING}</p>
          )}
        </div>
        {account}
      </main>
    );
  }

  const { me, periods } = read;
  const unit = savingUnit ?? me.temperature_unit;
  const latest = current(periods);
  const problems = changeProblems(form, periods, tried);
  const sentence = changeSentence(form, periods);
  const earlier = earlierLines(periods);

  async function chooseUnit(next: Unit) {
    if (savingUnit !== null || next === me.temperature_unit) return;
    setSavingUnit(next);
    setUnitProblem(null);
    try {
      const saved = await setUnit(next);
      setRead((was) => (was.state === "ready" ? { ...was, me: saved } : was));
    } catch (error) {
      const failure = unitFailure(
        error instanceof ApiError ? error : { status: -1 },
      );
      if (failure.kind === "notOnboarded") {
        onNotOnboarded();
      } else {
        setUnitProblem(failure.message);
      }
    } finally {
      // Back to the unit the server holds: the new one, or the old.
      setSavingUnit(null);
    }
  }

  function openForm() {
    setForm(EMPTY_FORM);
    setTried(false);
    setRefusal(null);
    setOpen("form");
  }

  function close() {
    setOpen("nothing");
    setRefusal(null);
  }

  async function saveChange() {
    if (busy) return;
    setTried(true);
    setRefusal(null);
    if (Object.keys(changeProblems(form, periods, true)).length > 0) return;
    setBusy(true);
    try {
      const saved = await changeMeasurementTime({
        last_date: form.lastDate,
        time: form.time,
      });
      setRead((was) =>
        was.state === "ready" ? { ...was, periods: saved.periods } : was,
      );
      setOpen("nothing");
      onToast(TIME_CHANGED);
    } catch (error) {
      failed(
        changeFailure(
          error instanceof ApiError ? error : { status: -1 },
          periods,
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  async function undo() {
    if (busy || latest.from === null) return;
    setBusy(true);
    setRefusal(null);
    try {
      const saved = await undoMeasurementTime(latest.from);
      setRead((was) =>
        was.state === "ready" ? { ...was, periods: saved.periods } : was,
      );
      setOpen("nothing");
      onToast(CHANGE_UNDONE);
    } catch (error) {
      failed(undoFailure(error instanceof ApiError ? error : { status: -1 }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 pb-10">
      <AppBar />
      <BackButton onClick={() => leave(HOME)}>{GRAPH}</BackButton>
      <h1 className={TITLE}>{SETTINGS}</h1>

      <section className={GROUP} aria-labelledby="settings-units">
        <h2 id="settings-units" className={GROUP_HEADING}>
          {UNITS}
        </h2>
        <div className="grid justify-items-start gap-2">
          <SegmentedControl
            label={UNIT_LABEL}
            options={UNIT_OPTIONS}
            value={unit}
            disabled={savingUnit !== null}
            onChange={(next) => void chooseUnit(next)}
          />
          {unitProblem && <FormError>{unitProblem}</FormError>}
        </div>
      </section>

      <section className={GROUP} aria-labelledby="settings-time">
        <h2 id="settings-time" className={GROUP_HEADING}>
          {MEASUREMENT_TIME}
        </h2>
        <p className="text-[2rem] leading-none font-extrabold tabular-nums">
          {latest.time}
        </p>
        <p className="text-muted mt-2">{sinceLine(periods, today)}</p>

        {hasChange(periods) && open !== "form" && (
          <div className="mt-2">
            {open === "undo" ? (
              <div className="pt-2">
                <Question
                  question={undoQuestion(periods)}
                  yes={UNDO_IT}
                  no={KEEP_IT}
                  onYes={() => void undo()}
                  onNo={close}
                />
              </div>
            ) : (
              <LinkButton
                onClick={() => {
                  setRefusal(null);
                  setOpen("undo");
                }}
              >
                {UNDO_CHANGE}
              </LinkButton>
            )}
          </div>
        )}

        {earlier.length > 0 && (
          <div className="mt-4">
            <h3 className="text-muted text-sm font-bold">{EARLIER}</h3>
            <ul className="mt-1 grid gap-0.5 tabular-nums">
              {earlier.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        )}

        {open === "form" ? (
          <div className="bg-sheet mt-5 grid gap-3.5 rounded-[20px] p-4 shadow-[inset_0_0_0_1px_var(--color-rule)]">
            <TimeBox
              label={NEW_TIME}
              value={form.time}
              onChange={(time) => {
                setForm((f) => ({ ...f, time }));
                setRefusal(null);
              }}
              error={
                problems.time ??
                (refusal?.field === "time" ? refusal.message : undefined)
              }
            />
            <DateBox
              label={lastDayLabel(periods)}
              value={form.lastDate}
              min={earliestLastDay(periods)}
              max={today}
              onChange={(lastDate) => {
                setForm((f) => ({ ...f, lastDate }));
                setRefusal(null);
              }}
              error={
                problems.lastDate ??
                (refusal?.field === "lastDate" ? refusal.message : undefined)
              }
            />
            {sentence && <p aria-live="polite">{sentence}</p>}
            {refusal && refusal.field === undefined && (
              <FormError>{refusal.message}</FormError>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={close}>
                {CANCEL}
              </Button>
              <Button
                size="regular"
                disabled={busy}
                onClick={() => void saveChange()}
              >
                {SAVE_CHANGE}
              </Button>
            </div>
          </div>
        ) : (
          <>
            {refusal && <FormError>{refusal.message}</FormError>}
            {!startsLater(periods, today) && (
              <Button variant="secondary" className="mt-5" onClick={openForm}>
                {CHANGE_TIME}
              </Button>
            )}
          </>
        )}
      </section>

      {account}
    </main>
  );
}
