import { Suspense, lazy } from "react";
import { Route, Switch } from "wouter";

import { Landing } from "./pages/Landing.js";

// The landing page ships in the first bundle; every other screen loads when first visited.
const AppHome = lazy(() => import("./pages/AppHome.js").then((m) => ({ default: m.AppHome })));
const NotFound = lazy(() => import("./pages/NotFound.js").then((m) => ({ default: m.NotFound })));

export function App() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-ink-950" />}>
      <Switch>
        <Route path="/" component={Landing} />
        <Route path="/app" component={AppHome} />
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}
