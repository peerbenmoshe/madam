import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/auth-js";
import { Button } from "./components/Button.tsx";
import { Screen } from "./components/Screen.tsx";
import { Toast } from "./components/Toast.tsx";
import { ApiError, fetchMe } from "./lib/api.ts";
import type { Me } from "./lib/api.ts";
import { authClient } from "./lib/auth.ts";
import { accountProblem } from "./lib/authText.ts";
import { leave, navigate, usePath } from "./lib/router.ts";
import { CYCLES_PAGE, HOME, SETTINGS_PAGE, dayOfPath } from "./lib/routes.ts";
import { ACCOUNT_DELETED } from "./lib/settingsText.ts";
import { useToday } from "./lib/useToday.ts";
import { useAuth } from "./lib/useAuth.ts";
import { CyclesPage } from "./pages/CyclesPage.tsx";
import { DayPage } from "./pages/DayPage.tsx";
import DesignPage from "./pages/DesignPage.tsx";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage.tsx";
import { AccountProblemPage } from "./pages/AccountProblemPage.tsx";
import { HomePage } from "./pages/HomePage.tsx";
import { LogInPage } from "./pages/LogInPage.tsx";
import { OnboardingPage } from "./pages/OnboardingPage.tsx";
import { SettingsPage } from "./pages/SettingsPage.tsx";
import {
  ResetLinkExpired,
  ResetPasswordPage,
} from "./pages/ResetPasswordPage.tsx";
import { SignUpPage } from "./pages/SignUpPage.tsx";

// Which screen to show. Two things decide: the path in the address bar
// (lib/router.ts) and whether anyone is signed in (lib/useAuth.ts).
export default function App() {
  const path = usePath();
  // The component gallery needs no account and no Supabase.
  if (path === "/design") {
    return <DesignPage />;
  }
  return <Account path={path} />;
}

// The paths a signed-in person can be on: the home page, the Cycles and
// Settings screens, and a day's own address, whose date SignedIn checks
// once it knows her account.
function isSignedInPath(path: string): boolean {
  return (
    path === HOME ||
    path === CYCLES_PAGE ||
    path === SETTINGS_PAGE ||
    path.startsWith("/day/")
  );
}

// The paths a signed-out person can be on. "/" is the log-in screen.
const SIGNED_OUT_PATHS = [
  "/",
  "/signup",
  "/forgot-password",
  "/reset-password",
];

function Account({ path }: { path: string }) {
  const { state, finishRecovery } = useAuth();

  // "Account deleted", shown on the log-in screen. It is held here, not in
  // SignedIn with the other toasts, because SignedIn leaves the page the
  // moment she is logged out (design-brief §6.5).
  const [farewell, setFarewell] = useState<string | null>(null);
  const hideFarewell = useCallback(() => setFarewell(null), []);
  const accountDeleted = useCallback(async () => {
    setFarewell(ACCOUNT_DELETED);
    try {
      const auth = await authClient();
      // "local", and its error ignored: Supabase answers this deleted
      // login's token with 403 user_not_found, and auth-js (2.120.0)
      // removes the session before it asks and counts a 403 as logged out
      // (both measured in Slice 9, docs/tech-stack.md §4). It throws only
      // if the session couldn't be removed.
      await auth.signOut({ scope: "local" });
    } catch (error) {
      setFarewell(null);
      throw error;
    }
  }, []);

  // Keep the address bar honest about what is on screen. `replace`, so the
  // Back button doesn't return to a screen that no longer applies.
  const signedIn = state.status === "signedIn";
  const recovering = signedIn && state.recovering;
  useEffect(() => {
    if (recovering && path !== "/reset-password") {
      navigate("/reset-password", { replace: true });
    } else if (signedIn && !recovering && !isSignedInPath(path)) {
      navigate("/", { replace: true });
    } else if (
      state.status === "signedOut" &&
      !SIGNED_OUT_PATHS.includes(path)
    ) {
      navigate("/", { replace: true });
    }
  }, [state.status, signedIn, recovering, path]);

  switch (state.status) {
    case "loading":
      return <Screen title="Madam" sub="Loading…" />;

    case "unavailable":
      return (
        <Screen
          title="Can't reach the server"
          sub="Check your connection, then try again."
        >
          <Button onClick={() => window.location.reload()}>Try again</Button>
        </Screen>
      );

    case "signedIn":
      // She came from a reset email: nothing else until the new password
      // is chosen.
      if (state.recovering) {
        return <ResetPasswordPage onDone={finishRecovery} />;
      }
      // Keyed by the user, so a different account never inherits what was
      // read for the last one.
      return (
        <SignedIn
          key={state.session.user.id}
          session={state.session}
          path={path}
          onAccountDeleted={accountDeleted}
        />
      );

    case "signedOut":
      return (
        <>
          <SignedOut path={path} linkFailed={state.linkFailed} />
          {farewell !== null && (
            <Toast message={farewell} onDone={hideFarewell} />
          )}
        </>
      );
  }
}

