import { QueryClientProvider } from "@tanstack/react-query";
import { Suspense, lazy, useEffect, type ReactNode } from "react";
import { Route, Switch, useLocation } from "wouter";

import { queryClient, useMe } from "../api/queries.js";
import { useMessages } from "../i18n/I18n.js";
import { pageTitle } from "../title.js";
import { ErrorNote, Spinner } from "../ui/kit.js";
import { AgeGate } from "./AgeGate.js";
import { AppLayout } from "./AppLayout.js";
import { BountyPage } from "./BountyPage.js";
import { GamesTab } from "./GamesTab.js";
import { ProfileTab } from "./ProfileTab.js";
import { SignIn } from "./SignIn.js";
import { WalletTab } from "./WalletTab.js";

// The game screen carries all ten boards and their rules: load it when a game opens.
const GamePage = lazy(() => import("./GamePage.js").then((m) => ({ default: m.GamePage })));

function Title({ name, children }: { name: string; children: ReactNode }) {
  useEffect(() => {
    document.title = pageTitle(name);
  }, [name]);
  return children;
}

/** Signed in? 18+ confirmed? Then the app. Deep links (/app/b/...) survive sign-in. */
function Gate() {
  const m = useMessages();
  const me = useMe();
  const [location] = useLocation();
  if (me.isPending) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Spinner className="size-6 text-ink-400" />
      </div>
    );
  }
  if (me.error) {
    return (
      <div className="mx-auto max-w-md p-6">
        <ErrorNote error={me.error} />
      </div>
    );
  }
  if (!me.data) return <SignIn />;
  if (!me.data.ageConfirmed) return <AgeGate />;

  return (
    <AppLayout key={location.startsWith("/g/") ? "game" : "tabs"}>
      <Switch>
        <Route path="/">
          <Title name={m.shell.titles.games}>
            <GamesTab />
          </Title>
        </Route>
        <Route path="/wallet">
          <Title name={m.shell.titles.wallet}>
            <WalletTab />
          </Title>
        </Route>
        <Route path="/profile">
          <Title name={m.shell.titles.profile}>
            <ProfileTab />
          </Title>
        </Route>
        <Route path="/b/:id">
          {(params) => (
            <Title name={m.shell.titles.challenge}>
              <BountyPage id={params.id} />
            </Title>
          )}
        </Route>
        <Route path="/g/:id">
          {(params) => (
            <Title name={m.shell.titles.game}>
              <Suspense fallback={<Spinner className="size-6 text-ink-400" />}>
                <GamePage id={params.id} />
              </Suspense>
            </Title>
          )}
        </Route>
        <Route>
          <p className="text-ink-400">{m.shell.pageMissing}</p>
        </Route>
      </Switch>
    </AppLayout>
  );
}

export function AppRoot() {
  return (
    <QueryClientProvider client={queryClient}>
      <Gate />
    </QueryClientProvider>
  );
}
