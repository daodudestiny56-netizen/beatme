import { Suspense, lazy } from "react";
import { Route, Switch } from "wouter";

import { Landing } from "./pages/Landing.js";

// The landing page ships in the first bundle; the app loads when first opened.
const AppRoot = lazy(() => import("./app/AppRoot.js").then((m) => ({ default: m.AppRoot })));
// Phone mode (no server): the player's own Fiber node, players near them, phone-to-phone games.
const PhoneApp = lazy(() => import("./phone/PhoneApp.js").then((m) => ({ default: m.PhoneApp })));
const NotFound = lazy(() => import("./pages/NotFound.js").then((m) => ({ default: m.NotFound })));

export function App() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-ink-950" />}>
      <Switch>
        <Route path="/" component={Landing} />
        <Route path="/play" nest>
          <PhoneApp />
        </Route>
        <Route path="/app" nest>
          <AppRoot />
        </Route>
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}