// What the app knows about the signed-in person's account in our own
// database, which is separate from her session with Supabase.
type Account =
  | { state: "checking" }
  | { state: "ready"; me: Me }
  // status: the HTTP status of the failed read; 0 for no answer at all.
  | { state: "failed"; status: number };

// The screens for someone who is signed in. Which one depends on her
// account, read from GET /api/me: until she has answered onboarding she
// sees only that. Onboarding has no address of its own, so it can't be
// skipped by typing one (docs/tech-stack.md §8). Once she has, the address
// decides: the home page, or one day (/day/2026-11-15).
function SignedIn({
  session,
  path,
  onAccountDeleted,
}: {
  session: Session;
  path: string;
  onAccountDeleted: () => Promise<void>;
}) {
  const [account, setAccount] = useState<Account>({ state: "checking" });
  // Counts the reads, so "Try again" can ask for another.
  const [attempt, setAttempt] = useState(0);
  // What was just done ("Entry saved"), shown over whichever screen is next.
  const [toast, setToast] = useState<string | null>(null);
  const today = useToday();

  // Stable functions: DayPage reads the day again whenever one changes.
  const hideToast = useCallback(() => setToast(null), []);
  const readAgain = useCallback(() => {
    setAccount({ state: "checking" });
    setAttempt((n) => n + 1);
  }, []);
  // Saved or deleted: back to the graph it was opened from, read again,
  // or home.
  const dayDone = useCallback((message: string) => {
    setToast(message);
    leave(HOME);
  }, []);

  // The day the address names, or the Cycles or Settings screen, once she
  // may see any at all.
  const onboarded =
    account.state === "ready" && account.me.onboarded_at !== null;
  const day = onboarded ? dayOfPath(path, today) : null;
  const cycles = onboarded && path === CYCLES_PAGE;
  const settings = onboarded && path === SETTINGS_PAGE;

  // The address names the screen that is shown. Anything else, a day she
  // can't open or any address before onboarding, becomes the home page's.
  useEffect(() => {
    if (
      account.state !== "checking" &&
      path !== HOME &&
      day === null &&
      !cycles &&
      !settings
    ) {
      navigate(HOME, { replace: true });
    }
  }, [account.state, path, day, cycles, settings]);

  useEffect(() => {
    // Ignore an answer that arrives after the page has gone.
    let current = true;
    fetchMe().then(
      (me) => {
        if (current) setAccount({ state: "ready", me });
      },
      (error: unknown) => {
        if (current) {
          setAccount({
            state: "failed",
            status: error instanceof ApiError ? error.status : -1,
          });
        }
      },
    );
    return () => {
      current = false;
    };
  }, [attempt]);

  switch (account.state) {
    case "checking":
      return <Screen title="Madam" sub="Loading…" />;

    case "failed":
      return (
        <AccountProblemPage
          session={session}
          problem={accountProblem(account.status)}
          // A refused session won't get better by asking again: log out.
          onRetry={account.status === 401 ? undefined : readAgain}
        />
      );

    case "ready":
      if (account.me.onboarded_at === null) {
        return (
          <OnboardingPage onDone={(me) => setAccount({ state: "ready", me })} />
        );
      }
      return (
        <>
          {day !== null ? (
            <DayPage date={day} onDone={dayDone} onNotOnboarded={readAgain} />
          ) : cycles ? (
            <CyclesPage today={today} onNotOnboarded={readAgain} />
          ) : settings ? (
            <SettingsPage
              today={today}
              email={session.user.email ?? ""}
              onToast={setToast}
              onNotOnboarded={readAgain}
              onDeleted={onAccountDeleted}
            />
          ) : (
            <HomePage today={today} onNotOnboarded={readAgain} />
          )}
          {toast !== null && <Toast message={toast} onDone={hideToast} />}
        </>
      );
  }
}

// The screens for someone who isn't signed in. They share the email
// address being typed, so it follows her from one to the next: from "this
// email already has an account" to Log in, from Log in to Forgot password.
// The state lives here and nowhere else, so it is gone the moment she is
// signed in and this component leaves the page.
function SignedOut({
  path,
  linkFailed,
}: {
  path: string;
  linkFailed: boolean;
}) {
  const [email, setEmail] = useState("");
  switch (path) {
    case "/signup":
      return <SignUpPage email={email} onEmailChange={setEmail} />;
    case "/forgot-password":
      return <ForgotPasswordPage email={email} onEmailChange={setEmail} />;
    case "/reset-password":
      // Here without a session: the link was no good.
      return <ResetLinkExpired />;
    default:
      return (
        <LogInPage
          email={email}
          onEmailChange={setEmail}
          linkFailed={linkFailed}
        />
      );
  }
}
