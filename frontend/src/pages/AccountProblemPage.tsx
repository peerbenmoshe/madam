import type { Session } from "@supabase/auth-js";
import { Button } from "../components/Button.tsx";
import { FormError, Screen } from "../components/Screen.tsx";
import { useLogOut } from "../lib/useLogOut.ts";

// Where a signed-in person lands when her account couldn't be read at all
// (App.tsx): she is logged in, problem says why nothing more can be shown,
// and onRetry, when given, tries again.

type Props = {
  session: Session;
  problem: string;
  onRetry?: () => void;
};

export function AccountProblemPage({ session, problem, onRetry }: Props) {
  const logOut = useLogOut();
  return (
    <Screen
      title="You're logged in"
      sub={<span className="wrap-anywhere">{session.user.email}</span>}
    >
      <div className="grid gap-6">
        <FormError>{problem}</FormError>
        {logOut.problem && <FormError>{logOut.problem}</FormError>}
        <div className="flex flex-wrap gap-3">
          {onRetry && (
            <Button variant="secondary" onClick={onRetry}>
              Try again
            </Button>
          )}
          <Button
            variant="secondary"
            disabled={logOut.busy}
            onClick={logOut.logOut}
          >
            Log out
          </Button>
        </div>
      </div>
    </Screen>
  );
}
